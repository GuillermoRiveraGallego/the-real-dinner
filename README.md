# 🍽️ ¿Dónde cenamos?

PWA para el grupo de amigos que nunca se pone de acuerdo sobre dónde cenar en Zaragoza: catálogo de restaurantes y cuatro juegos para decidir.

**App:** https://guillermoriveragallego.github.io/the-real-dinner/

Es **solo frontend**: no hay servidor ni base de datos. Los restaurantes están en un archivo del código y lo demás (tu nombre, los amigos que has usado, los filtros) se guarda en el propio móvil. Funciona también sin conexión una vez abierta.

## Qué incluye

| Sección | Qué hace |
| --- | --- |
| **Inicio** | Saludo, «¿Dónde cenamos hoy?», recomendación aleatoria, pendientes de probar, carruseles por categoría y accesos rápidos. |
| **Restaurantes** | Buscador, chips de categorías (selección múltiple), orden por nombre o precio y ficha con enlace a Google Maps. |
| **Decidir** | 🎡 Ruleta · ☝️ Selector de dedos multitáctil · 💘 Swipe por turnos · ⚔️ Torneo de eliminación. El ganador se puede mandar al grupo por WhatsApp. |

## ✏️ Añadir o cambiar restaurantes

Todo está en **[`client/src/data/restaurants.ts`](client/src/data/restaurants.ts)**. Cada restaurante es un bloque:

```ts
{ name: 'Goiko', categories: ['hamburguesas'] },
{
  name: 'La Tasca de Pepe',
  categories: ['tapas', 'carne'],
  neighborhood: 'Centro',
  address: 'Calle Mayor 1',
  price: 18,                                   // € por persona (opcional)
  mapsUrl: 'https://maps.app.goo.gl/xxxxx',    // opcional
  image: 'restaurants/tasca-pepe.jpg',         // opcional
  pending: true,                               // aún no lo hemos probado
  notes: 'Pedid las bravas.',
},
```

- Solo `name` y `categories` son obligatorios.
- Categorías válidas: `hamburguesas`, `bocadillos`, `pizzas`, `tapas`, `mexicanos`, `asiaticos`, `carne`, `kebab`, `variada`.
- **Fotos:** una URL `https://…` o un archivo en `client/public/restaurants/` (créala si no existe), escrito como `'restaurants/foto.jpg'`. Mejor fotos ligeras (~900 px, < 300 KB).
- Sin foto, la app pinta una portada con el emoji de la categoría.

Después de editar, publica (ver abajo). `npm test` comprueba el archivo: nombres repetidos, categorías mal escritas, enlaces sin `https://`…

## Desarrollo

Requisitos: Node 20+ (probado con Node 24).

```bash
npm install
npm run dev        # http://localhost:5173/the-real-dinner/
```

Desde el móvil en la misma wifi: `http://<IP-del-PC>:5173/the-real-dinner/`.

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm test` | Tests (azar de los juegos, filtros y el archivo de restaurantes) |
| `npm run typecheck` | Comprobación de tipos |
| `npm run build` | Compila en `client/dist` |
| `npm run deploy` | Compila y publica el build en la raíz del repo para GitHub Pages |
| `npm run icons -w client` | Regenera los iconos de la PWA |

## Publicar en GitHub Pages

GitHub Pages está configurado como **Deploy from a branch → `main` → `/ (root)`**, sin GitHub Actions: sirve tal cual los ficheros de la raíz de `main`. Por eso el build (`index.html`, `404.html`, `assets/`, `sw.js`, `manifest.webmanifest`, iconos, `.nojekyll`) se versiona en la raíz, junto al código.

```bash
npm test
npm run deploy
git add -A && git commit -m "deploy: <qué has cambiado>" && git push
```

`npm run deploy` compila `client/` con la base `/the-real-dinner/` y copia `client/dist/` a la raíz. Solo sustituye lo que publicó la vez anterior (lo apunta en `.pages-manifest.json`), nunca el código fuente. Los ficheros compilados de la raíz no se editan a mano.

GitHub Pages publica el commit en 1–2 minutos. La app instalada se actualiza sola: al abrirla aparece «¡Hay una versión nueva!» → *Actualizar*.

Detalles:

- **Base path**: `vite.config.ts` usa `VITE_BASE` (por defecto `/the-real-dinner/`) para assets, manifest, service worker y rutas.
- **Rutas profundas**: Pages no tiene reescrituras, así que el build copia `index.html` a `404.html`; abrir `/the-real-dinner/decidir/ruleta` carga la app y el router resuelve la ruta.

## Arquitectura

```
the-real-dinner/
├── client/
│   ├── src/data/restaurants.ts   ← la lista de restaurantes
│   ├── src/lib/                  Lógica pura y testeada: random, wheel, tournament, swipe, fingers, filters
│   ├── src/components/           UI, restaurante, juegos, layout
│   ├── src/pages/                Inicio, Restaurantes, Ficha, Decidir y pages/games/
│   └── scripts/                  Iconos, fallback 404 y publicación en la raíz
└── index.html, assets/, sw.js…   Build publicado (lo genera `npm run deploy`)
```

React 19 + TypeScript + Vite + Tailwind CSS 4 + Framer Motion + Lucide + vite-plugin-pwa.

### Aleatoriedad

Todos los sorteos usan `crypto.getRandomValues` con muestreo por rechazo (sin sesgo), en `client/src/lib/random.ts`.

- **Ruleta**: primero se elige el ganador de forma uniforme y después se calcula la rotación final exacta para que se detenga sobre él. Los tests comprueban, para 1–24 segmentos, que el segmento bajo el puntero es *siempre* el elegido y que la distribución es uniforme.
- **Dedos**: elección uniforme entre los dedos activos.
- **Swipe**: cada votante ve los restaurantes en orden aleatorio; el resultado ordena por votos positivos, marca los unánimes y permite una ruleta solo con las coincidencias.
- **Eliminación**: emparejamientos sorteados; con número impar, uno pasa directo. Siempre n − 1 duelos.

### Selector de dedos (multitáctil)

- Usa **Touch Events** (iOS Safari y Chrome Android). En cada evento la lista `touches` se toma como fuente de verdad y se reconcilia con los dedos conocidos, lo que evita dedos «fantasma». Si no hay Touch Events, usa **Pointer Events**. El ratón no cuenta: no se simula el multitáctil.
- Cada círculo sigue a su dedo. Añadir o quitar un dedo antes del resultado reinicia la cuenta atrás. `touchcancel` limpia los dedos y pasar la app a segundo plano reinicia el juego.
- `touch-action: none` solo en la superficie del juego.
- El máximo de dedos lo pone el dispositivo: los iPhone suelen limitarlo a 5.

## PWA

- Instalable en iOS («Compartir → Añadir a pantalla de inicio») y Android, en modo `standalone`, con iconos, pantalla de carga y soporte de *safe areas*.
- El service worker precachea toda la app (incluidas fuentes y fotos locales): funciona sin conexión.
- Las actualizaciones no recargan solas en mitad de un juego: se ofrece un botón *Actualizar*.
