import type { Restaurant } from '../types';
import { mapsSearchUrl } from './format';

export function whatsappShareUrl(r: Pick<Restaurant, 'name' | 'address' | 'mapsUrl' | 'neighborhood'>, how: string) {
  const maps = r.mapsUrl || mapsSearchUrl(r.name, r.address);
  const lines = [
    `🍽️ *¡Decidido!* Esta noche cenamos en *${r.name}*`,
    r.neighborhood ? `📍 ${r.neighborhood}` : '',
    `🎲 Elegido con: ${how}`,
    `🗺️ ${maps}`,
  ].filter(Boolean);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
