# 🍽️ ¿Dónde cenamos?

PWA para el grupo de amigos que nunca se pone de acuerdo sobre dónde cenar en Zaragoza: catálogo compartido de restaurantes, cuatro juegos para decidir, valoraciones, historial de cenas y ranking.

**Producción (frontend):** https://guillermoriveragallego.github.io/the-real-dinner/

## Qué incluye

| Sección | Qué hace |
| --- | --- |
| **Inicio** | Saludo, «¿Dónde cenamos hoy?», recomendación aleatoria, última cena, mejor valorados, pendientes y accesos por categoría. |
| **Restaurantes** | Catálogo compartido con buscador, chips de categorías (selección múltiple), orden por valoración/precio/nombre/última visita, alta/edición/borrado y fotos (desde la cámara o por URL). |
| **Decidir** | 🎡 Ruleta · ☝️ Selector de dedos multitáctil · 💘 Swipe por turnos · ⚔️ Torneo de eliminación. |
| **Ranking** | Podio, más/menos visitados, comida favorita, quién decide más, cenas por mes y pendientes. |
| **Historial** | Cenas por mes; se corrigen o borran tocándolas. |

Sin cuentas ni contraseñas: cada persona elige su nombre (se guarda en `localStorage` y se cambia tocando el avatar en Inicio). **Los nombres no son identidades verificadas.**

## Arquitectura

```
the-real-dinner/
├── client/                React 19 + TypeScript + Vite + Tailwind 4 + Framer Motion + TanStack Query
│   ├── src/lib/           Lógica pura y testeada: random, wheel, tournament, swipe, fingers, filters
│   ├── src/api/           Cliente HTTP (errores explícitos sin conexión) y hooks de datos
│   ├── src/components/    UI (hojas, chips, estrellas…), restaurante, juegos, layout
│   ├── src/pages/         Pantallas + pages/games/ (Ruleta, Dedos, Swipe, Eliminación)
│   └── scripts/           Generación de iconos PWA y fallback SPA para GitHub Pages
├── server/                Express 5 + Mongoose 9 + Zod 4
│   ├── src/models/        Restaurant, Friend, Review, Visit
│   ├── src/routes/        REST: restaurants, reviews, visits, friends, stats
│   ├── src/middleware/    Validación, saneado de entradas, errores
│   ├── src/seed/          Restaurantes iniciales
│   └── test/              Tests de integración de la API (MongoDB en memoria)
├── index.html, assets/…   Build publicado del frontend (lo genera `npm run deploy`, no editar)
└── render.yaml            Blueprint opcional para desplegar la API en Render
```

- Las estadísticas de cada restaurante (media, nº de valoraciones, visitas y última visita) se calculan en el servidor por agregación: no hay contadores duplicados que se puedan desincronizar.
- Una valoración por nombre y restaurante: volver a valorar con el mismo nombre (sin importar mayúsculas ni tildes) la edita.
- Al registrar una cena el restaurante deja de estar «pendiente de probar». Ganar un juego **no** registra nada: hay que confirmar la cena.
- Borrar un restaurante elimina sus valoraciones, pero las cenas del historial se conservan con el nombre.

### Aleatoriedad

Todos los sorteos usan `crypto.getRandomValues` con muestreo por rechazo (sin sesgo de módulo) — ver `client/src/lib/random.ts`.

- **Ruleta**: primero se elige el ganador de forma uniforme y después se calcula la rotación final exacta para que se detenga sobre él (en una posición aleatoria del segmento, lejos de los bordes). Los tests comprueban, para 1–24 segmentos y giros acumulados, que el segmento bajo el puntero es *siempre* el ganador elegido, y que la distribución es uniforme.
- **Dedos**: elección uniforme entre los identificadores táctiles activos.
- **Swipe**: cada votante ve los restaurantes en orden aleatorio; el resultado ordena por votos positivos y marca los unánimes.
- **Eliminación**: emparejamientos sorteados; con número impar, uno pasa directo (bye). Siempre n − 1 duelos.

### Selector de dedos (multitáctil)

- Usa **Touch Events** (iOS Safari y Chrome Android): en cada evento la lista `touches` se toma como fuente de verdad y se reconcilia con los dedos conocidos, lo que elimina dedos «fantasma» si se pierde un `touchend`. Si el navegador no tiene Touch Events, usa **Pointer Events** (`pointerId`). El ratón no cuenta: no se simula el multitáctil.
- Cada círculo sigue a su identificador; añadir o quitar un dedo antes del resultado reinicia la cuenta atrás; `touchcancel` limpia los dedos y pasar la app a segundo plano reinicia el juego.
- `touch-action: none` solo en la superficie del juego; además se bloquean el menú contextual y el gesto de pellizco de Safari dentro de ella.
- El número máximo de dedos lo pone el dispositivo: los iPhone suelen limitarlo a 5 toques simultáneos; iPad y muchos Android admiten más.

## Desarrollo local

Requisitos: Node 20+ (probado con Node 24).

```bash
npm install
npm run dev
```

- Web: http://localhost:5173/the-real-dinner/ (también accesible desde el móvil en la misma red: `http://<IP-del-PC>:5173/the-real-dinner/`)
- API: http://localhost:4000/api

No necesitas instalar MongoDB: por defecto `MONGODB_URI=memory` levanta un MongoDB local con `mongodb-memory-server` que guarda los datos en `server/.data/` (la primera vez descarga el binario). Para usar tu propio MongoDB, copia `server/.env.example` a `server/.env` y cambia `MONGODB_URI`.

En el primer arranque con la base de datos vacía se insertan los restaurantes iniciales (`server/src/seed/seed.ts`):

- 🍔 **Hamburguesas:** Goiko, Nola, Freddies, Mai Tai, Dalay (Valdespartera; también bocadillos)
- 🥖 **Bocadillos:** Nomada, Viña de Tito, Cebrian, Dalay
- 🍕 **Pizzas:** Grosso Napoletano, La Mafia, Pizzeria Bruno
- Sin categoría aún: La Amiga (Lyn), Suspiros de Maxi, Zizpizape
 Solo llevan los datos conocidos con certeza; dirección, precio, fotos y enlaces quedan **pendientes de completar** desde la app (la ficha avisa de qué falta). `npm run seed` inserta los que falten y añade a los existentes las categorías del seed que no tengan; no toca nombres, precios, direcciones, notas ni valoraciones.

### Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | API + web con recarga en caliente |
| `npm test` | Tests del azar (cliente) y de la API (servidor) |
| `npm run typecheck` | Comprobación de tipos de ambos paquetes |
| `npm run build` | Compila servidor y cliente |
| `npm run deploy` | Compila el frontend y lo publica en la raíz del repo para GitHub Pages |
| `npm run icons -w client` | Regenera los iconos PWA desde el SVG |

### Probar en el móvil

Los gestos multitáctiles, la vibración y la instalación solo se pueden comprobar de verdad en un dispositivo físico:

1. `npm run dev` y abre `http://<IP-del-PC>:5173/the-real-dinner/` en el móvil (misma wifi).
2. Selector de dedos: prueba con 2–5 dedos, levanta uno durante la cuenta atrás (debe reiniciarse) y bloquea el móvil a mitad (debe reiniciarse).
3. La instalación como app y el service worker requieren HTTPS: pruébalos en la URL de GitHub Pages.

## Despliegue

GitHub Pages solo sirve ficheros estáticos, así que el despliegue tiene dos partes:

### 1. API (Express + MongoDB)

