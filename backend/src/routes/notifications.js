const express = require('express');
const router = express.Router();

const { authenticateToken } = require('../middleware/auth');
const { validatePagination } = require('../middleware/validation');
const {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  getUnreadCount
} = require('../services/notificationService');

// Get user notifications
router.get('/', 
  authenticateToken,
  validatePagination,
  async (req, res) => {
    try {
      const userId = req.user.id;
      const { limit, offset, isRead } = req.query;

      const notifications = await getUserNotifications(userId, {
        limit: parseInt(limit),
        offset: parseInt(offset),
        isRead: isRead !== undefined ? isRead === 'true' : null
      });

      res.json({
        success: true,
        message: 'Notifications retrieved successfully',
        data: { notifications }
      });

    } catch (error) {
      console.error('❌ Get notifications error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve notifications',
        errors: ['Internal server error']
      });
    }
  }
);

// Mark notification as read
router.put('/:notificationId/read', 
  authenticateToken,
  async (req, res) => {
    try {
      const { notificationId } = req.params;
      const userId = req.user.id;

      const success = await markNotificationAsRead(notificationId, userId);

      if (!success) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found',
          errors: ['Notification not found or access denied']
        });
      }

      res.json({
        success: true,
        message: 'Notification marked as read'
      });

    } catch (error) {
      console.error('❌ Mark notification as read error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to mark notification as read',
        errors: ['Internal server error']
      });
    }
  }
);

// Mark all notifications as read
router.put('/read-all', 
  authenticateToken,
  async (req, res) => {
    try {
      const userId = req.user.id;

      await markAllNotificationsAsRead(userId);

      res.json({
        success: true,
        message: 'All notifications marked as read'
      });

    } catch (error) {
      console.error('❌ Mark all notifications as read error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to mark all notifications as read',
        errors: ['Internal server error']
      });
    }
  }
);

// Get unread notification count
router.get('/unread-count', 
  authenticateToken,
  async (req, res) => {
    try {
      const userId = req.user.id;

      const unreadCount = await getUnreadCount(userId);

      res.json({
        success: true,
        message: 'Unread count retrieved',
        data: { unreadCount }
      });

    } catch (error) {
      console.error('❌ Get unread count error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get unread count',
        errors: ['Internal server error']
      });
    }
  }
);

module.exports = router;
