import type { Types } from 'mongoose';
import { Restaurant } from '../models/Restaurant.js';
import { Review } from '../models/Review.js';
import { Visit } from '../models/Visit.js';

export interface RestaurantStats {
  avgRating: number | null;
  reviewCount: number;
  visitCount: number;
  lastVisitAt: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toRestaurantDTO(r: any, stats?: Partial<RestaurantStats>) {
  return {
    id: String(r._id),
    name: r.name as string,
    image: (r.image ?? '') as string,
    categories: (r.categories ?? []) as string[],
    neighborhood: (r.neighborhood ?? '') as string,
    address: (r.address ?? '') as string,
    pricePerPerson: (r.pricePerPerson ?? null) as number | null,
    mapsUrl: (r.mapsUrl ?? '') as string,
    pending: !!r.pending,
    notes: (r.notes ?? '') as string,
    createdBy: (r.createdBy ?? '') as string,
    createdAt: r.createdAt as Date,
    updatedAt: r.updatedAt as Date,
    avgRating: stats?.avgRating ?? null,
    reviewCount: stats?.reviewCount ?? 0,
    visitCount: stats?.visitCount ?? 0,
    lastVisitAt: stats?.lastVisitAt ?? null,
  };
}
export type RestaurantDTO = ReturnType<typeof toRestaurantDTO>;

/** Calcula media, nº de valoraciones, nº de visitas y última visita (todas o solo las indicadas). */
export async function statsFor(ids?: Types.ObjectId[]): Promise<Map<string, RestaurantStats>> {
  const match = ids ? { restaurant: { $in: ids } } : {};
  const [reviews, visits] = await Promise.all([
    Review.aggregate<{ _id: Types.ObjectId; avg: number; count: number }>([
      { $match: match },
      { $group: { _id: '$restaurant', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
    Visit.aggregate<{ _id: Types.ObjectId; count: number; last: Date }>([
      { $match: match },
      { $group: { _id: '$restaurant', count: { $sum: 1 }, last: { $max: '$date' } } },
    ]),
  ]);
  const map = new Map<string, RestaurantStats>();
  const get = (id: string) => {
    let s = map.get(id);
    if (!s) {
      s = { avgRating: null, reviewCount: 0, visitCount: 0, lastVisitAt: null };
      map.set(id, s);
    }
    return s;
  };
  for (const r of reviews) Object.assign(get(String(r._id)), { avgRating: Math.round(r.avg * 10) / 10, reviewCount: r.count });
  for (const v of visits) Object.assign(get(String(v._id)), { visitCount: v.count, lastVisitAt: new Date(v.last).toISOString() });
  return map;
}

export async function listRestaurants(): Promise<RestaurantDTO[]> {
  const docs = await Restaurant.find().collation({ locale: 'es' }).sort({ name: 1 }).lean();
  const stats = await statsFor();
  return docs.map((d) => toRestaurantDTO(d, stats.get(String(d._id))));
}

export async function getRestaurant(id: string): Promise<RestaurantDTO | null> {
  const doc = await Restaurant.findById(id).lean();
  if (!doc) return null;
  const stats = await statsFor([doc._id as Types.ObjectId]);
  return toRestaurantDTO(doc, stats.get(String(doc._id)));
}
