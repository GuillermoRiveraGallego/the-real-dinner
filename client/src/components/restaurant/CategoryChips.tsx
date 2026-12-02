import { CATEGORIES } from '../../lib/categories';
import type { CategoryKey } from '../../types';
import { Chip } from '../ui/misc';

/** Fila de chips de categorías con selección múltiple. Scroll horizontal SOLO dentro de la fila. */
export function CategoryChips({
  value,
  onChange,
  wrap,
  size,
}: {
  value: CategoryKey[];
  onChange: (v: CategoryKey[]) => void;
  wrap?: boolean;
  size?: 'sm' | 'md';
}) {
  const toggle = (k: CategoryKey) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className={wrap ? 'flex flex-wrap gap-2' : 'no-scrollbar -mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1'}>
      {!wrap && (
        <Chip active={value.length === 0} onClick={() => onChange([])} emoji="✨" size={size}>
          Todo
        </Chip>
      )}
      {CATEGORIES.map((c) => (
        <Chip key={c.key} active={value.includes(c.key)} onClick={() => toggle(c.key)} emoji={c.emoji} size={size}>
          {c.label}
        </Chip>
      ))}
    </div>
  );
}
