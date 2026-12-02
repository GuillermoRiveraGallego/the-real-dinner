import { Router } from 'express';
import type { z } from 'zod';
import { Visit } from '../models/Visit.js';
import { Restaurant } from '../models/Restaurant.js';
import { touchFriends } from '../models/Friend.js';
import { validate, getValid } from '../middleware/validate.js';
import { IdParams, VisitInput, VisitPatch, VisitsQuery } from '../lib/schemas.js';
import { notFound } from '../lib/httpError.js';

export const visitsRouter = Router();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toVisitDTO = (v: any) => ({
  id: String(v._id),
  restaurant: String(v.restaurant),
  restaurantName: v.restaurantName as string,
  date: v.date as Date,
  attendees: (v.attendees ?? []) as string[],
  decidedBy: (v.decidedBy ?? '') as string,
  method: v.method as string,
  comment: (v.comment ?? '') as string,
  createdBy: (v.createdBy ?? '') as string,
  createdAt: v.createdAt as Date,
});

visitsRouter.get('/', validate({ query: VisitsQuery }), async (_req, res) => {
  const q = getValid<z.infer<typeof VisitsQuery>>(res, 'query');
  const filter = q.restaurant ? { restaurant: q.restaurant } : {};
  const visits = await Visit.find(filter).sort({ date: -1, createdAt: -1 }).limit(q.limit).lean();
  res.json(visits.map(toVisitDTO));
});

visitsRouter.post('/', validate({ body: VisitInput }), async (_req, res) => {
  const body = getValid<z.infer<typeof VisitInput>>(res, 'body');
  const restaurant = await Restaurant.findById(body.restaurant);
  if (!restaurant) throw notFound('Restaurante');
  const visit = await Visit.create({ ...body, restaurantName: restaurant.name });
  // Si ya hemos ido, deja de estar pendiente de probar.
  if (restaurant.pending) {
    restaurant.pending = false;
    await restaurant.save();
  }
  await touchFriends([...body.attendees, body.decidedBy, body.createdBy]);
  res.status(201).json(toVisitDTO(visit.toObject()));
});

visitsRouter.patch('/:id', validate({ params: IdParams, body: VisitPatch, partialBody: true }), async (_req, res) => {
  const { id } = getValid<{ id: string }>(res, 'params');
  const body = getValid<z.infer<typeof VisitPatch>>(res, 'body');
  const visit = await Visit.findById(id);
  if (!visit) throw notFound('Cena');
  const update: Record<string, unknown> = { ...body };
  if (body.restaurant && body.restaurant !== String(visit.restaurant)) {
    const restaurant = await Restaurant.findById(body.restaurant).lean();
    if (!restaurant) throw notFound('Restaurante');
    update.restaurantName = restaurant.name;
  }
  visit.set(update);
  await visit.save();
  await touchFriends([...(body.attendees ?? []), body.decidedBy]);
  res.json(toVisitDTO(visit.toObject()));
});

visitsRouter.delete('/:id', validate({ params: IdParams }), async (_req, res) => {
  const { id } = getValid<{ id: string }>(res, 'params');
  const v = await Visit.findByIdAndDelete(id);
  if (!v) throw notFound('Cena');
  res.status(204).end();
});
