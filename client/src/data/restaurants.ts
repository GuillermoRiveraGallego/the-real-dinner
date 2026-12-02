/**
 * ============================================================================
 *  🍽️  LISTA DE RESTAURANTES — edita este archivo para añadir, quitar o cambiar
 * ============================================================================
 *
 * Cada restaurante es un bloque { ... }. Solo `name` y `categories` son obligatorios;
 * el resto puedes dejarlo fuera y la app lo mostrará como «por completar».
 *
 *   name            Nombre tal cual quieres verlo.
 *   categories      Una o varias de:
 *                     'hamburguesas' | 'bocadillos' | 'pizzas' | 'tapas' | 'mexicanos'
 *                     'asiaticos' | 'carne' | 'kebab' | 'variada'
 *   neighborhood    Barrio o zona (p. ej. 'Delicias').
 *   address         Dirección (p. ej. 'Calle Mayor 1').
 *   price           Precio aproximado por persona en euros (p. ej. 15).
 *   mapsUrl         Enlace de Google Maps (https://maps.app.goo.gl/...).
 *                   Si no lo pones, el botón buscará el nombre en Maps.
 *   image           Foto: una URL https://... o un archivo dentro de client/public/restaurants/
 *                   escrito como 'restaurants/goiko.jpg'.
 *   pending         true si aún no lo habéis probado.
 *   notes           Cualquier nota: qué pedir, si hay que reservar…
 *
 * Ejemplo completo:
 *   {
 *     name: 'La Tasca de Pepe',
 *     categories: ['tapas', 'carne'],
 *     neighborhood: 'Centro',
 *     address: 'Calle Mayor 1',
 *     price: 18,
 *     mapsUrl: 'https://maps.app.goo.gl/xxxxx',
 *     image: 'restaurants/tasca-pepe.jpg',
 *     pending: true,
 *     notes: 'Pedid las bravas.',
 *   },
 *
 * Después de editar: `npm run deploy` y subir los cambios (ver README).
 */
import type { RestaurantEntry } from '../types';

export const RESTAURANTS: RestaurantEntry[] = [
  // ---------- 🍔 Hamburguesas ----------
  { name: 'Goiko', categories: ['hamburguesas'] },
  { name: 'Nola', categories: ['hamburguesas'] },
  { name: 'Freddies', categories: ['hamburguesas'] },
  { name: 'Mai Tai', categories: ['hamburguesas'] },
  { name: 'Dalay', categories: ['hamburguesas', 'bocadillos'], neighborhood: 'Valdespartera' },

  // ---------- 🥖 Bocadillos ----------
  { name: 'Nomada', categories: ['bocadillos'] },
  { name: 'Viña de Tito', categories: ['bocadillos'] },
  { name: 'Cebrian', categories: ['bocadillos'] },

  // ---------- 🍕 Pizzas ----------
  { name: 'Grosso Napoletano', categories: ['pizzas'] },
  { name: 'La Mafia', categories: ['pizzas'] },
  { name: 'Pizzeria Bruno', categories: ['pizzas'] },

  // ---------- Sin categoría todavía (añadid la suya) ----------
  { name: 'La Amiga (Lyn)', categories: [] },
  { name: 'Suspiros de Maxi', categories: [] },
  { name: 'Zizpizape', categories: [] },
];
