const express = require('express');
const router = express.Router();

const { authenticateToken, authorizeRole } = require('../middleware/auth');

// Placeholder routes - to be implemented
router.get('/', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'Users routes - to be implemented',
    data: []
  });
});

module.exports = router;
