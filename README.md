# FitTrack Pro — Backend

API REST para **FitTrack Pro**, una app de registro deportivo (running / walking) con
seguimiento GPS, clima, foto de perfil y estadísticas.

**Stack:** Node.js + Express + MongoDB Atlas (Mongoose) · Autenticación con Supabase Auth ·
Fotos en Cloudinary · Clima vía OpenWeatherMap · Deploy en Render o Vercel.

---

## Tabla de contenidos

- [Arquitectura general](#arquitectura-general)
- [Autenticación](#autenticación)
- [Modelos de la base de datos](#modelos-de-la-base-de-datos)
- [Endpoints](#endpoints)
  - [Health](#health)
  - [Usuarios](#usuarios-apiusers)
  - [Actividades](#actividades-apiactivities)
  - [Estadísticas](#estadísticas-apistats)
  - [Clima](#clima-apiweather)
- [Manejo de errores](#manejo-de-errores)
- [Variables de entorno](#variables-de-entorno)
- [Cómo correrlo localmente](#cómo-correrlo-localmente)
- [Deploy](#deploy)

---

## Arquitectura general

```
Flutter (app móvil)
   │  Authorization: Bearer <token de Supabase>
   ▼
Express (src/app.js)
   ├── /health              → estado del servidor
   ├── /api/users           → perfil del usuario
   ├── /api/activities      → actividades + puntos GPS
   ├── /api/stats           → estadísticas agregadas
   └── /api/weather         → proxy a OpenWeatherMap
   │
   ├── MongoDB Atlas (Mongoose)  → User, Activity, TrackPoint, Stats
   ├── Supabase Auth (admin)     → valida el JWT de cada request
   └── Cloudinary                → almacena la foto de perfil
```

El servidor puede desplegarse de dos formas, ambas usando el mismo código de `src/`:
- **Render** (`server.js`): proceso persistente, `app.listen(PORT)`.
- **Vercel** (`api/index.js`): función serverless, se invoca por request; la conexión a
  Mongo se cachea en `global` para reusarse entre invocaciones "tibias".

## Autenticación

Toda ruta protegida requiere el header:

```
Authorization: Bearer <access_token_de_supabase>
```

El middleware `src/middleware/auth.js` valida el token contra Supabase (`auth.getUser`)
usando la **service role key** (nunca expuesta al cliente). Si es válido, adjunta el
usuario de Supabase en `req.supabaseUser` (con `id` = `supabaseUid` y `email`), que los
controladores usan para ubicar/crear el documento correspondiente en la colección `users`
de MongoDB.

Si el token falta o es inválido, la API responde `401`.

> **Importante:** el usuario de Supabase y el usuario de MongoDB son entidades distintas.
> Hay que llamar primero a `POST /api/users/sync` para crear/actualizar el perfil en Mongo
> antes de usar el resto de endpoints protegidos (actividades, stats, foto, etc.), o esos
> endpoints responderán `404` con el mensaje "Perfil no encontrado".

## Modelos de la base de datos

Todos los modelos están definidos con Mongoose en `src/models/`.

### `User`
Representa el perfil de la app, vinculado 1 a 1 con un usuario de Supabase Auth.

| Campo | Tipo | Detalle |
|---|---|---|
| `supabaseUid` | String | uid del JWT de Supabase. Único, indexado. |
| `name` | String | Nombre a mostrar. Default `''`. |
| `email` | String | Requerido, viene de Supabase. |
| `photoUrl` | String | URL de la foto en Cloudinary. Default `''`. |
| `createdAt` | Date | Default `Date.now`. |

### `Activity`
Una sesión de running/walking ya finalizada.

| Campo | Tipo | Detalle |
|---|---|---|
| `userId` | ObjectId → `User` | Requerido, indexado. |
| `type` | String | `'running'` \| `'walking'`. Requerido. |
| `distance` | Number | Km recorridos. Requerido, mínimo 0. |
| `duration` | Number | Segundos. Requerido, mínimo 0. |
| `avgPace` | Number | Ritmo promedio en min/km. Calculado en el backend. Default 0. |
| `weather` | Object (schema libre, `strict:false`) | Snapshot del clima al iniciar la actividad. Opcional. |
| `createdAt` | Date | Default `Date.now`. |

### `TrackPoint`
Un punto GPS de la ruta de una actividad (relación 1 a muchos con `Activity`).

| Campo | Tipo | Detalle |
|---|---|---|
| `activityId` | ObjectId → `Activity` | Requerido, indexado. |
| `lat` | Number | Latitud. Requerido. |
| `lng` | Number | Longitud. Requerido. |
| `timestamp` | Date | Momento en que se capturó el punto. Requerido. |

### `Stats`
Estadísticas agregadas por usuario (1 a 1 con `User`), recalculadas automáticamente cada
vez que se crea o elimina una actividad (`src/services/statsService.js`, usando un
`aggregate` de Mongo sobre `Activity`).

| Campo | Tipo | Detalle |
|---|---|---|
| `userId` | ObjectId → `User` | Único, indexado. |
| `totalDistance` | Number | Suma de `distance` de todas sus actividades (km). |
| `totalActivities` | Number | Cantidad total de actividades. |
| `bestPace` | Number | El menor `avgPace` entre sus actividades (más rápido = mejor), min/km. |
| `updatedAt` | Date | Última vez que se recalculó. |

**Relaciones:** `User (1) — (N) Activity (1) — (N) TrackPoint`, y `User (1) — (1) Stats`.

---

## Endpoints

Base URL local: `http://localhost:4000`. Todas las rutas bajo `/api/*` requieren el header
`Authorization: Bearer <token>` salvo que se indique lo contrario.

### Health

#### `GET /health`
Chequeo de que el servidor está vivo (usado por Render como `healthCheckPath`). No requiere autenticación.

- **Recibe:** nada.
- **Responde `200`:**
```json
{ "status": "OK" }
```

---

### Usuarios (`/api/users`)

#### `POST /api/users/sync`
Crea o actualiza (upsert) el perfil del usuario en MongoDB a partir del usuario ya
validado por Supabase. Debe llamarse al menos una vez (por ejemplo, justo después del
login/registro) antes de usar cualquier otro endpoint.

- **Recibe (body JSON, opcional):**
```json
{ "name": "Juan Pérez", "photoUrl": "https://..." }
```
`supabaseUid` y `email` se toman del token, no del body.
- **Responde `200`:**
```json
{ "user": { "_id": "...", "supabaseUid": "...", "name": "Juan Pérez", "email": "juan@mail.com", "photoUrl": "", "createdAt": "..." } }
```

#### `GET /api/users/me`
Devuelve el perfil del usuario autenticado.

- **Recibe:** nada (solo el header de auth).
- **Responde `200`:** `{ "user": { ... } }`
- **Responde `404`** si el usuario todavía no hizo `sync`.

#### `PATCH /api/users/me`
Actualiza `name` y/o `photoUrl`. Pensado para cuando la URL de la foto ya fue subida a
Cloudinary desde otro lado; si se sube el archivo directamente, usar el endpoint de abajo.

- **Recibe (body JSON, al menos uno de los dos):**
```json
{ "name": "Nuevo nombre", "photoUrl": "https://res.cloudinary.com/..." }
```
- **Responde `200`:** `{ "user": { ... actualizado ... } }`
- **Responde `400`** si no se envía ni `name` ni `photoUrl`, o si el tipo no es texto.
- **Responde `404`** si el perfil no existe.

#### `POST /api/users/me/photo`
Sube una foto de perfil directamente al backend, que la reenvía a Cloudinary (recortada
512x512 centrada en el rostro) y guarda la URL resultante. El secreto de Cloudinary nunca
se expone al cliente móvil.

- **Recibe:** `multipart/form-data` con un campo `photo` (archivo de imagen, máx. 4MB).
- **Responde `200`:** `{ "user": { ... con photoUrl actualizado ... } }`
- **Responde `400`** si falta el archivo, si no es una imagen, o si excede el tamaño.
- **Responde `404`** si el perfil no existe.

---

### Actividades (`/api/activities`)

#### `POST /api/activities`
Guarda una actividad completa junto con todo su recorrido GPS (batch), en una sola
llamada al finalizar el tracking en la app.

- **Recibe (body JSON):**
```json
{
  "type": "running",
  "distance": 5.2,
  "duration": 1800,
  "weather": { "description": "cielo claro", "tempC": 18 },
  "trackPoints": [
    { "lat": -0.0326, "lng": -78.1550, "timestamp": "2026-07-02T10:00:00Z" },
    { "lat": -0.0327, "lng": -78.1552, "timestamp": "2026-07-02T10:00:10Z" }
  ]
}
```
  - `type`: obligatorio, `'running'` o `'walking'`.
  - `distance` y `duration`: opcionales. Si no vienen, el backend los calcula a partir de
    `trackPoints` (distancia con fórmula de Haversine, duración con el primer y último
    `timestamp`).
  - `weather` y `trackPoints`: opcionales.
- **Responde `201`:**
```json
{
  "activity": { "_id": "...", "type": "running", "distance": 5.2, "duration": 1800, "avgPace": 3.46, "weather": {...}, "createdAt": "..." },
  "trackPointsSaved": 2,
  "stats": { "totalDistance": 12.4, "totalActivities": 3, "bestPace": 3.1 }
}
```
- **Responde `400`** si `type` es inválido o `trackPoints` no es un arreglo.
- **Responde `404`** si el usuario no tiene perfil (falta `sync`).

#### `GET /api/activities`
Lista el historial de actividades del usuario autenticado, más recientes primero. No
incluye los `trackPoints` (respuesta liviana, pensada para una lista/historial).

- **Recibe:** nada.
- **Responde `200`:** `{ "activities": [ { ... }, { ... } ] }`

#### `GET /api/activities/:id`
Detalle de una actividad puntual, incluyendo todos sus `trackPoints` ordenados por
`timestamp` (para dibujar la ruta en el mapa).

- **Recibe:** `id` de la actividad en la URL.
- **Responde `200`:**
```json
{ "activity": { ... }, "trackPoints": [ { "lat": ..., "lng": ..., "timestamp": ... }, ... ] }
```
- **Responde `400`** si el `id` no es un ObjectId válido.
- **Responde `404`** si la actividad no existe o no pertenece al usuario.

#### `DELETE /api/activities/:id`
Elimina una actividad y todos sus `trackPoints` asociados, y recalcula las estadísticas.

- **Recibe:** `id` de la actividad en la URL.
- **Responde `200`:** `{ "message": "Actividad eliminada." }`
- **Responde `400`/`404`** igual que el endpoint anterior.

---

### Estadísticas (`/api/stats`)

#### `GET /api/stats/me`
Estadísticas agregadas del usuario autenticado. Si todavía no existe el documento de
`Stats` (usuario sin actividades), se calcula al vuelo.

- **Recibe:** nada.
- **Responde `200`:**
```json
{ "stats": { "totalDistance": 12.4, "totalActivities": 3, "bestPace": 3.1, "updatedAt": "..." } }
```
- **Responde `404`** si el usuario no tiene perfil (falta `sync`).

---

### Clima (`/api/weather`)

#### `GET /api/weather?lat={lat}&lng={lng}`
Proxy hacia OpenWeatherMap: la app nunca ve la API key, solo llama a este endpoint con la
ubicación actual.

- **Recibe (query params):** `lat` y `lng`, numéricos, obligatorios.
  Ejemplo: `GET /api/weather?lat=-0.0326&lng=-78.1550`
- **Responde `200`:**
```json
{
  "weather": {
    "description": "cielo claro",
    "icon": "01d",
    "tempC": 18.5,
    "feelsLikeC": 17.9,
    "humidity": 60,
    "windSpeedMs": 2.1,
    "city": "Quito",
    "capturedAt": "2026-07-03T12:00:00.000Z"
  }
}
```
Este objeto está pensado para guardarse tal cual en el campo `weather` de una `Activity`.
- **Responde `400`** si faltan o son inválidos `lat`/`lng`.
- **Responde `500`** si `OPENWEATHER_API_KEY` no está configurada en el servidor.

---

## Manejo de errores

Middleware centralizado en `src/middleware/errorHandler.js`, aplicado al final de la
cadena de Express. Traduce errores comunes a respuestas HTTP claras:

| Origen | Status | Respuesta |
|---|---|---|
| Validación de esquema Mongoose (`ValidationError`) | 400 | `{ "error": "Datos inválidos.", "details": [...] }` |
| ObjectId con formato inválido (`CastError`) | 400 | `{ "error": "Valor inválido para '<campo>'." }` |
| Índice único duplicado (código 11000, ej. `supabaseUid` repetido) | 409 | `{ "error": "El recurso ya existe (valor duplicado)." }` |
| Error de Multer / archivo que no es imagen | 400 | `{ "error": "<mensaje>" }` |
| Ruta no definida | 404 | `{ "error": "Ruta no encontrada" }` |
| Cualquier otro error | 500 (o `err.status`) | `{ "error": "<mensaje>" }` |

## Variables de entorno

| Variable | Uso |
|---|---|
| `PORT` | Puerto del servidor (default `4000`, solo aplica a Render/local). |
| `MONGODB_URI` | Cadena de conexión a MongoDB Atlas. |
| `SUPABASE_URL` | URL del proyecto de Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key, usada solo en el backend para validar tokens. |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Credenciales de Cloudinary para subir fotos de perfil. |
| `OPENWEATHER_API_KEY` | API key de OpenWeatherMap para el proxy de clima. |
| `ALLOWED_ORIGINS` | Lista separada por comas de orígenes permitidos por CORS. Si no se define, se permite cualquier origen (modo desarrollo). Requests sin `origin` (apps móviles nativas, Postman, curl) siempre se permiten. |

## Cómo correrlo localmente

```bash
npm install
cp .env.example .env   # completar con tus credenciales reales
npm run dev             # nodemon server.js, con recarga automática
# o
npm start                # node server.js
```

El servidor queda disponible en `http://localhost:4000`. Se incluye una colección de
Postman lista para usar en `postman/FitTrack-Pro.postman_collection.json` (junto con su
environment).

## Deploy

- **Render:** usa `server.js` como entrypoint (`npm start`). Incluye `render.yaml` como
  blueprint de infraestructura como código, con `healthCheckPath: /health` y todas las
  variables de entorno necesarias (a completar manualmente en el dashboard).
- **Vercel:** usa `api/index.js` como función serverless. `vercel.json` reescribe todas las
  rutas hacia ese archivo, por lo que Express expone las mismas rutas que en Render. La
  conexión a Mongo se cachea en `global` para reusarse entre invocaciones "tibias" del
  lambda.
