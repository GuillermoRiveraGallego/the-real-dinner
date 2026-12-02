import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { IconButton } from '../ui/Button';
import { isSoundOn, setSoundOn, unlockAudio } from '../../lib/feedback';

export function GameHeader({ title, subtitle, right, onBack }: { title: string; subtitle?: ReactNode; right?: ReactNode; onBack?: () => void }) {
  const navigate = useNavigate();
  const [sound, setSound] = useState(isSoundOn());
  return (
    <header className="relative z-30 flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-2">
      <IconButton label="Volver" onClick={onBack ?? (() => navigate('/decidir'))}>
        <ArrowLeft className="size-5" />
      </IconButton>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-2xl leading-tight font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="truncate text-xs font-semibold text-mute">{subtitle}</p>}
      </div>
      {right}
      <IconButton
        label={sound ? 'Silenciar' : 'Activar sonido'}
        onClick={() => {
          setSoundOn(!sound);
          setSound(!sound);
          if (!sound) unlockAudio();
        }}
      >
        {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5 text-mute" />}
      </IconButton>
    </header>
  );
}
