/**
 * Utilidades de cálculo para actividades (HU: distancia, duración, ritmo).
 */

const EARTH_RADIUS_KM = 6371;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Distancia en km entre dos puntos GPS (fórmula de Haversine).
 */
function haversineDistanceKm(pointA, pointB) {
  const dLat = toRad(pointB.lat - pointA.lat);
  const dLng = toRad(pointB.lng - pointA.lng);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(pointA.lat)) * Math.cos(toRad(pointB.lat)) * Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_KM * c;
}

/**
 * Suma la distancia total (km) recorrida a lo largo de una lista ordenada
 * de puntos GPS. Se usa como fallback si el cliente (Flutter) no envía
 * la distancia ya calculada.
 */
function calculateTotalDistanceKm(trackPoints) {
  if (!Array.isArray(trackPoints) || trackPoints.length < 2) return 0;

  let total = 0;
  for (let i = 1; i < trackPoints.length; i++) {
    total += haversineDistanceKm(trackPoints[i - 1], trackPoints[i]);
  }
  return total;
}

/**
 * Duración en segundos entre el primer y el último punto GPS.
 * Se usa como fallback si el cliente no envía la duración ya calculada.
 */
function calculateDurationSeconds(trackPoints) {
  if (!Array.isArray(trackPoints) || trackPoints.length < 2) return 0;

  const first = new Date(trackPoints[0].timestamp).getTime();
  const last = new Date(trackPoints[trackPoints.length - 1].timestamp).getTime();

  return Math.max(0, Math.round((last - first) / 1000));
}

/**
 * Ritmo promedio en min/km. Devuelve 0 si la distancia es 0
 * (evita división por cero).
 */
function calculateAvgPace(durationSeconds, distanceKm) {
  if (!distanceKm || distanceKm <= 0) return 0;
  const durationMin = durationSeconds / 60;
  return durationMin / distanceKm;
}

module.exports = {
  haversineDistanceKm,
  calculateTotalDistanceKm,
  calculateDurationSeconds,
  calculateAvgPace,
};
