const mongoose = require('mongoose');

const weatherSchema = new mongoose.Schema(
  {
    // Snapshot libre de la respuesta de OpenWeatherMap al iniciar la actividad
    // (se completa recién en el Sprint 3, por eso no se fuerzan campos fijos aquí).
  },
  { _id: false, strict: false }
);

const activitySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  type: {
    type: String,
    enum: ['running', 'walking'],
    required: true,
  },
  distance: {
    // km
    type: Number,
    required: true,
    min: 0,
  },
  duration: {
    // segundos
    type: Number,
    required: true,
    min: 0,
  },
  avgPace: {
    // min/km, calculado en el backend al guardar la actividad
    type: Number,
    default: 0,
  },
  weather: {
    type: weatherSchema,
    default: undefined,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Activity', activitySchema);
