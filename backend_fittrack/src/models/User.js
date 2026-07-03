const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  // ID de usuario proveniente de Supabase Auth (uid del JWT)
  supabaseUid: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  name: {
    type: String,
    default: '',
  },
  email: {
    type: String,
    required: true,
  },
  // URL de la imagen en Cloudinary (se completa a partir del Sprint 3)
  photoUrl: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('User', userSchema);
