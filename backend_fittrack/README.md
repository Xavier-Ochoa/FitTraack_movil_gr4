# FitTrack Pro — Backend

API REST del proyecto **FitTrack Pro** (registro deportivo con GPS).
Stack: Node.js + Express + MongoDB Atlas, autenticación vía Supabase Auth.

Este repositorio incluye **Sprint 1 (Autenticación)**, **Sprint 2 (Actividades y tracking)**,
**Sprint 3 (Clima, perfil y estadísticas)** y **Sprint 4 (Deploy y documentación de API)**.
El Sprint 0 (creación de cuentas, cluster de Mongo, repos, tablero Kanban) queda a tu cargo.

## Objetivo del Sprint 1

El backend puede validar usuarios de Supabase y sincronizarlos en MongoDB,
sin depender aún de ninguna UI.

Incluye:
- Middleware que valida el JWT de Supabase en cada request protegida.
- Modelo Mongoose `User` (`supabaseUid`, `name`, `email`, `photoUrl`, `createdAt`).
- `POST /api/users/sync` — crea o actualiza el usuario en MongoDB Atlas.
- `GET /api/users/me` — devuelve el perfil del usuario autenticado.
- `GET /health` — chequeo de que el server está vivo.

## Objetivo del Sprint 2

La API puede recibir y guardar actividades completas con su ruta GPS.

Incluye:
- Modelos Mongoose `Activity` y `TrackPoint` (según el modelo de datos de la sección 4 de la especificación).
- `POST /api/activities` — recibe la actividad + el batch de `trackPoints` en una sola llamada y los guarda.
- `GET /api/activities` — lista el historial del usuario autenticado.
- `GET /api/activities/:id` — detalle de una actividad con todos sus `trackPoints`.
- `DELETE /api/activities/:id` — elimina una actividad y sus `trackPoints`.
- Cálculo automático de `duration` y `avgPace` al guardar la actividad (`src/utils/activityCalculations.js`).
  - Si el body no trae `distance`/`duration`, el backend los calcula a partir de los `trackPoints`
    (distancia con la fórmula de Haversine, duración con el primer y último `timestamp`).
  - Si el body sí los trae (por ejemplo, calculados en Flutter con `geolocator`), se respetan esos valores.

## Objetivo del Sprint 3

Completar los endpoints que faltan antes de tocar el frontend: clima, perfil y estadísticas.

Incluye:
- `GET /api/weather?lat=&lng=` — proxy hacia OpenWeatherMap, oculta la API key (HU-04).
- `PATCH /api/users/me` — actualiza `name` y/o `photoUrl` (recibe la URL ya subida a Cloudinary).
- Modelo Mongoose `Stats` y `GET /api/stats/me` (`totalDistance`, `totalActivities`, `bestPace`),
  recalculado automáticamente cada vez que se crea o elimina una actividad
  (`src/services/statsService.js`).
- Manejo de errores centralizado mejorado: traduce errores de validación de Mongoose,
  ids con formato inválido y duplicados a respuestas HTTP claras (`src/middleware/errorHandler.js`).
- Validación manual de inputs en los controllers (sin agregar dependencias nuevas).

## Objetivo del Sprint 4

Cerrar el backend como un bloque terminado y desplegado, antes de empezar Flutter.

Incluye:
- `render.yaml` — blueprint para desplegar en Render (o hacerlo a mano desde el dashboard, ver sección 9).
- CORS configurable por variable de entorno `ALLOWED_ORIGINS` (`src/config/cors.js`).
  Sin configurar, permite cualquier origen (desarrollo); en producción conviene restringirlo.
- Colección de Postman exportada (`postman/FitTrack-Pro.postman_collection.json`) con los
  10 endpoints (health + los 9 de la sección 5), lista para importar y usar como referencia
  al programar Flutter.
- Environment de Postman (`postman/FitTrack-Pro.postman_environment.json`) con `baseUrl`,
  `access_token` y `activityId` como variables.

## 1. Instalación

```bash
npm install
cp .env.example .env
```

Abre `.env` y completa manualmente (dejado en blanco a propósito):

