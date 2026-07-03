/**
 * GET /api/weather
 * Proxy hacia OpenWeatherMap: el cliente (Flutter) nunca ve la API key,
 * solo llama a este endpoint con la ubicación actual (HU-04).
 *
 * Query params requeridos: lat, lng
 * Ejemplo: GET /api/weather?lat=-0.0326&lng=-78.1550
 */
async function getWeather(req, res, next) {
  try {
    const { lat, lng } = req.query;

    const latNum = Number(lat);
    const lngNum = Number(lng);

    if (lat === undefined || lng === undefined || Number.isNaN(latNum) || Number.isNaN(lngNum)) {
      return res.status(400).json({
        error: "Los query params 'lat' y 'lng' son obligatorios y deben ser numéricos.",
      });
    }

    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'OPENWEATHER_API_KEY no está configurada en el servidor. Complétala en .env.',
      });
    }

    const url = new URL('https://api.openweathermap.org/data/2.5/weather');
    url.searchParams.set('lat', latNum);
    url.searchParams.set('lon', lngNum);
    url.searchParams.set('appid', apiKey);
    url.searchParams.set('units', 'metric');
    url.searchParams.set('lang', 'es');

    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.message || 'Error al consultar OpenWeatherMap.',
      });
    }

    // Snapshot simplificado, listo para guardarse en Activity.weather (sección 4)
    const weather = {
      description: data.weather?.[0]?.description || '',
      icon: data.weather?.[0]?.icon || '',
      tempC: data.main?.temp,
      feelsLikeC: data.main?.feels_like,
      humidity: data.main?.humidity,
      windSpeedMs: data.wind?.speed,
      city: data.name,
      capturedAt: new Date(),
    };

    res.status(200).json({ weather });
  } catch (err) {
    next(err);
  }
}

module.exports = { getWeather };
