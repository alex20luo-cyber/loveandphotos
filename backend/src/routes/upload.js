const express = require('express');
const router = express.Router();

const { authenticateToken } = require('../middleware/auth');

// Placeholder routes - to be implemented
router.post('/', authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: 'Upload routes - to be implemented',
    data: []
  });
});

module.exports = router;