```
MONGODB_URI=
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

- `MONGODB_URI`: la connection string de tu cluster de MongoDB Atlas (Sprint 0).
- `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`: Panel de Supabase →
  **Project Settings → API**. La `service_role key` es secreta: solo va en el backend,
  nunca en la app Flutter.
- `SUPABASE_ANON_KEY`: la vas a necesitar más adelante en Flutter (Sprint 5), no la usa
  este backend, pero queda documentada aquí para no perderla.

## 2. Levantar el servidor

```bash
npm run dev     # con nodemon, recarga automática
# o
npm start
```

Deberías ver:

```
[db] Conectado a MongoDB Atlas
[server] FitTrack Pro backend escuchando en http://localhost:4000
```

Probar el health check:

```bash
curl http://localhost:4000/health
# {"status":"OK"}
```

## 3. Crear un usuario de prueba en Supabase

1. Ve al **Dashboard de Supabase → Authentication → Users → Add user**.
2. Crea un usuario con email y contraseña.
3. Para obtener su JWT, la forma más simple es usar el endpoint de Supabase
   directamente desde Postman/Thunder Client:

   ```
   POST https://<TU-PROYECTO>.supabase.co/auth/v1/token?grant_type=password
   Headers:
     apikey: <SUPABASE_ANON_KEY>
     Content-Type: application/json
   Body:
     {
       "email": "prueba@fittrack.com",
       "password": "tu-contraseña"
     }
   ```

   La respuesta trae un campo `access_token`: ese es el JWT que se usa como
   `Authorization: Bearer <access_token>` en los endpoints de este backend.

## 4. Probar los endpoints con Postman/Thunder Client

**Sincronizar el usuario (crea o actualiza en MongoDB Atlas):**

```
POST http://localhost:4000/api/users/sync
Headers:
  Authorization: Bearer <access_token>
Body (opcional):
  { "name": "Usuario de Prueba" }
```

Respuesta esperada (200):

```json
{ "user": { "supabaseUid": "...", "email": "...", "name": "Usuario de Prueba", "photoUrl": "", "createdAt": "..." } }
```

**Obtener el perfil del usuario autenticado:**

```
GET http://localhost:4000/api/users/me
Headers:
  Authorization: Bearer <access_token>
```

## 5. Probar los endpoints de actividades (Sprint 2)

Todos requieren `Authorization: Bearer <access_token>` y que ya hayas
llamado antes a `POST /api/users/sync` con ese mismo usuario.

**Crear una actividad con puntos GPS de prueba (coordenadas hardcodeadas):**

```
POST http://localhost:4000/api/activities
Headers:
  Authorization: Bearer <access_token>
Body:
{
  "type": "running",
  "trackPoints": [
    { "lat": -0.0326, "lng": -78.1550, "timestamp": "2026-07-02T10:00:00Z" },
    { "lat": -0.0350, "lng": -78.1560, "timestamp": "2026-07-02T10:05:00Z" },
    { "lat": -0.0400, "lng": -78.1600, "timestamp": "2026-07-02T10:15:00Z" }
  ]
}
```

Respuesta esperada (201): la actividad guardada con `distance`, `duration`
y `avgPace` ya calculados, más `trackPointsSaved`.

> Si prefieres, también puedes mandar `distance` y `duration` ya calculados
> en el body (por ejemplo, cuando Flutter los calcule con `geolocator`) y el
> backend los va a respetar en vez de recalcularlos.

**Listar historial:**

```
GET http://localhost:4000/api/activities
Headers:
  Authorization: Bearer <access_token>
```

**Detalle de una actividad (con su ruta GPS completa):**

```
GET http://localhost:4000/api/activities/<id>
Headers:
  Authorization: Bearer <access_token>
```

**Eliminar una actividad:**

```
DELETE http://localhost:4000/api/activities/<id>
Headers:
  Authorization: Bearer <access_token>
```

## 6. Probar los endpoints del Sprint 3

Todos requieren `Authorization: Bearer <access_token>`.

**Clima (proxy a OpenWeatherMap, oculta la API key):**

```
GET http://localhost:4000/api/weather?lat=-0.0326&lng=-78.1550
Headers:
  Authorization: Bearer <access_token>
```

> Necesitas `OPENWEATHER_API_KEY` completada en `.env`. Podés usar el `weather` que
> devuelve este endpoint como el objeto `weather` al crear una actividad (`POST /api/activities`).

**Actualizar perfil (nombre y/o foto ya subida a Cloudinary):**

```
PATCH http://localhost:4000/api/users/me
Headers:
  Authorization: Bearer <access_token>
Body:
  { "name": "Nuevo nombre", "photoUrl": "https://res.cloudinary.com/.../foto.jpg" }
```

**Estadísticas agregadas:**

```
GET http://localhost:4000/api/stats/me
Headers:
  Authorization: Bearer <access_token>
