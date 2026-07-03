/**
 * Configuración de CORS.
 *
 * La app Flutter (Android/iOS nativo) no envía origin y no necesita CORS,
 * pero sí lo necesitas si pruebas el backend desde:
 *  - Postman/Thunder Client en local -> no manda origin, siempre se permite.
 *  - Un cliente web (Flutter Web, un panel de pruebas, etc).
 *
 * ALLOWED_ORIGINS en .env acepta una lista separada por comas, por ejemplo:
 *   ALLOWED_ORIGINS=http://localhost:5173,https://fittrack-pro.vercel.app
 *
 * Si ALLOWED_ORIGINS no está definida, se permite cualquier origen (útil
 * durante el desarrollo). Definila en Render para restringir en producción.
 */
function buildCorsOptions() {
  const raw = process.env.ALLOWED_ORIGINS;

  if (!raw || raw.trim() === '') {
    console.warn(
      '[cors] ALLOWED_ORIGINS no está definida: se permite cualquier origen. ' +
        'Definila en .env / Render para restringir en producción.'
    );
    return { origin: true };
  }

  const allowedOrigins = raw.split(',').map((o) => o.trim());

  return {
    origin(origin, callback) {
      // Requests sin "origin" (apps móviles nativas, Postman, curl) siempre se permiten.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origen no permitido por CORS: ${origin}`));
    },
  };
}

module.exports = buildCorsOptions;