1. Crea una base de datos gratuita en [MongoDB Atlas](https://www.mongodb.com/atlas), un usuario y permite el acceso de red desde tu proveedor (o `0.0.0.0/0`).
2. Despliega `server/` en un servicio Node (Render, Railway, Fly.io…). Con Render: *New → Blueprint* sobre este repo usa `render.yaml`; o a mano:
   - Build: `npm ci --include=dev && npm run build -w server`
   - Start: `npm run start -w server`
   - Variables: `NODE_ENV=production`, `MONGODB_URI=<cadena de Atlas>`, `CORS_ORIGINS=https://guillermoriveragallego.github.io`
3. Comprueba `https://<tu-api>/api/health` → `{"ok":true,"db":"up"}`.

> En el plan gratuito de Render el servicio se duerme tras un rato sin uso; la primera petición puede tardar ~30 s.

### 2. Frontend (GitHub Pages, sin GitHub Actions)

GitHub Pages está configurado como **Deploy from a branch → `main` → `/ (root)`**: sirve tal cual los ficheros de la raíz de `main`. Por eso el frontend compilado (`index.html`, `404.html`, `assets/`, `sw.js`, `manifest.webmanifest`, iconos, `.nojekyll`) se versiona en la raíz junto al código fuente.

1. Indica la URL de la API en `client/.env.production` (no es un secreto: acaba dentro del JavaScript público):
   ```
   VITE_API_URL=https://<tu-api>
   ```
2. Compila y publica en la raíz:
   ```bash
   npm run deploy
   ```
   Compila `client/` con base `/the-real-dinner/` y copia `client/dist/` a la raíz. Solo sustituye lo que publicó la vez anterior (lo apunta en `.pages-manifest.json`), nunca el código fuente.
3. Sube los cambios:
   ```bash
   git add -A && git commit -m "deploy: frontend" && git push
   ```
   GitHub Pages publica el commit en 1–2 minutos.

No edites los ficheros compilados de la raíz a mano: se regeneran en cada `npm run deploy`.

Detalles de GitHub Pages:

- **Base path**: `vite.config.ts` usa `VITE_BASE` (por defecto `/the-real-dinner/`) para assets, manifest (`start_url`/`scope`), service worker y React Router (`basename`).
- **Rutas profundas**: Pages no tiene reescrituras, así que el build copia `index.html` a `404.html`; abrir `/the-real-dinner/ranking` carga la SPA y el router resuelve la ruta. Con el service worker instalado, la navegación usa su propio fallback.
- `.nojekyll` evita que Pages ignore ficheros.

### Alternativa: todo en un servidor

Express sirve también la PWA si existe el build: compila el cliente con `VITE_BASE=/ npm run build -w client`, arranca el servidor y abre su URL (no hace falta `VITE_API_URL` ni CORS).

## PWA

- Instalable en iOS («Compartir → Añadir a pantalla de inicio») y Android, en modo `standalone`, con iconos normales y *maskable*, pantalla de carga y soporte de *safe areas*.
- El service worker precachea los recursos estáticos (incluidas las fuentes). Las lecturas de la API usan *network-first* con respaldo en caché: sin conexión se ven los últimos datos y aparece el aviso «Sin conexión · solo lectura».
- **Las escrituras nunca se encolan ni se simulan**: sin conexión fallan al momento con un mensaje claro y el formulario sigue abierto.
- Actualizaciones: cuando hay una versión nueva aparece «¡Hay una versión nueva!» con botón *Actualizar*; no se recarga sola en mitad de un juego. La app busca versiones nuevas cada hora mientras está abierta.

## API REST

Base: `/api`. Todas las entradas se validan con Zod (mensajes en español).

| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/health` | Estado del servidor y la BD |
| GET / POST | `/restaurants` | Listar (con estadísticas) / crear |
| GET / PATCH / DELETE | `/restaurants/:id` | Detalle / editar parcialmente / borrar |
| GET | `/restaurants/:id/reviews` | Valoraciones del restaurante |
| PUT | `/restaurants/:id/reviews` | Crear o editar la valoración de ese nombre |
| DELETE | `/reviews/:id` | Borrar valoración |
| GET / POST | `/visits` | Historial (`?restaurant=&limit=`) / registrar cena |
| PATCH / DELETE | `/visits/:id` | Corregir / borrar cena |
| GET / POST | `/friends` | Nombres usados / registrar nombre |
| DELETE | `/friends/:id` | Borrar nombre |
| GET | `/stats` | Ranking y estadísticas |

## Seguridad

> ⚠️ **La API no tiene autenticación.** Cualquiera que conozca su URL puede leer, crear, modificar o borrar restaurantes, valoraciones y cenas. Es una decisión consciente para un grupo de amigos: no guardes información sensible (solo nombres de pila o motes, restaurantes y opiniones).

Medidas incluidas:

- Validación estricta con Zod (tipos, longitudes, enums, URLs solo `https://`, imágenes como URL https o JPEG/PNG/WebP en base64 con tamaño máximo) y saneado de caracteres de control.
- Protección frente a inyección NoSQL: se eliminan claves `$…`/con puntos del cuerpo y Mongoose usa `sanitizeFilter`.
- CORS limitado a los orígenes de `CORS_ORIGINS` (en desarrollo también localhost/red local).
- Rate limiting por IP (lecturas y escrituras por separado, configurable).
- Helmet (cabeceras de seguridad y CSP), límite de tamaño del cuerpo y errores sin trazas en producción.
- Las fotos subidas se comprimen en el móvil (máx. 900 px) antes de enviarse.
