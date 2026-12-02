import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { CATEGORIES, nameKey } from '../lib/constants.js';

const RestaurantSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nameKey: { type: String, required: true, unique: true },
    /** URL https o data URL (imagen comprimida en el cliente). */
    image: { type: String, default: '' },
    categories: { type: [{ type: String, enum: CATEGORIES }], default: [] },
    neighborhood: { type: String, default: '', trim: true, maxlength: 80 },
    address: { type: String, default: '', trim: true, maxlength: 160 },
    pricePerPerson: { type: Number, default: null, min: 0, max: 500 },
    mapsUrl: { type: String, default: '', trim: true, maxlength: 500 },
    pending: { type: Boolean, default: true },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
    createdBy: { type: String, default: '', trim: true, maxlength: 40 },
  },
  { timestamps: true },
);

RestaurantSchema.pre('validate', function () {
  if (this.isModified('name') || !this.nameKey) this.nameKey = nameKey(this.name);
});

export type RestaurantData = InferSchemaType<typeof RestaurantSchema>;
export type RestaurantDoc = HydratedDocument<RestaurantData>;
export const Restaurant = model('Restaurant', RestaurantSchema);
