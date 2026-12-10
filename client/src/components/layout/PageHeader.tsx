import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { IconButton } from '../ui/Button';

/** Cabecera de subpágina: volver + título grande. */
export function PageHeader({ title, kicker, back, right }: { title: ReactNode; kicker?: ReactNode; back?: string; right?: ReactNode }) {
  const navigate = useNavigate();
  return (
    <header className="flex items-start gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.9rem)]">
      {back && (
        <IconButton label="Volver" className="mt-1" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(back))}>
          <ArrowLeft className="size-5" />
        </IconButton>
      )}
      <div className="min-w-0 flex-1">
        {kicker && <p className="truncate text-sm font-semibold text-mute">{kicker}</p>}
        <h1 className="font-display text-[34px] leading-[1.02] font-extrabold tracking-tight text-balance">{title}</h1>
      </div>
      {right && <div className="mt-1 flex shrink-0 gap-2">{right}</div>}
    </header>
  );
}

/** Aviso cuando Supabase no está configurado o falta ejecutar el SQL. */
export function SyncNotice({ status, error }: { status: string; error: string | null }) {
  if (status === 'disabled')
    return <p className="mx-4 mt-4 rounded-2xl border border-sun/30 bg-sun/10 p-3.5 text-sm text-sun">Esta sección necesita Supabase configurado (ver README).</p>;
  if (status === 'error' && error)
    return <p className="mx-4 mt-4 rounded-2xl border border-nope/30 bg-nope/10 p-3.5 text-sm text-nope">{error}</p>;
  return null;
}
