import { Router } from 'express';
import { Visit } from '../models/Visit.js';
import { Review } from '../models/Review.js';
import { listRestaurants } from '../services/restaurants.js';
import { nameKey } from '../lib/constants.js';

export const statsRouter = Router();

function countByName(values: string[]) {
  const map = new Map<string, { name: string; count: number }>();
  for (const raw of values) {
    const name = raw?.trim();
    if (!name) continue;
    const key = nameKey(name);
    const entry = map.get(key) ?? { name, count: 0 };
    entry.count++;
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));
}

statsRouter.get('/', async (_req, res) => {
  const [restaurants, visits, totalReviews] = await Promise.all([
    listRestaurants(),
    Visit.find().select('restaurant date decidedBy attendees method').lean(),
    Review.countDocuments(),
  ]);
  const byId = new Map(restaurants.map((r) => [r.id, r]));

  const topRated = restaurants
    .filter((r) => r.avgRating !== null)
    .sort((a, b) => b.avgRating! - a.avgRating! || b.reviewCount - a.reviewCount)
    .slice(0, 5);

  const mostVisited = restaurants
    .filter((r) => r.visitCount > 0)
    .sort((a, b) => b.visitCount - a.visitCount || (b.lastVisitAt ?? '').localeCompare(a.lastVisitAt ?? ''))
    .slice(0, 5);

  const leastVisited = restaurants
    .filter((r) => !r.pending)
    .sort((a, b) => a.visitCount - b.visitCount || (a.lastVisitAt ?? '').localeCompare(b.lastVisitAt ?? ''))
    .slice(0, 5);

  const pending = restaurants.filter((r) => r.pending);

  // Cada cena suma un punto a cada categoría del restaurante visitado.
  const categoryCounts = new Map<string, number>();
  for (const v of visits) {
    for (const c of byId.get(String(v.restaurant))?.categories ?? []) {
      categoryCounts.set(c, (categoryCounts.get(c) ?? 0) + 1);
    }
  }
  const categories = [...categoryCounts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const methodCounts = new Map<string, number>();
  for (const v of visits) methodCounts.set(v.method, (methodCounts.get(v.method) ?? 0) + 1);

  // Cenas por mes (últimos 6 meses, incluido el actual).
  const now = new Date();
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, count: 0 };
  });
  for (const v of visits) {
    const d = new Date(v.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const slot = monthly.find((m) => m.month === key);
    if (slot) slot.count++;
  }

  res.json({
    totals: {
      visits: visits.length,
      restaurants: restaurants.length,
      reviews: totalReviews,
      pending: pending.length,
    },
    topRated,
    mostVisited,
    leastVisited,
    pending,
    categories,
    favoriteCategory: categories[0]?.category ?? null,
    deciders: countByName(visits.map((v) => v.decidedBy ?? '')).slice(0, 10),
    diners: countByName(visits.flatMap((v) => v.attendees ?? [])).slice(0, 10),
    methods: [...methodCounts.entries()].map(([method, count]) => ({ method, count })).sort((a, b) => b.count - a.count),
    monthly,
  });
});
