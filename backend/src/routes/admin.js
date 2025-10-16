const express = require('express');
const router = express.Router();

const { authenticateToken, authorizeAdmin } = require('../middleware/auth');
const { validatePagination, validateUUID, validateAdminUserUpdate } = require('../middleware/validation');
const {
  getDashboard,
  getUsers,
  toggleBlacklist,
  toggleLovePhotosChoice,
  sendAnnouncement,
  getAnalytics
} = require('../controllers/adminController');

// Get admin dashboard
router.get('/dashboard', authenticateToken, authorizeAdmin, getDashboard);

// Get all users with filters
router.get('/users', 
  authenticateToken, 
  authorizeAdmin, 
  validatePagination,
  getUsers
);

// Blacklist/unblacklist user
router.put('/users/:userId/blacklist', 
  authenticateToken, 
  authorizeAdmin,
  validateUUID('userId'),
  validateAdminUserUpdate,
  toggleBlacklist
);

// Toggle Love & Photos Choice
router.put('/users/:userId/love-photos-choice', 
  authenticateToken, 
  authorizeAdmin,
  validateUUID('userId'),
  toggleLovePhotosChoice
);

// Send site-wide announcement
router.post('/announcements', 
  authenticateToken, 
  authorizeAdmin,
  sendAnnouncement
);

// Get analytics
router.get('/analytics', 
  authenticateToken, 
  authorizeAdmin,
  getAnalytics
);

module.exports = router;
