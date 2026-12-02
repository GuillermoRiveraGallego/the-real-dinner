import { Router } from 'express';
import type { z } from 'zod';
import { Restaurant } from '../models/Restaurant.js';
import { Review } from '../models/Review.js';
import { touchFriends } from '../models/Friend.js';
import { validate, getValid } from '../middleware/validate.js';
import { IdParams, RestaurantInput, RestaurantPatch, ReviewInput } from '../lib/schemas.js';
import { nameKey } from '../lib/constants.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { getRestaurant, listRestaurants } from '../services/restaurants.js';

export const restaurantsRouter = Router();

restaurantsRouter.get('/', async (_req, res) => {
  res.json(await listRestaurants());
});

restaurantsRouter.get('/:id', validate({ params: IdParams }), async (_req, res) => {
  const { id } = getValid<{ id: string }>(res, 'params');
  const r = await getRestaurant(id);
  if (!r) throw notFound('Restaurante');
  res.json(r);
});

async function assertUniqueName(name: string, exceptId?: string) {
  const existing = await Restaurant.findOne({ nameKey: nameKey(name) }).select('_id').lean();
  if (existing && String(existing._id) !== exceptId) {
    throw new HttpError(409, `Ya existe un restaurante llamado «${name}»`);
  }
}

restaurantsRouter.post('/', validate({ body: RestaurantInput }), async (_req, res) => {
  const body = getValid<z.infer<typeof RestaurantInput>>(res, 'body');
  await assertUniqueName(body.name);
  const doc = await Restaurant.create({ ...body, nameKey: nameKey(body.name) });
  await touchFriends([body.createdBy]);
  res.status(201).json(await getRestaurant(String(doc._id)));
});

restaurantsRouter.patch('/:id', validate({ params: IdParams, body: RestaurantPatch, partialBody: true }), async (_req, res) => {
  const { id } = getValid<{ id: string }>(res, 'params');
  const body = getValid<z.infer<typeof RestaurantPatch>>(res, 'body');
  const doc = await Restaurant.findById(id);
  if (!doc) throw notFound('Restaurante');
  if (body.name) await assertUniqueName(body.name, id);
  doc.set(body);
  if (body.name) doc.nameKey = nameKey(body.name);
  await doc.save();
  res.json(await getRestaurant(id));
});

restaurantsRouter.delete('/:id', validate({ params: IdParams }), async (_req, res) => {
  const { id } = getValid<{ id: string }>(res, 'params');
  const doc = await Restaurant.findByIdAndDelete(id);
  if (!doc) throw notFound('Restaurante');
  // Las valoraciones se eliminan; las cenas del historial se conservan con el nombre guardado.
  await Review.deleteMany({ restaurant: doc._id });
  res.status(204).end();
});

// ---- Valoraciones ----
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toReviewDTO = (r: any) => ({
  id: String(r._id),
  restaurant: String(r.restaurant),
  friendName: r.friendName as string,
  rating: r.rating as number,
  comment: (r.comment ?? '') as string,
  date: r.date as Date,
});

restaurantsRouter.get('/:id/reviews', validate({ params: IdParams }), async (_req, res) => {
  const { id } = getValid<{ id: string }>(res, 'params');
  const reviews = await Review.find({ restaurant: id }).sort({ date: -1 }).lean();
  res.json(reviews.map(toReviewDTO));
});

/** Crea o edita la valoración del mismo nombre para este restaurante. */
restaurantsRouter.put('/:id/reviews', validate({ params: IdParams, body: ReviewInput }), async (_req, res) => {
  const { id } = getValid<{ id: string }>(res, 'params');
  const body = getValid<z.infer<typeof ReviewInput>>(res, 'body');
  if (!(await Restaurant.exists({ _id: id }))) throw notFound('Restaurante');
  const friendKey = nameKey(body.friendName);
  const existed = await Review.exists({ restaurant: id, friendKey });
  const review = await Review.findOneAndUpdate(
    { restaurant: id, friendKey },
    { $set: { friendName: body.friendName, rating: body.rating, comment: body.comment, date: new Date() } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  ).lean();
  await touchFriends([body.friendName]);
  res.status(existed ? 200 : 201).json(toReviewDTO(review));
});

export const reviewsRouter = Router();

reviewsRouter.delete('/:id', validate({ params: IdParams }), async (_req, res) => {
  const { id } = getValid<{ id: string }>(res, 'params');
  const r = await Review.findByIdAndDelete(id);
  if (!r) throw notFound('Valoración');
  res.status(204).end();
});
