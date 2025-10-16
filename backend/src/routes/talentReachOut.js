const express = require('express');
const router = express.Router();

const { authenticateToken, authorizeAdmin } = require('../middleware/auth');
const { validateUUID } = require('../middleware/validation');
const {
  recordReachOut,
  getReachOutStatus,
  getPendingReachOuts,
  sendReminder,
  getComplianceReport
} = require('../controllers/talentReachOutController');

// Record talent reach-out
router.post('/events/:eventId', 
  authenticateToken,
  validateUUID('eventId'),
  recordReachOut
);

// Get reach-out status for an event
router.get('/events/:eventId/status', 
  authenticateToken,
  validateUUID('eventId'),
  getReachOutStatus
);

// Get pending reach-outs (admin only)
router.get('/pending', 
  authenticateToken,
  authorizeAdmin,
  getPendingReachOuts
);

// Send reminder to talent (admin only)
router.post('/events/:eventId/talent/:talentId/reminder', 
  authenticateToken,
  authorizeAdmin,
  validateUUID('eventId'),
  validateUUID('talentId'),
  sendReminder
);

// Get compliance report (admin only)
router.get('/compliance', 
  authenticateToken,
  authorizeAdmin,
  getComplianceReport
);

module.exports = router;
