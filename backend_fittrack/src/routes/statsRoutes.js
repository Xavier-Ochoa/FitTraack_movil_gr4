const express = require('express');
const requireAuth = require('../middleware/auth');
const { getMyStats } = require('../controllers/statsController');

const router = express.Router();

router.get('/me', requireAuth, getMyStats);

module.exports = router;
