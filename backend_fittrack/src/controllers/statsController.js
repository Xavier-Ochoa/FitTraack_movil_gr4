const User = require('../models/User');
const Stats = require('../models/Stats');
const { recalcStats } = require('../services/statsService');

/**
 * GET /api/stats/me
 * Estadísticas agregadas del usuario autenticado (totalDistance,
 * totalActivities, bestPace). Si todavía no existe el documento de
 * stats (por ejemplo, usuario sin actividades), se calcula al vuelo.
 */
async function getMyStats(req, res, next) {
  try {
    const user = await User.findOne({ supabaseUid: req.supabaseUser.id });
    if (!user) {
      return res.status(404).json({
        error: 'Perfil no encontrado. Llama primero a POST /api/users/sync.',
      });
    }

    let stats = await Stats.findOne({ userId: user._id });

    if (!stats) {
      stats = await recalcStats(user._id);
    }

    res.status(200).json({ stats });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMyStats };
