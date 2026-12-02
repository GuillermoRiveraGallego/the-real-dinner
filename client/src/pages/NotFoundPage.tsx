import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/misc';

export default function NotFoundPage() {
  return (
    <div className="px-4 pt-[calc(env(safe-area-inset-top)+3rem)]">
      <EmptyState
        emoji="🧭"
        title="Aquí no hay mesa"
        text="Esta página no existe. Volvamos a lo importante: decidir dónde cenar."
        action={
          <Link to="/" className="rounded-full bg-flame px-5 py-3 font-bold text-ink">
            Ir al inicio
          </Link>
        }
      />
    </div>
  );
}
