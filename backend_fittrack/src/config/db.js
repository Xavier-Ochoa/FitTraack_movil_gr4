const mongoose = require('mongoose');

/**
 * Conecta con el cluster de MongoDB Atlas usando la URI definida
 * en la variable de entorno MONGODB_URI (ver .env.example).
 *
 * Cachea la conexión en `global` (patrón estándar para Mongoose en
 * funciones serverless — Vercel). En Render el proceso vive siempre
 * levantado y `connectDB()` se llama una sola vez, así que el cache no
 * cambia nada ahí; pero en Vercel cada invocación puede reusar una
 * instancia "tibia" (warm) del lambda entre requests, y sin este cache
 * cada request abriría una conexión nueva contra Atlas — con tráfico
 * moderado se agotan las conexiones del cluster ("too many connections")
 * mucho antes de lo esperado. `global` sobrevive entre invocaciones
 * dentro de la misma instancia tibia, así que sirve como cache real acá.
 */
let cached = global._mongooseConn;
if (!cached) {
  cached = global._mongooseConn = { conn: null, promise: null };
}

async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
      throw new Error(
        'Falta MONGODB_URI en las variables de entorno. Completa el archivo .env (local/Render) o las Environment Variables del proyecto en Vercel con la cadena de conexión de tu cluster de MongoDB Atlas.'
      );
    }

    cached.promise = mongoose
      .connect(uri, {
        // Pool chico a propósito: en serverless pueden convivir varias
        // instancias del lambda en simultáneo, cada una con su propio
        // pool — mejor varios pools chicos que uno grande por instancia.
        maxPoolSize: 10,
      })
      .then((m) => {
        console.log('[db] Conectado a MongoDB Atlas');
        return m;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

module.exports = connectDB;
