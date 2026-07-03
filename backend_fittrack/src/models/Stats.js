const mongoose = require('mongoose');

const statsSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true,
  },
  totalDistance: {
    // km, suma de todas sus actividades
    type: Number,
    default: 0,
  },
  totalActivities: {
    type: Number,
    default: 0,
  },
  bestPace: {
    // min/km, el menor avgPace entre sus actividades (más rápido = mejor)
    type: Number,
    default: 0,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Stats', statsSchema);
