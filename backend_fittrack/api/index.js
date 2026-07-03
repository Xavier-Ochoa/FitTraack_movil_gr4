require('dotenv').config();

const app = require('../src/app');
const connectDB = require('../src/config/db');

/**
 * Entrypoint de Vercel. A diferencia de `server.js` (usado en Render y en
 * local, donde el proceso vive siempre levantado y llama `app.listen`),
 * acá NO hay servidor persistente: Vercel invoca esta función una vez por
 * request. Por eso:
 *
 *  - No se llama `app.listen()` — Vercel maneja el socket HTTP, esta
 *    función solo necesita comportarse como `(req, res) => void`, y una
 *    app de Express ya es justamente eso (`app(req, res)` funciona sola).
 *  - `connectDB()` se llama en **cada** invocación, pero está cacheada
 *    (ver src/config/db.js) — en una instancia "tibia" (warm) reusa la
 *    conexión existente en vez de abrir una nueva contra Atlas.
 *
 * `vercel.json` reescribe todas las rutas hacia este archivo, así que
 * Express sigue viendo las mismas rutas que en Render
 * (`/health`, `/api/users/...`, etc.) — no hace falta tocar `src/app.js`.
 */
module.exports = async (req, res) => {
  try {
    await connectDB();
  } catch (err) {
    console.error('[api] No se pudo conectar a MongoDB:', err.message);
    res.status(500).json({ error: 'Error de conexión con la base de datos.' });
    return;
  }

  return app(req, res);
};
