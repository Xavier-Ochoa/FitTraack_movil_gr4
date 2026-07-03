const express = require('express');
const requireAuth = require('../middleware/auth');
const upload = require('../middleware/upload');
const { syncUser, getMe, updateMe, uploadPhoto } = require('../controllers/userController');

const router = express.Router();

router.post('/sync', requireAuth, syncUser);
router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, updateMe);
// Sprint 7 — pantalla Perfil: sube la foto a Cloudinary desde el backend
// y actualiza photoUrl en un solo paso (Flutter -> Backend -> Cloudinary).
router.post('/me/photo', requireAuth, upload.single('photo'), uploadPhoto);

module.exports = router;
