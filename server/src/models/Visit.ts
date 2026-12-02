import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { DECISION_METHODS } from '../lib/constants.js';

const VisitSchema = new Schema(
  {
    restaurant: { type: Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    /** Copia del nombre para que el historial sobreviva si se borra el restaurante. */
    restaurantName: { type: String, required: true, trim: true, maxlength: 80 },
    date: { type: Date, required: true, index: true },
    attendees: { type: [{ type: String, trim: true, maxlength: 40 }], default: [] },
    decidedBy: { type: String, default: '', trim: true, maxlength: 40 },
    method: { type: String, enum: DECISION_METHODS, default: 'otro' },
    comment: { type: String, default: '', trim: true, maxlength: 500 },
    createdBy: { type: String, default: '', trim: true, maxlength: 40 },
  },
  { timestamps: true },
);

export type VisitData = InferSchemaType<typeof VisitSchema>;
export const Visit = model('Visit', VisitSchema);
