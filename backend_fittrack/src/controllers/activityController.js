const mongoose = require('mongoose');
const Activity = require('../models/Activity');
const TrackPoint = require('../models/TrackPoint');
const User = require('../models/User');
const {
  calculateTotalDistanceKm,
  calculateDurationSeconds,
  calculateAvgPace,
} = require('../utils/activityCalculations');
const { recalcStats } = require('../services/statsService');

/**
 * Busca el usuario de MongoDB correspondiente al usuario de Supabase
 * ya validado por el middleware de auth (req.supabaseUser).
 */
async function findMongoUser(req) {
  return User.findOne({ supabaseUid: req.supabaseUser.id });
}

/**
 * POST /api/activities
 * Recibe la actividad + el batch completo de track_points (al finalizar
 * el recorrido en la app) y los guarda en una sola llamada.
 *
 * Body esperado:
 * {
 *   "type": "running" | "walking",
 *   "distance": 5.2,              // km (opcional: si no viene, se calcula con Haversine)
 *   "duration": 1800,             // segundos (opcional: si no viene, se calcula con los timestamps)
 *   "weather": { ... },           // opcional, se usa a partir del Sprint 3
 *   "trackPoints": [
 *     { "lat": -0.0326, "lng": -78.155, "timestamp": "2026-07-02T10:00:00Z" },
 *     ...
 *   ]
 * }
 */
async function createActivity(req, res, next) {
  try {
    const user = await findMongoUser(req);
    if (!user) {
      return res.status(404).json({
        error: 'Perfil no encontrado. Llama primero a POST /api/users/sync.',
      });
    }

    const { type, distance, duration, weather, trackPoints } = req.body || {};

    if (!type || !['running', 'walking'].includes(type)) {
      return res.status(400).json({
        error: "El campo 'type' es obligatorio y debe ser 'running' o 'walking'.",
      });
    }

    if (trackPoints !== undefined && !Array.isArray(trackPoints)) {
      return res.status(400).json({ error: "'trackPoints' debe ser un arreglo." });
    }

    const finalDistance =
      typeof distance === 'number' ? distance : calculateTotalDistanceKm(trackPoints || []);

    const finalDuration =
      typeof duration === 'number' ? duration : calculateDurationSeconds(trackPoints || []);

    const avgPace = calculateAvgPace(finalDuration, finalDistance);

    const activity = await Activity.create({
      userId: user._id,
      type,
      distance: finalDistance,
      duration: finalDuration,
      avgPace,
      weather,
    });

    let savedPoints = 0;
    if (Array.isArray(trackPoints) && trackPoints.length > 0) {
      const docs = trackPoints.map((p) => ({
        activityId: activity._id,
        lat: p.lat,
        lng: p.lng,
        timestamp: p.timestamp,
      }));
      const inserted = await TrackPoint.insertMany(docs);
      savedPoints = inserted.length;
    }

    // Recalcula totalDistance / totalActivities / bestPace tras guardar (HU de estadísticas)
    const stats = await recalcStats(user._id);

    res.status(201).json({ activity, trackPointsSaved: savedPoints, stats });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/activities
 * Lista el historial de actividades del usuario autenticado
 * (sin los track_points, para mantener la respuesta liviana).
 */
async function listActivities(req, res, next) {
  try {
    const user = await findMongoUser(req);
    if (!user) {
      return res.status(404).json({
        error: 'Perfil no encontrado. Llama primero a POST /api/users/sync.',
      });
    }

    const activities = await Activity.find({ userId: user._id }).sort({ createdAt: -1 });

    res.status(200).json({ activities });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/activities/:id
 * Detalle de una actividad puntual, incluyendo todos sus track_points
 * (para dibujar la ruta en el mapa).
 */
async function getActivityDetail(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'id de actividad inválido.' });
    }

    const user = await findMongoUser(req);
    if (!user) {
      return res.status(404).json({
        error: 'Perfil no encontrado. Llama primero a POST /api/users/sync.',
      });
    }

    const activity = await Activity.findOne({ _id: id, userId: user._id });
    if (!activity) {
      return res.status(404).json({ error: 'Actividad no encontrada.' });
    }

    const trackPoints = await TrackPoint.find({ activityId: activity._id }).sort({ timestamp: 1 });

    res.status(200).json({ activity, trackPoints });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/activities/:id
 * Elimina una actividad y todos sus track_points asociados.
 */
async function deleteActivity(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'id de actividad inválido.' });
    }

    const user = await findMongoUser(req);
    if (!user) {
      return res.status(404).json({
        error: 'Perfil no encontrado. Llama primero a POST /api/users/sync.',
      });
    }

    const activity = await Activity.findOneAndDelete({ _id: id, userId: user._id });
    if (!activity) {
      return res.status(404).json({ error: 'Actividad no encontrada.' });
    }

    await TrackPoint.deleteMany({ activityId: activity._id });

    // Recalcula estadísticas tras eliminar la actividad
    await recalcStats(user._id);

    res.status(200).json({ message: 'Actividad eliminada.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createActivity,
  listActivities,
  getActivityDetail,
  deleteActivity,
};
