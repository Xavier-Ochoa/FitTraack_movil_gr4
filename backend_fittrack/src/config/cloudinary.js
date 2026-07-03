const cloudinary = require('cloudinary').v2;

/**
 * Configuración de Cloudinary (Sprint 7 — pantalla Perfil).
 *
 * Decisión de arquitectura: Flutter -> Backend -> Cloudinary.
 * La app nunca ve CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET; solo manda
 * el archivo a POST /api/users/me/photo (multipart) y este backend es el
 * único que habla con Cloudinary. Así el secret nunca queda embebido en
 * el cliente (APK/IPA), donde sería extraíble.
 */
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

module.exports = cloudinary;
