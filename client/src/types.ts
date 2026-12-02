export type CategoryKey =
  | 'hamburguesas'
  | 'bocadillos'
  | 'pizzas'
  | 'tapas'
  | 'mexicanos'
  | 'asiaticos'
  | 'carne'
  | 'kebab'
  | 'variada';

export type DecisionMethod = 'ruleta' | 'dedos' | 'tinder' | 'eliminacion';

/** Lo que se escribe en src/data/restaurants.ts. */
export interface RestaurantEntry {
  name: string;
  categories: CategoryKey[];
  neighborhood?: string;
  address?: string;
  price?: number;
  mapsUrl?: string;
  image?: string;
  pending?: boolean;
  notes?: string;
}

/** Restaurante ya normalizado que usa la app. */
export interface Restaurant {
  id: string;
  name: string;
  image: string;
  categories: CategoryKey[];
  neighborhood: string;
  address: string;
  pricePerPerson: number | null;
  mapsUrl: string;
  pending: boolean;
  notes: string;
}
