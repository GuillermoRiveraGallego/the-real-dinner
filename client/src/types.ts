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

export type DecisionMethod = 'ruleta' | 'dedos' | 'tinder' | 'eliminacion' | 'otro';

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
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  avgRating: number | null;
  reviewCount: number;
  visitCount: number;
  lastVisitAt: string | null;
}

export type RestaurantInput = Pick<
  Restaurant,
  'name' | 'image' | 'categories' | 'neighborhood' | 'address' | 'pricePerPerson' | 'mapsUrl' | 'pending' | 'notes'
> & { createdBy?: string };

export interface Review {
  id: string;
  restaurant: string;
  friendName: string;
  rating: number;
  comment: string;
  date: string;
}

export interface Visit {
  id: string;
  restaurant: string;
  restaurantName: string;
  date: string;
  attendees: string[];
  decidedBy: string;
  method: DecisionMethod;
  comment: string;
  createdBy: string;
  createdAt: string;
}

export type VisitInput = Pick<Visit, 'restaurant' | 'date' | 'attendees' | 'decidedBy' | 'method' | 'comment'> & { createdBy?: string };

export interface Friend {
  id: string;
  name: string;
  lastSeenAt: string;
}

export interface NameCount {
  name: string;
  count: number;
}

export interface Stats {
  totals: { visits: number; restaurants: number; reviews: number; pending: number };
  topRated: Restaurant[];
  mostVisited: Restaurant[];
  leastVisited: Restaurant[];
  pending: Restaurant[];
  categories: Array<{ category: CategoryKey; count: number }>;
  favoriteCategory: CategoryKey | null;
  deciders: NameCount[];
  diners: NameCount[];
  methods: Array<{ method: DecisionMethod; count: number }>;
  monthly: Array<{ month: string; count: number }>;
}