```

Devuelve `{ "stats": { "totalDistance": ..., "totalActivities": ..., "bestPace": ... } }`,
recalculado automáticamente cada vez que creas o eliminas una actividad.

## 7. Entregable de este sprint (Sprint 3)

Los 9 endpoints de la sección 5 de la especificación responden correctamente desde
Postman, incluyendo clima (`/api/weather`) y estadísticas (`/api/stats/me`).

(Los entregables de los Sprints 1 y 2 —sync de usuario y guardado de actividades—
siguen disponibles igual, ver secciones 4 y 5.)

## Entregable del Sprint 4 — Checkpoint 50%

Backend 100% funcional y desplegado en Render (sección 9), con los mismos endpoints
de Postman respondiendo contra la URL pública, más la colección exportada
(sección 10) para usar como referencia al programar Flutter.

## 9. Deploy en Render (Sprint 4)

**Opción A — Blueprint (`render.yaml`), recomendada:**

1. Sube este repositorio a GitHub (con `render.yaml` incluido en la raíz).
2. En Render: **New + → Blueprint** → conecta el repositorio.
3. Render lee `render.yaml` y crea el servicio automáticamente. Te va a pedir
   completar las variables marcadas como `sync: false` (`MONGODB_URI`,
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`,
   `OPENWEATHER_API_KEY`, `ALLOWED_ORIGINS`).

**Opción B — Manual desde el dashboard:**

1. **New + → Web Service** → conecta tu repositorio de GitHub.
2. Configuración:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
3. En **Environment**, agrega las mismas variables que tienes en tu `.env` local
   (ver sección 1). `PORT` no hace falta definirlo: Render lo inyecta solo y
   `server.js` ya lo respeta (`process.env.PORT`).
4. Deploy. Cuando termine, Render te da una URL pública tipo
   `https://fittrack-pro-backend.onrender.com`.

**Verificar el deploy:**

```bash
curl https://<tu-servicio>.onrender.com/health
# {"status":"OK"}
```

Repite las pruebas de las secciones 4 a 6 (Postman) contra esa URL pública en vez de
`http://localhost:4000` — deberían funcionar igual, ya que el backend no depende de
localhost para nada.

**CORS:** si vas a llamar al backend desde un cliente web (por ejemplo, un panel de
pruebas o Flutter Web), define `ALLOWED_ORIGINS` en Render con los dominios exactos
separados por coma. La app Flutter nativa (Android/iOS) no la necesita: las apps
móviles no envían header `Origin`, así que nunca las bloquea CORS.

## 9b. Deploy en Vercel (alternativa a Render, Sprint 7)

El backend es Express clásico (`app.listen`), pensado originalmente para
Render. Para correrlo en Vercel (funciones serverless) se agregaron tres
archivos — **no hace falta tocar nada de `src/`** más allá de eso:

- `api/index.js` — entrypoint serverless: envuelve la app de Express y llama
  `connectDB()` en cada invocación (cacheada, ver `src/config/db.js` — así
  no se abre una conexión nueva contra Atlas en cada request).
- `vercel.json` — reescribe todas las rutas hacia `api/index.js`, así
  Express seguí viendo las mismas rutas de siempre (`/health`,
  `/api/users/...`, etc.).
- `.vercelignore` — evita subir `.env`, `postman/`, `render.yaml`.

**Pasos:**

1. `npm install -g vercel` (o usá la integración de GitHub del dashboard de Vercel).
2. Desde la raíz del proyecto: `vercel` (preview) o `vercel --prod` (producción).
   Si preferís GitHub: **Add New → Project** en el dashboard de Vercel y
   conectá el repo — Vercel detecta `api/index.js` solo, no hace falta
   configurar Build Command ni Output Directory.
3. En **Project Settings → Environment Variables**, cargá las mismas
   variables que en `.env` local (sección 1): `MONGODB_URI`, `SUPABASE_URL`,
   `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDINARY_CLOUD_NAME`,
   `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `OPENWEATHER_API_KEY`,
   `ALLOWED_ORIGINS`. `PORT` no aplica en Vercel (no hay `.listen()`).
4. Verificar: `curl https://tu-proyecto.vercel.app/health` → `{"status":"OK"}`.

**Diferencias a tener en cuenta frente a Render:**

- **Límite de tamaño de request (~4.5MB).** Las funciones serverless de
  Vercel (Hobby y Pro) cortan con `413` cualquier body más grande, *antes*
  de que llegue a Express — no es algo que Multer pueda evitar. Por eso el
  límite de `middleware/upload.js` (foto de perfil) se bajó a 4MB para
  quedar cómodo debajo de ese techo. Si necesitás archivos más grandes,
  Render no tiene ese límite.
