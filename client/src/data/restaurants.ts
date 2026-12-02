/**
 * ============================================================================
 *  🍽️  Lista de RESPALDO de restaurantes
 * ============================================================================
 *
 * Los restaurantes ya se crean, editan y borran DESDE LA APP (con el código del grupo)
 * y se guardan en Supabase (tabla restaurants). Cambiar este archivo NO cambia la app.
 *
 * Esta lista solo se usa:
 *   - la primera vez que se abre la app, mientras llegan los datos de Supabase;
 *   - si Supabase no está configurado (client/src/config.ts vacío).
 * Coincide con los restaurantes iniciales de supabase/restaurants.sql.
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
