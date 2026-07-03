const Activity = require('../models/Activity');
const Stats = require('../models/Stats');

/**
 * Recalcula totalDistance, totalActivities y bestPace de un usuario
 * a partir de sus actividades guardadas, y hace upsert del documento
 * en la colección "stats".
 *
 * Se llama tras crear o eliminar una actividad (ver activityController).
 */
async function recalcStats(userId) {
  const [agg] = await Activity.aggregate([
    { $match: { userId } },
    {
      $group: {
        _id: '$userId',
        totalDistance: { $sum: '$distance' },
        totalActivities: { $sum: 1 },
        // bestPace = el menor ritmo (min/km) entre actividades con avgPace > 0
        bestPace: {
          $min: {
            $cond: [{ $gt: ['$avgPace', 0] }, '$avgPace', null],
          },
        },
      },
    },
  ]);

  const totalDistance = agg?.totalDistance || 0;
  const totalActivities = agg?.totalActivities || 0;
  const bestPace = agg?.bestPace || 0;

  const stats = await Stats.findOneAndUpdate(
    { userId },
    {
      $set: {
        totalDistance,
        totalActivities,
        bestPace,
        updatedAt: new Date(),
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  return stats;
}

module.exports = { recalcStats };
