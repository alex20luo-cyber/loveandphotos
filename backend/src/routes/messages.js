const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

const { authenticateToken } = require('../middleware/auth');
const { validateMessage, validateUUID } = require('../middleware/validation');
const {
  getMessages,
  sendMessage,
  uploadAttachment,
  markAsRead,
  getUnreadCount,
  getMessageTemplates,
  sendTemplateMessage,
  uploadFile,
  getMessageAnalytics
} = require('../controllers/messageController');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads/temp/'));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow common file types
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|txt|mp4|mov|avi/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

// Get message templates
router.get('/templates', authenticateToken, getMessageTemplates);

// Get message analytics
router.get('/analytics', authenticateToken, getMessageAnalytics);

// Get messages for an event
router.get('/events/:eventId', 
  authenticateToken,
  validateUUID('eventId'),
  getMessages
);

// Send a message
router.post('/events/:eventId', 
  authenticateToken,
  validateUUID('eventId'),
  validateMessage,
  sendMessage
);

// Send template message
router.post('/events/:eventId/template',
  authenticateToken,
  validateUUID('eventId'),
  sendTemplateMessage
);

// Upload file attachment
router.post('/events/:eventId/upload-file',
  authenticateToken,
  validateUUID('eventId'),
  upload.single('file'),
  uploadFile
);

// Upload attachment (existing endpoint)
router.post('/events/:eventId/upload', 
  authenticateToken,
  validateUUID('eventId'),
  uploadAttachment
);

// Mark message as read
router.put('/:messageId/read', 
  authenticateToken,
  validateUUID('messageId'),
  markAsRead
);

// Get unread message count
router.get('/unread-count', 
  authenticateToken,
  getUnreadCount
);

module.exports = router;
