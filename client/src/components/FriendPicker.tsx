import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useUser } from '../context/UserContext';
import { Avatar, Chip, inputClass } from './ui/misc';

/** Selección múltiple de amigos (nombres usados antes en este móvil) + añadir nombres nuevos. */
export function FriendPicker({ value, onChange, placeholder = 'Añadir nombre…' }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const { name: me, knownNames, rememberNames } = useUser();
  const [draft, setDraft] = useState('');

  const options = useMemo(() => {
    const all = [...(me ? [me] : []), ...value, ...knownNames];
    const seen = new Set<string>();
    return all.filter((n) => {
      const k = n.trim().toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [me, value, knownNames]);

  const has = (n: string) => value.some((v) => v.toLowerCase() === n.toLowerCase());
  const toggle = (n: string) => onChange(has(n) ? value.filter((v) => v.toLowerCase() !== n.toLowerCase()) : [...value, n]);
  const add = () => {
    const n = draft.trim().slice(0, 40);
    if (n && !has(n)) {
      onChange([...value, n]);
      rememberNames([n]);
    }
    setDraft('');
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {options.map((n) => (
          <Chip key={n} size="sm" active={has(n)} onClick={() => toggle(n)}>
            <Avatar name={n} size={20} />
            {n}
          </Chip>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input className={`${inputClass} py-2.5`} value={draft} maxLength={40} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" aria-label="Añadir" disabled={!draft.trim()} className="grid size-12 shrink-0 place-items-center rounded-2xl bg-smoke text-flame disabled:opacity-40 active:scale-90">
          <Plus className="size-5" />
        </button>
      </form>
    </div>
  );
}
