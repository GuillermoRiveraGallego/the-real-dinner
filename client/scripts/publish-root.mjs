// Publica el build del frontend (client/dist) en la RAÍZ del repositorio, porque GitHub Pages
// está configurado como "Deploy from a branch" → main → / (root).
//
// Seguridad: solo borra lo que este mismo script publicó la vez anterior (listado en
// .pages-manifest.json). Nunca toca client/, server/, README.md, package.json, etc.
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '..', 'dist');
const root = path.resolve(here, '..', '..');
const manifestPath = path.join(root, '.pages-manifest.json');

// Entradas de la raíz que el build jamás debe sobrescribir.
const PROTECTED = new Set(['client', 'server', 'supabase', 'node_modules', '.git', '.gitignore', 'package.json', 'package-lock.json', 'README.md', 'render.yaml', '.pages-manifest.json']);

if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('✗ No existe client/dist/index.html. Ejecuta antes el build del cliente.');
  process.exit(1);
}

const entries = readdirSync(dist);
const clash = entries.filter((e) => PROTECTED.has(e));
if (clash.length) {
  console.error(`✗ El build contiene entradas protegidas: ${clash.join(', ')}`);
  process.exit(1);
}

// 1) Retira la publicación anterior.
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : [];
for (const entry of previous) {
  if (PROTECTED.has(entry) || entry.includes('/') || entry.includes('\\') || entry.startsWith('..')) continue;
  rmSync(path.join(root, entry), { recursive: true, force: true });
}

// 2) Copia el build nuevo.
for (const entry of entries) {
  cpSync(path.join(dist, entry), path.join(root, entry), { recursive: true });
}
writeFileSync(manifestPath, JSON.stringify(entries.sort(), null, 2) + '\n');

console.log(`✓ Publicadas ${entries.length} entradas en la raíz del repo: ${entries.join(', ')}`);
console.log('  Siguiente paso: git add -A && git commit -m "deploy" && git push');
