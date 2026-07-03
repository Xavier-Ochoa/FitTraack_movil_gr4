const express = require('express');
const requireAuth = require('../middleware/auth');
const {
  createActivity,
  listActivities,
  getActivityDetail,
  deleteActivity,
} = require('../controllers/activityController');

const router = express.Router();

router.post('/', requireAuth, createActivity);
router.get('/', requireAuth, listActivities);
router.get('/:id', requireAuth, getActivityDetail);
router.delete('/:id', requireAuth, deleteActivity);

module.exports = router;
