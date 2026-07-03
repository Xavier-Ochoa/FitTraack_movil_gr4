const express = require('express');
const requireAuth = require('../middleware/auth');
const { getWeather } = require('../controllers/weatherController');

const router = express.Router();

router.get('/', requireAuth, getWeather);

module.exports = router;
