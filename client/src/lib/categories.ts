import type { CategoryKey, DecisionMethod } from '../types';

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
  emoji: string;
  /** Degradado para las portadas sin foto. */
  from: string;
  to: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { key: 'hamburguesas', label: 'Hamburguesas', emoji: '🍔', from: '#FF5C1A', to: '#B4320B' },
  { key: 'bocadillos', label: 'Bocadillos', emoji: '🥖', from: '#E8A33D', to: '#8A5310' },
  { key: 'pizzas', label: 'Pizzas', emoji: '🍕', from: '#F43F5E', to: '#8A1530' },
  { key: 'tapas', label: 'Tapas', emoji: '🫒', from: '#84CC16', to: '#3F6212' },
  { key: 'mexicanos', label: 'Mexicanos', emoji: '🌮', from: '#FFB020', to: '#C2410C' },
  { key: 'asiaticos', label: 'Asiáticos', emoji: '🍜', from: '#EF4444', to: '#7F1D1D' },
  { key: 'carne', label: 'Carne', emoji: '🥩', from: '#BE123C', to: '#4C0519' },
  { key: 'kebab', label: 'Kebab', emoji: '🥙', from: '#D97706', to: '#78350F' },
  { key: 'variada', label: 'Variada', emoji: '🍽️', from: '#8B5CF6', to: '#3B0764' },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<CategoryKey, CategoryMeta>;

export const categoryEmoji = (keys: CategoryKey[]) => (keys[0] ? CATEGORY_MAP[keys[0]]?.emoji : '🍽️') ?? '🍽️';

export const METHODS: Record<DecisionMethod, { label: string; emoji: string }> = {
  ruleta: { label: 'Ruleta', emoji: '🎡' },
  dedos: { label: 'Dedos', emoji: '☝️' },
  tinder: { label: 'Swipe', emoji: '💘' },
  eliminacion: { label: 'Eliminación', emoji: '⚔️' },
  otro: { label: 'A dedo', emoji: '🤷' },
};
