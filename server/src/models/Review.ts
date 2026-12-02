import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const ReviewSchema = new Schema(
  {
    restaurant: { type: Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    friendName: { type: String, required: true, trim: true, maxlength: 40 },
    friendKey: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', trim: true, maxlength: 500 },
    date: { type: Date, default: () => new Date() },
  },
  { timestamps: true },
);

// Una valoración por nombre y restaurante: volver a valorar la edita.
ReviewSchema.index({ restaurant: 1, friendKey: 1 }, { unique: true });

export type ReviewData = InferSchemaType<typeof ReviewSchema>;
export const Review = model('Review', ReviewSchema);
