export const CATEGORIES = [
  'hamburguesas',
  'bocadillos',
  'pizzas',
  'tapas',
  'mexicanos',
  'asiaticos',
  'carne',
  'kebab',
  'variada',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const DECISION_METHODS = ['ruleta', 'dedos', 'tinder', 'eliminacion', 'otro'] as const;
export type DecisionMethod = (typeof DECISION_METHODS)[number];

/** Clave normalizada para comparar nombres sin importar mayúsculas, tildes o espacios. */
export function nameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