- **Cold starts.** La primera request después de un rato de inactividad
  tarda más (arranca la función + conecta Mongo). En Render, con el plan
  free, pasa algo parecido pero por un motivo distinto (el servicio se
  duerme tras 15 min sin tráfico) — en ambos casos, si esto te importa
  para la demo, hacé un request de "calentamiento" un minuto antes.
- **`healthCheckPath` de `render.yaml` no aplica acá** — es específico de
  Render. En Vercel simplemente pegale a `/health` manualmente o con un
  monitor externo (UptimeRobot, etc.) si lo necesitás.
- Elegí **uno de los dos** para producción (no hace falta tener ambos
  corriendo); `server.js` (Render/local) y `api/index.js` (Vercel) son dos
  puertas de entrada distintas a la misma app de Express, así que las dos
  siguen funcionando sin pisarse.



En `postman/` vas a encontrar:

- `FitTrack-Pro.postman_collection.json` — los 10 endpoints (health + los 9 de la sección 5),
  agrupados en carpetas (Health, Users, Activities, Stats, Weather).
- `FitTrack-Pro.postman_environment.json` — variables `baseUrl`, `access_token`, `activityId`.

Para usarla:

1. Postman → **Import** → arrastra ambos archivos.
2. Arriba a la derecha, selecciona el environment **"FitTrack Pro - Local/Render"**.
3. Completa `access_token` con el JWT de tu usuario de prueba de Supabase (sección 3).
4. Cambia `baseUrl` a `http://localhost:4000` (local) o a tu URL pública de
   Render/Vercel (producción).
5. Tras crear una actividad, copia su `_id` de la respuesta al variable `activityId`
   para probar los endpoints de detalle/eliminar.

Esta colección es justo la referencia que vas a usar al programar las pantallas de
Flutter en los Sprints 5 a 7: mismos endpoints, mismos bodies, misma auth.

## Estructura de carpetas

```
fittrack-backend/
├── server.js                  # punto de entrada
├── render.yaml                 # blueprint de deploy en Render
├── .env.example
├── postman/
│   ├── FitTrack-Pro.postman_collection.json
│   └── FitTrack-Pro.postman_environment.json
└── src/
    ├── app.js                 # configuración de Express
    ├── config/
    │   ├── db.js               # conexión a MongoDB Atlas
    │   ├── supabase.js         # cliente admin de Supabase
    │   └── cors.js             # CORS configurable por ALLOWED_ORIGINS
    ├── models/
    │   ├── User.js
    │   ├── Activity.js
    │   ├── TrackPoint.js
    │   └── Stats.js
    ├── middleware/
    │   ├── auth.js             # valida el JWT de Supabase
    │   └── errorHandler.js     # traduce errores de Mongoose a respuestas HTTP
    ├── controllers/
    │   ├── userController.js
    │   ├── activityController.js
    │   ├── statsController.js
    │   └── weatherController.js
    ├── services/
    │   └── statsService.js     # recalcula stats tras crear/eliminar actividades
    ├── utils/
    │   └── activityCalculations.js   # Haversine, duración, avgPace
    └── routes/
        ├── healthRoutes.js
        ├── userRoutes.js
        ├── activityRoutes.js
        ├── statsRoutes.js
        └── weatherRoutes.js
```

## Próximos sprints (no incluidos en esta entrega)

El backend queda cerrado acá. A partir del Sprint 5 empieza el frontend Flutter
(login, tracking GPS, historial, estadísticas, perfil), consumiendo esta misma API
ya desplegada y documentada en la colección de Postman.

## Anexo — Sprint 7: `POST /api/users/me/photo`

Agregado sobre esta base para la pantalla Perfil del Sprint 7. Decisión de
arquitectura: **Flutter → Backend → Cloudinary** (no upload directo desde la
app). La app nunca conoce `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`; le
manda el archivo a este endpoint y es el backend el único que habla con
Cloudinary.

| Método | Ruta | Body | Auth |
|---|---|---|---|
| POST | `/api/users/me/photo` | `multipart/form-data`, campo `photo` (imagen, máx. 5MB) | JWT |

Sube la imagen a Cloudinary (`src/config/cloudinary.js` + `src/middleware/upload.js`,
memoria — no se escribe a disco) y en el mismo paso actualiza `photoUrl` del
usuario autenticado. Responde `{ user }` con el perfil ya actualizado, igual
que `PATCH /api/users/me`.

Variables nuevas en `.env` (ver `.env.example` y `render.yaml`):
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
