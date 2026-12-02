import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDB } from '../src/db.js';
import { seedRestaurants, SEED_RESTAURANTS } from '../src/seed/seed.js';

let mongo: MongoMemoryServer;
const app = createApp({ serveClient: false, rateLimit: false });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri('test'));
  await mongoose.connection.syncIndexes();
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await mongoose.connection.db!.dropDatabase();
  await mongoose.connection.syncIndexes();
});

describe('seed', () => {
  it('inserta los restaurantes iniciales sin datos inventados y es idempotente', async () => {
    expect(await seedRestaurants()).toBe(SEED_RESTAURANTS.length);
    expect(await seedRestaurants()).toBe(0);
    const res = await request(app).get('/api/restaurants').expect(200);
    expect(res.body).toHaveLength(SEED_RESTAURANTS.length);
    for (const r of res.body) {
      expect(r.address).toBe('');
      expect(r.pricePerPerson).toBeNull();
      expect(r.avgRating).toBeNull();
      expect(r.pending).toBe(true);
    }
    const dalay = res.body.find((r: any) => r.name === 'Dalay');
    expect(dalay.neighborhood).toBe('Valdespartera');
    expect(dalay.categories).toEqual(['hamburguesas', 'bocadillos']);
    expect(res.body.find((r: any) => r.name === 'Grosso Napoletano').categories).toEqual(['pizzas']);
  });

  it('re-sembrar añade categorías que falten sin pisar lo editado', async () => {
    await seedRestaurants();
    const list = (await request(app).get('/api/restaurants')).body;
    const dalay = list.find((r: any) => r.name === 'Dalay');
    // Alguien lo edita desde la app: le quita "bocadillos", añade "tapas" y pone precio.
    await request(app).patch(`/api/restaurants/${dalay.id}`).send({ categories: ['tapas'], pricePerPerson: 12 }).expect(200);
    expect(await seedRestaurants()).toBe(0);
    const after = (await request(app).get(`/api/restaurants/${dalay.id}`)).body;
    expect(after.categories).toEqual(['tapas', 'hamburguesas', 'bocadillos']);
    expect(after.pricePerPerson).toBe(12);
  });
});

describe('restaurantes', () => {
  it('crea, edita y elimina', async () => {
    const created = await request(app)
      .post('/api/restaurants')
      .send({ name: '  La Tasca  ', categories: ['tapas', 'tapas'], pricePerPerson: 15 })
      .expect(201);
    expect(created.body.name).toBe('La Tasca');
    expect(created.body.categories).toEqual(['tapas']);

    const patched = await request(app).patch(`/api/restaurants/${created.body.id}`).send({ pending: false, notes: 'Bravas top' }).expect(200);
    expect(patched.body.pending).toBe(false);
    expect(patched.body.notes).toBe('Bravas top');
    // Un PATCH no debe resetear los campos que no se envían.
    expect(patched.body.categories).toEqual(['tapas']);
    expect(patched.body.pricePerPerson).toBe(15);
    const again = await request(app).patch(`/api/restaurants/${created.body.id}`).send({ notes: 'x' }).expect(200);
    expect(again.body.pending).toBe(false);

    await request(app).delete(`/api/restaurants/${created.body.id}`).expect(204);
    await request(app).get(`/api/restaurants/${created.body.id}`).expect(404);
  });

  it('rechaza duplicados (sin importar mayúsculas ni tildes) y datos no válidos', async () => {
    await request(app).post('/api/restaurants').send({ name: 'Pizzería Óscar' }).expect(201);
    const dup = await request(app).post('/api/restaurants').send({ name: 'pizzeria oscar' }).expect(409);
    expect(dup.body.error).toMatch(/Ya existe/);
    await request(app).post('/api/restaurants').send({ name: '' }).expect(400);
    await request(app).post('/api/restaurants').send({ name: 'X', categories: ['sushi-gourmet'] }).expect(400);
    await request(app).post('/api/restaurants').send({ name: 'X', mapsUrl: 'javascript:alert(1)' }).expect(400);
    await request(app).post('/api/restaurants').send({ name: 'X', image: 'http://inseguro.com/a.jpg' }).expect(400);
    await request(app).post('/api/restaurants').send({ name: 'X', pricePerPerson: -3 }).expect(400);
    await request(app).get('/api/restaurants/no-es-un-id').expect(400);
  });

  it('ignora operadores de MongoDB en el cuerpo', async () => {
    const res = await request(app).post('/api/restaurants').send({ name: 'Seguro', $where: '1', notes: { $gt: '' } });
    expect(res.status).toBe(400); // notes como objeto no pasa la validación
    const ok = await request(app).post('/api/restaurants').send({ name: 'Seguro', $set: { pending: false } }).expect(201);
    expect(ok.body.pending).toBe(true);
  });
});

