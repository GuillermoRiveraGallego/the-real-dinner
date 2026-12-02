import { Router } from 'express';
import type { z } from 'zod';
import { Friend } from '../models/Friend.js';
import { validate, getValid } from '../middleware/validate.js';
import { FriendInput, IdParams } from '../lib/schemas.js';
import { nameKey } from '../lib/constants.js';
import { notFound } from '../lib/httpError.js';

export const friendsRouter = Router();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toFriendDTO = (f: any) => ({ id: String(f._id), name: f.name as string, lastSeenAt: f.lastSeenAt as Date });

friendsRouter.get('/', async (_req, res) => {
  const friends = await Friend.find().sort({ lastSeenAt: -1 }).limit(100).lean();
  res.json(friends.map(toFriendDTO));
});

/** Registra un nombre usado en la app. No es una cuenta ni una identidad verificada. */
friendsRouter.post('/', validate({ body: FriendInput }), async (_req, res) => {
  const { name } = getValid<z.infer<typeof FriendInput>>(res, 'body');
  const friend = await Friend.findOneAndUpdate(
    { nameKey: nameKey(name) },
    { $set: { lastSeenAt: new Date() }, $setOnInsert: { name, nameKey: nameKey(name) } },
    { upsert: true, returnDocument: 'after' },
  ).lean();
  res.status(201).json(toFriendDTO(friend));
});

friendsRouter.delete('/:id', validate({ params: IdParams }), async (_req, res) => {
  const { id } = getValid<{ id: string }>(res, 'params');
  const f = await Friend.findByIdAndDelete(id);
  if (!f) throw notFound('Amigo');
  res.status(204).end();
});
