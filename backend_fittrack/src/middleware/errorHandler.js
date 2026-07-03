/**
 * Middleware centralizado de manejo de errores.
 * Traduce errores comunes de Mongoose a respuestas HTTP claras
 * (validación de esquema, ids con formato inválido, índices únicos).
 */
function errorHandler(err, req, res, next) {
  console.error('[error]', err);

  // Validación de esquema Mongoose (required, enum, min, etc.)
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: 'Datos inválidos.', details });
  }

  // ObjectId con formato inválido en algún filtro/parámetro
  if (err.name === 'CastError') {
    return res.status(400).json({ error: `Valor inválido para '${err.path}'.` });
  }

  // Índice único duplicado (por ejemplo, supabaseUid repetido)
  if (err.code === 11000) {
    return res.status(409).json({ error: 'El recurso ya existe (valor duplicado).' });
  }

  // Errores de Multer (archivo demasiado grande, campo inesperado, etc.)
  // y el error de tipo de archivo que tira imageFileFilter en upload.js.
  if (err.name === 'MulterError' || /debe ser una imagen/.test(err.message || '')) {
    return res.status(400).json({ error: err.message });
  }

  const status = err.status || 500;
  const message = err.message || 'Error interno del servidor';

  res.status(status).json({ error: message });
}

module.exports = errorHandler;