describe('valoraciones', () => {
  it('una por nombre y restaurante: volver a valorar la edita', async () => {
    const r = await request(app).post('/api/restaurants').send({ name: 'Goiko' }).expect(201);
    await request(app).put(`/api/restaurants/${r.body.id}/reviews`).send({ friendName: 'Ana', rating: 4 }).expect(201);
    await request(app).put(`/api/restaurants/${r.body.id}/reviews`).send({ friendName: 'ana ', rating: 2, comment: 'Meh' }).expect(200);
    await request(app).put(`/api/restaurants/${r.body.id}/reviews`).send({ friendName: 'Luis', rating: 5 }).expect(201);
    await request(app).put(`/api/restaurants/${r.body.id}/reviews`).send({ friendName: 'Luis', rating: 6 }).expect(400);
    await request(app).put(`/api/restaurants/${r.body.id}/reviews`).send({ friendName: 'Luis', rating: 3.5 }).expect(400);

    const reviews = await request(app).get(`/api/restaurants/${r.body.id}/reviews`).expect(200);
    expect(reviews.body).toHaveLength(2);
    const detail = await request(app).get(`/api/restaurants/${r.body.id}`).expect(200);
    expect(detail.body.avgRating).toBe(3.5);
    expect(detail.body.reviewCount).toBe(2);

    const friends = await request(app).get('/api/friends').expect(200);
    expect(friends.body.map((f: any) => f.name).sort()).toEqual(['Ana', 'Luis']);
  });
});

describe('historial de cenas', () => {
  it('registra, corrige y elimina cenas; actualiza estadísticas', async () => {
    const r = await request(app).post('/api/restaurants').send({ name: 'Dalay', categories: ['asiaticos'] }).expect(201);
    expect(r.body.pending).toBe(true);
    const v = await request(app)
      .post('/api/visits')
      .send({ restaurant: r.body.id, date: '2026-11-20T21:00:00.000Z', attendees: ['Ana', 'Luis', 'Ana'], decidedBy: 'Luis', method: 'ruleta' })
      .expect(201);
    expect(v.body.attendees).toEqual(['Ana', 'Luis']);
    expect(v.body.restaurantName).toBe('Dalay');

    const detail = await request(app).get(`/api/restaurants/${r.body.id}`).expect(200);
    expect(detail.body.visitCount).toBe(1);
    expect(detail.body.pending).toBe(false);
    expect(detail.body.lastVisitAt).toBe('2026-11-20T21:00:00.000Z');

    await request(app).patch(`/api/visits/${v.body.id}`).send({ comment: 'Brutal', method: 'dedos' }).expect(200);
    await request(app).patch(`/api/visits/${v.body.id}`).send({ method: 'dados' }).expect(400);

    const stats = await request(app).get('/api/stats').expect(200);
    expect(stats.body.totals.visits).toBe(1);
    expect(stats.body.favoriteCategory).toBe('asiaticos');
    expect(stats.body.deciders[0]).toEqual({ name: 'Luis', count: 1 });

    // Borrar el restaurante conserva la cena con su nombre.
    await request(app).delete(`/api/restaurants/${r.body.id}`).expect(204);
    const visits = await request(app).get('/api/visits').expect(200);
    expect(visits.body[0].restaurantName).toBe('Dalay');

    await request(app).delete(`/api/visits/${v.body.id}`).expect(204);
    expect((await request(app).get('/api/visits')).body).toHaveLength(0);
  });

  it('no registra cenas para restaurantes inexistentes', async () => {
    await request(app)
      .post('/api/visits')
      .send({ restaurant: '64b7f0000000000000000000', date: new Date().toISOString() })
      .expect(404);
  });
});

describe('api', () => {
  it('devuelve 404 JSON en rutas desconocidas y health', async () => {
    await request(app).get('/api/nada').expect(404);
    const h = await request(app).get('/api/health').expect(200);
    expect(h.body.ok).toBe(true);
  });
});
