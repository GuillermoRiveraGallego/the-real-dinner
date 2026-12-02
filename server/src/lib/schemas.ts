import { z } from 'zod';
import { CATEGORIES, DECISION_METHODS } from './constants.js';

// Mensajes de validación en español.
z.config(z.locales.es());

// Elimina caracteres de control (salvo saltos de línea) y recorta espacios.
const clean = (s: string) => s.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim();
const text = (max: number) => z.string().transform(clean).pipe(z.string().max(max, `Máximo ${max} caracteres`));
const requiredText = (max: number, label: string) =>
  z
    .string({ error: `${label} es obligatorio` })
    .transform(clean)
    .pipe(z.string().min(1, `${label} es obligatorio`).max(max, `Máximo ${max} caracteres`));

const MAX_IMAGE_CHARS = 450_000; // ~330 KB en base64; el cliente comprime antes de subir.
const imageSchema = z
  .string()
  .max(MAX_IMAGE_CHARS, 'La imagen es demasiado grande')
  .refine(
    (v) => v === '' || /^https:\/\/[^\s"'<>]+$/i.test(v) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
    'La imagen debe ser una URL https o una foto subida',
  );

const httpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || /^https:\/\/[^\s"'<>]+$/i.test(v), 'Debe ser un enlace https');

export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'ID no válido');
export const IdParams = z.object({ id: objectId });

export const RestaurantInput = z.object({
  name: requiredText(80, 'El nombre'),
  image: imageSchema.default(''),
  categories: z.array(z.enum(CATEGORIES)).max(CATEGORIES.length).default([]).transform((a) => [...new Set(a)]),
  neighborhood: text(80).default(''),
  address: text(160).default(''),
  pricePerPerson: z.number().min(0).max(500).nullable().default(null),
  mapsUrl: httpsUrl.default(''),
  pending: z.boolean().default(true),
  notes: text(1000).default(''),
  createdBy: text(40).default(''),
});
export const RestaurantPatch = RestaurantInput.partial().omit({ createdBy: true });

export const ReviewInput = z.object({
  friendName: requiredText(40, 'Tu nombre'),
  rating: z.number().int('La valoración debe ser un número entero').min(1, 'Mínimo 1 estrella').max(5, 'Máximo 5 estrellas'),
  comment: text(500).default(''),
});

const dateSchema = z.coerce
  .date({ error: 'Fecha no válida' })
  .refine((d) => d.getTime() < Date.now() + 1000 * 60 * 60 * 24 * 366, 'Fecha demasiado lejana');

export const VisitInput = z.object({
  restaurant: objectId,
  date: dateSchema,
  attendees: z.array(requiredText(40, 'El nombre')).max(40).default([]).transform((a) => [...new Set(a)]),
  decidedBy: text(40).default(''),
  method: z.enum(DECISION_METHODS).default('otro'),
  comment: text(500).default(''),
  createdBy: text(40).default(''),
});
export const VisitPatch = VisitInput.partial().omit({ createdBy: true });

export const FriendInput = z.object({ name: requiredText(40, 'El nombre') });

export const VisitsQuery = z.object({
  restaurant: objectId.optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});
