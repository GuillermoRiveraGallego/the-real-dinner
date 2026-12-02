// GitHub Pages no tiene reescrituras: cualquier ruta profunda (/the-real-dinner/ranking) devolvería 404.
// Copiamos index.html como 404.html para que GitHub Pages sirva la SPA y React Router resuelva la ruta.
// Una vez instalado el service worker, la navegación offline usa su propio fallback.
import { copyFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
copyFileSync(path.join(dist, 'index.html'), path.join(dist, '404.html'));
writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('✓ dist/404.html y dist/.nojekyll generados');
