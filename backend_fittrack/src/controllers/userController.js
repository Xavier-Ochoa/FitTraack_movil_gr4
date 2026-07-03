const User = require('../models/User');
const cloudinary = require('../config/cloudinary');

/**
 * POST /api/users/sync
 * Crea o actualiza el perfil del usuario en MongoDB Atlas
 * a partir del usuario ya validado por Supabase (req.supabaseUser).
 *
 * Body opcional: { name, photoUrl } para setear datos adicionales
 * la primera vez (por ejemplo, justo después del registro).
 */
async function syncUser(req, res, next) {
  try {
    const { id: supabaseUid, email } = req.supabaseUser;
    const { name, photoUrl } = req.body || {};

    const update = {
      supabaseUid,
      email,
      ...(name !== undefined ? { name } : {}),
      ...(photoUrl !== undefined ? { photoUrl } : {}),
    };

    // upsert: crea el documento si no existe, o actualiza si ya existe
    const user = await User.findOneAndUpdate(
      { supabaseUid },
      { $set: update, $setOnInsert: { createdAt: new Date() } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/users/me
 * Devuelve el perfil del usuario autenticado.
 */
async function getMe(req, res, next) {
  try {
    const { id: supabaseUid } = req.supabaseUser;

    const user = await User.findOne({ supabaseUid });

    if (!user) {
      return res.status(404).json({
        error: 'Perfil no encontrado. Llama primero a POST /api/users/sync.',
      });
    }

    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/users/me
 * Actualiza nombre y/o foto de perfil del usuario autenticado.
 * La foto ya debe estar subida a Cloudinary desde el cliente (Flutter);
 * este endpoint solo recibe la URL resultante y la guarda.
 *
 * Body: { name?: string, photoUrl?: string }
 */
async function updateMe(req, res, next) {
  try {
    const { id: supabaseUid } = req.supabaseUser;
    const { name, photoUrl } = req.body || {};

    if (name === undefined && photoUrl === undefined) {
      return res.status(400).json({
        error: "Nada para actualizar. Envía al menos 'name' o 'photoUrl'.",
      });
    }

    if (name !== undefined && typeof name !== 'string') {
      return res.status(400).json({ error: "'name' debe ser texto." });
    }

    if (photoUrl !== undefined && typeof photoUrl !== 'string') {
      return res.status(400).json({ error: "'photoUrl' debe ser texto (URL de Cloudinary)." });
    }

    const update = {
      ...(name !== undefined ? { name } : {}),
      ...(photoUrl !== undefined ? { photoUrl } : {}),
    };

    const user = await User.findOneAndUpdate(
      { supabaseUid },
      { $set: update },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({
        error: 'Perfil no encontrado. Llama primero a POST /api/users/sync.',
      });
    }

    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

/**
 * Sube un Buffer a Cloudinary vía upload_stream (evita escribir el
 * archivo a disco). Se resuelve con el resultado de la API de
 * Cloudinary, del cual solo nos interesa `secure_url`.
 */
function uploadBufferToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'fittrack-pro/profile-photos',
        resource_type: 'image',
        // Recorte cuadrado centrado en la cara, útil para el avatar
        // circular que ya usa la app (ver HomeScreen).
        transformation: [{ width: 512, height: 512, crop: 'fill', gravity: 'face' }],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

/**
 * POST /api/users/me/photo
 * Sprint 7 — pantalla Perfil. Recibe la foto como multipart/form-data
 * (campo 'photo', ver middleware/upload.js), la sube a Cloudinary desde
 * el backend (nunca desde el cliente, para no exponer el API secret) y
 * guarda la `photoUrl` resultante en el mismo paso.
 */
async function uploadPhoto(req, res, next) {
  try {
    const { id: supabaseUid } = req.supabaseUser;

    if (!req.file) {
      return res.status(400).json({
        error: "Falta el archivo. Enviá un campo 'photo' (multipart/form-data).",
      });
    }

    const result = await uploadBufferToCloudinary(req.file.buffer);

    const user = await User.findOneAndUpdate(
      { supabaseUid },
      { $set: { photoUrl: result.secure_url } },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({
        error: 'Perfil no encontrado. Llama primero a POST /api/users/sync.',
      });
    }

    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

module.exports = { syncUser, getMe, updateMe, uploadPhoto };
