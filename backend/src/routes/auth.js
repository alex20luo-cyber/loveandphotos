const express = require('express');
const router = express.Router();

const {
  register,
  login,
  refreshToken,
  logout,
  getProfile
} = require('../controllers/authController');

const {
  validateUserRegistration,
  validateUserLogin
} = require('../middleware/validation');

const { authenticateToken } = require('../middleware/auth');

// Public routes
router.post('/register', validateUserRegistration, register);
router.post('/login', validateUserLogin, login);
router.post('/refresh', refreshToken);

// Protected routes
router.post('/logout', authenticateToken, logout);
router.get('/profile', authenticateToken, getProfile);

module.exports = router;
