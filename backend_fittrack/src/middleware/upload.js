const multer = require('multer');

/**
 * Guarda el archivo en memoria (Buffer) en vez de en disco: el único
 * paso siguiente es reenviarlo a Cloudinary (ver userController.uploadPhoto),
 * así que no hace falta persistirlo en el filesystem de Render.
 */
const storage = multer.memoryStorage();

function imageFileFilter(req, file, cb) {
  if (!file.mimetype.startsWith('image/')) {
    return cb(new Error('El archivo debe ser una imagen (jpg, png, webp, etc).'));
  }
  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: {
    // 4MB, no 5: en Vercel el límite de tamaño de body por request de
    // una función serverless es ~4.5MB (Hobby y Pro) — un archivo más
    // grande nunca llega a este middleware, Vercel lo corta antes con
    // un 413. En Render no hay ese techo, pero se deja el mismo valor
    // para que el comportamiento sea igual sin importar dónde se
    // despliegue.
    fileSize: 4 * 1024 * 1024,
  },
});

module.exports = upload;
