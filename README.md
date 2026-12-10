# 🍽️ ¿Dónde cenamos?

PWA para el grupo de amigos que nunca se pone de acuerdo sobre dónde cenar en Zaragoza: catálogo de restaurantes y cuatro juegos para decidir.

**App:** https://guillermoriveragallego.github.io/the-real-dinner/

La web es estática (GitHub Pages). Los **restaurantes** (editables desde la app con el código del grupo) y los **comentarios y valoraciones** se guardan en **Supabase**; lo demás (tu nombre, los amigos que has usado, los filtros) en el propio móvil. Funciona también sin conexión una vez abierta (los comentarios, en solo lectura).

## Qué incluye

| Sección | Qué hace |
| --- | --- |
| **Inicio** | Saludo, «¿Dónde cenamos hoy?», recomendación aleatoria, pendientes de probar, carruseles por categoría y accesos rápidos. |
| **Restaurantes** | Buscador, chips de categorías (selección múltiple), orden por nombre, precio o valoración, ficha con enlace a Google Maps y comentarios del grupo («Goiko · Nacho: no pidáis las patatas»). Añadir, editar y borrar con el **código del grupo**. |
| **Decidir** (dentro de Restaurantes) | 🎡 Ruleta · ☝️ Selector de dedos multitáctil · 💘 Swipe por turnos · ⚔️ Torneo de eliminación. El ganador se puede mandar al grupo por WhatsApp. |
| **Juegos** | 🕵️ **El Impostor** (un móvil que se pasan: todos tienen la palabra secreta menos el impostor; pistas, votación, última oportunidad, modo caos, palabras del grupo compartidas) · 💣 **La Bomba** · 🤯 **En la frente** · 🌡️ **El Termómetro** · 🚫 **Palabra prohibida** · ✋ **Stop** · 🎯 **Porras** (opciones o número más cercano, bote de puntos y tabla de porreros) · 🏆 **Rankings** (partidas de FIFA, pádel, mus… con Elo, podio y rachas; el Impostor puede guardar ahí sus partidas). |
| **Planes** | Planes por hacer del grupo (excursiones, viajes, conciertos…) en lista o en un mapa de OpenStreetMap: buscador de sitios, fecha con cuenta atrás, enlace, «me apunto» y «hecho». |
| **Cuentas** | Tipo Tricount: gastos a partes iguales, por partes o por importes; cada gasto se reparte solo entre quien estaba (si alguien se suma más tarde, no paga lo de antes); saldos, «quién paga a quién» con el mínimo de pagos y botón de «Pagado». |

## ✏️ Añadir o cambiar restaurantes

Desde la app: **Restaurantes → Añadir**, o en la ficha de un restaurante **✏️ Editar / 🗑️ Borrar**. La primera vez pide el **código del grupo** y el móvil lo recuerda.

- Cada cambio queda en la tabla `restaurant_history` de Supabase (versión anterior y posterior, quién y cuándo), así que todo se puede deshacer, también un borrado.
- `client/src/data/restaurants.ts` ya **no** es la lista real: solo se usa como respaldo mientras cargan los datos o si Supabase no está configurado.

## 🗄️ Supabase (restaurantes, comentarios y valoraciones)

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com) (*New project*; región Europa).
2. *SQL Editor → New query*: pega y ejecuta (*Run*) **todo** [`supabase/schema.sql`](supabase/schema.sql) (comentarios), después **todo** [`supabase/restaurants.sql`](supabase/restaurants.sql) (restaurantes, historial y restaurantes iniciales), luego **todo** [`supabase/group.sql`](supabase/group.sql) (cuentas, porras y rankings), **todo** [`supabase/impostor.sql`](supabase/impostor.sql) (palabras del grupo del Impostor), **todo** [`supabase/plans.sql`](supabase/plans.sql) (planes por hacer) y por último **todo** [`supabase/private.sql`](supabase/private.sql) (miembros del grupo y app privada: sin el código del grupo no se puede ni leer).
3. Fija el código del grupo en otra consulta (**no lo guardes en el repositorio**):
   ```sql
   select private.set_edit_code('vuestro-codigo');
   ```
   Para cambiarlo, vuelve a ejecutar esa línea con otro código; los móviles lo volverán a pedir.
4. *Project Settings → API* (o *Connect*): copia la **Project URL** y la **Publishable key** (`sb_publishable_…`, o la antigua *anon public*) en [`client/src/config.ts`](client/src/config.ts).
5. `npm run deploy` y sube los cambios.

Seguridad:

- La clave *publishable/anon* es **pública por diseño** (va dentro de la web). Lo que permite lo limitan las reglas RLS y las funciones de los `.sql`:
  - **Comentarios:** leer y añadir. No se pueden editar ni borrar desde la web.
  - **Restaurantes:** leer. Crear, editar y borrar solo con las funciones `save_restaurant` / `delete_restaurant`, que comprueban el código **en Supabase** (se guarda solo su hash bcrypt en un esquema privado; un código incorrecto tarda 1 s en responder para frenar intentos).
- Para corregir o borrar un comentario: Supabase → *Table Editor* → `notes`.
- Para recuperar un restaurante: Supabase → *Table Editor* → `restaurant_history` → copia el `before` del cambio.
- **Nunca** pongas la *secret* / *service_role* key en el código.
- Los nombres no están verificados (no hay cuentas): cada uno firma como quiere.
- El plan gratuito de Supabase pausa el proyecto tras ~1 semana sin actividad; se reactiva desde el panel con un clic.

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
| `npm test` | Tests (azar de los juegos, filtros, comentarios y el archivo de restaurantes) |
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
│   ├── src/data/restaurants.ts   Lista de respaldo (la real está en Supabase)
│   ├── src/config.ts             ← URL y clave pública de Supabase
│   ├── src/lib/                  Lógica pura y testeada: random, wheel, tournament, swipe, fingers, filters
│   ├── src/components/           UI, restaurante, juegos, layout
│   ├── src/pages/                Inicio, Restaurantes, Ficha, Decidir y pages/games/
│   └── scripts/                  Iconos, fallback 404 y publicación en la raíz
├── supabase/schema.sql           Comentarios + reglas de seguridad (RLS)
├── supabase/restaurants.sql      Restaurantes, historial y funciones con código de grupo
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
