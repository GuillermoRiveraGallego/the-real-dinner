import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './http';
import type { Friend, Restaurant, RestaurantInput, Review, Stats, Visit, VisitInput } from '../types';

export const qk = {
  restaurants: ['restaurants'] as const,
  restaurant: (id: string) => ['restaurants', id] as const,
  reviews: (id: string) => ['reviews', id] as const,
  visits: ['visits'] as const,
  friends: ['friends'] as const,
  stats: ['stats'] as const,
};

export const useRestaurants = () => useQuery({ queryKey: qk.restaurants, queryFn: () => api<Restaurant[]>('/restaurants') });

export const useRestaurant = (id: string | undefined) =>
  useQuery({
    queryKey: qk.restaurant(id ?? ''),
    queryFn: () => api<Restaurant>(`/restaurants/${id}`),
    enabled: !!id,
  });

export const useReviews = (id: string | undefined) =>
  useQuery({ queryKey: qk.reviews(id ?? ''), queryFn: () => api<Review[]>(`/restaurants/${id}/reviews`), enabled: !!id });

export const useVisits = () => useQuery({ queryKey: qk.visits, queryFn: () => api<Visit[]>('/visits?limit=500') });

export const useFriends = () => useQuery({ queryKey: qk.friends, queryFn: () => api<Friend[]>('/friends'), staleTime: 60_000 });

export const useStats = () => useQuery({ queryKey: qk.stats, queryFn: () => api<Stats>('/stats') });

/** Tras cualquier cambio, refresca todo lo derivado (las estadísticas dependen de todo). */
function useInvalidateAll() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.restaurants }),
      qc.invalidateQueries({ queryKey: ['reviews'] }),
      qc.invalidateQueries({ queryKey: qk.visits }),
      qc.invalidateQueries({ queryKey: qk.friends }),
      qc.invalidateQueries({ queryKey: qk.stats }),
    ]);
}

export function useSaveRestaurant() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: Partial<RestaurantInput> }) =>
      id ? api<Restaurant>(`/restaurants/${id}`, { method: 'PATCH', body: data }) : api<Restaurant>('/restaurants', { method: 'POST', body: data }),
    onSuccess: invalidate,
  });
}

export function useDeleteRestaurant() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/restaurants/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export function useSaveReview() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ restaurantId, ...body }: { restaurantId: string; friendName: string; rating: number; comment: string }) =>
      api<Review>(`/restaurants/${restaurantId}/reviews`, { method: 'PUT', body }),
    onSuccess: invalidate,
  });
}

export function useDeleteReview() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/reviews/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export function useSaveVisit() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: Partial<VisitInput> }) =>
      id ? api<Visit>(`/visits/${id}`, { method: 'PATCH', body: data }) : api<Visit>('/visits', { method: 'POST', body: data }),
    onSuccess: invalidate,
  });
}

export function useDeleteVisit() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/visits/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export function useRegisterFriend() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api<Friend>('/friends', { method: 'POST', body: { name } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.friends }),
  });
}

export function useDeleteFriend() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/friends/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.friends }),
  });
}
