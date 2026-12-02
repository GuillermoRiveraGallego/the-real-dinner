import { Schema, model, type InferSchemaType } from 'mongoose';
import { nameKey } from '../lib/constants.js';

const FriendSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    nameKey: { type: String, required: true, unique: true },
    lastSeenAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

FriendSchema.pre('validate', function () {
  if (this.isModified('name') || !this.nameKey) this.nameKey = nameKey(this.name);
});

export type FriendData = InferSchemaType<typeof FriendSchema>;
export const Friend = model('Friend', FriendSchema);

/** Registra (o actualiza) los nombres usados. Los nombres NO son identidades verificadas. */
export async function touchFriends(names: Array<string | undefined | null>) {
  const clean = [...new Set(names.map((n) => n?.trim()).filter((n): n is string => !!n))];
  await Promise.all(
    clean.map((name) =>
      Friend.updateOne(
        { nameKey: nameKey(name) },
        { $set: { lastSeenAt: new Date() }, $setOnInsert: { name, nameKey: nameKey(name) } },
        { upsert: true },
      ),
    ),
  );
}
