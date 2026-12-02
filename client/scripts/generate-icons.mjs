// Genera el logo (ruleta con puntero) y los iconos PWA a partir de un SVG.
// Uso: npm run icons -w client
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const pub = path.resolve(here, '..', 'public');
mkdirSync(pub, { recursive: true });

const COLORS = ['#FF5C1A', '#FFC93C', '#FF3D7F', '#FF8A3D', '#8B5CF6', '#FFB020'];

function wheel(cx, cy, r) {
  const n = COLORS.length;
  const pt = (a, rr = r) => [cx + rr * Math.sin(a), cy - rr * Math.cos(a)];
  let out = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const [x0, y0] = pt(a0);
    const [x1, y1] = pt(a1);
    out += `<path d="M${cx},${cy} L${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 0 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z" fill="${COLORS[i]}"/>`;
  }
  return out;
}

/** @param {{ pad: number, rounded: boolean }} opts */
function logoSvg({ pad, rounded }) {
  const S = 512;
  const inner = S - pad * 2;
  const cx = S / 2;
  const cy = S / 2 + inner * 0.04;
  const r = inner * 0.36;
  const bg = rounded ? `<rect width="${S}" height="${S}" rx="${S * 0.23}" fill="#0b0b0c"/>` : `<rect width="${S}" height="${S}" fill="#0b0b0c"/>`;
  const glow = `<circle cx="${cx}" cy="${cy}" r="${r * 1.32}" fill="url(#g)"/>`;
  const ring = `<circle cx="${cx}" cy="${cy}" r="${r + inner * 0.03}" fill="#1c1c1f"/>`;
  const hub = `<circle cx="${cx}" cy="${cy}" r="${r * 0.26}" fill="#0b0b0c"/><circle cx="${cx}" cy="${cy}" r="${r * 0.13}" fill="#fff"/>`;
  const pw = inner * 0.075;
  const top = cy - r - inner * 0.07;
  const pointer = `<path d="M${cx - pw},${top} L${cx + pw},${top} L${cx},${top + pw * 2.3} Z" fill="#fff" stroke="#0b0b0c" stroke-width="${inner * 0.012}" stroke-linejoin="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
<defs><radialGradient id="g"><stop offset="0.55" stop-color="#FF5C1A" stop-opacity="0.45"/><stop offset="1" stop-color="#FF5C1A" stop-opacity="0"/></radialGradient></defs>
${bg}${glow}${ring}<g transform="rotate(-15 ${cx} ${cy})">${wheel(cx, cy, r)}</g>${hub}${pointer}</svg>`;
}

const rounded = logoSvg({ pad: 40, rounded: true });
const square = logoSvg({ pad: 40, rounded: false });
const maskable = logoSvg({ pad: 110, rounded: false });

writeFileSync(path.join(pub, 'favicon.svg'), rounded);
writeFileSync(path.join(pub, 'logo.svg'), rounded);

const out = async (svg, size, file) => {
  await sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toFile(path.join(pub, file));
  console.log('✓', file);
};
await out(rounded, 192, 'pwa-192.png');
await out(square, 512, 'pwa-512.png');
await out(maskable, 512, 'maskable-512.png');
await out(square, 180, 'apple-touch-icon.png');
