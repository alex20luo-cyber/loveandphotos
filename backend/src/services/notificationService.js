const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const { sendEmail } = require('./emailService');
const { emitToUser } = require('../config/socketio');

// Create a notification
const createNotification = async ({ userId, eventId, notificationType, title, message, metadata = {} }) => {
  try {
    const notificationId = uuidv4();
    
    const result = await query(
      `INSERT INTO notifications (id, user_id, event_id, notification_type, title, message, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, user_id, event_id, notification_type, title, message, is_read, created_at`,
      [notificationId, userId, eventId, notificationType, title, message, JSON.stringify(metadata)]
    );

    const notification = result.rows[0];

    // Emit real-time notification via Socket.IO
    emitToUser(userId, 'new_notification', {
      id: notification.id,
      eventId: notification.event_id,
      type: notification.notification_type,
      title: notification.title,
      message: notification.message,
      isRead: notification.is_read,
      createdAt: notification.created_at,
      metadata
    });

    return notification;

  } catch (error) {
    console.error('❌ Create notification error:', error);
    throw error;
  }
};

// Get user notifications
const getUserNotifications = async (userId, { limit = 20, offset = 0, isRead = null } = {}) => {
  try {
    let queryText = `
      SELECT id, event_id, notification_type, title, message, is_read, read_at, metadata, created_at
      FROM notifications
      WHERE user_id = $1
    `;
    const queryParams = [userId];
    let paramCount = 1;

    if (isRead !== null) {
      queryText += ` AND is_read = $${++paramCount}`;
      queryParams.push(isRead);
    }

    queryText += ` ORDER BY created_at DESC LIMIT $${++paramCount} OFFSET $${++paramCount}`;
    queryParams.push(limit, offset);

    const result = await query(queryText, queryParams);

    return result.rows.map(notification => ({
      id: notification.id,
      eventId: notification.event_id,
      type: notification.notification_type,
      title: notification.title,
      message: notification.message,
      isRead: notification.is_read,
      readAt: notification.read_at,
      createdAt: notification.created_at,
      metadata: notification.metadata ? JSON.parse(notification.metadata) : {}
    }));

  } catch (error) {
    console.error('❌ Get user notifications error:', error);
    throw error;
  }
};

// Mark notification as read
const markNotificationAsRead = async (notificationId, userId) => {
  try {
    const result = await query(
      'UPDATE notifications SET is_read = true, read_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2 RETURNING id',
      [notificationId, userId]
    );

    return result.rows.length > 0;

  } catch (error) {
    console.error('❌ Mark notification as read error:', error);
    throw error;
  }
};

// Mark all notifications as read
const markAllNotificationsAsRead = async (userId) => {
  try {
    await query(
      'UPDATE notifications SET is_read = true, read_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND is_read = false',
      [userId]
    );

    return true;

  } catch (error) {
    console.error('❌ Mark all notifications as read error:', error);
    throw error;
  }
};

// Get unread notification count
const getUnreadCount = async (userId) => {
  try {
    const result = await query(
      'SELECT COUNT(*) as unread_count FROM notifications WHERE user_id = $1 AND is_read = false',
      [userId]
    );

    return parseInt(result.rows[0].unread_count);

  } catch (error) {
    console.error('❌ Get unread count error:', error);
    throw error;
  }
};

// Send email notification
const sendEmailNotification = async ({ userId, email, subject, template, data }) => {
  try {
    // Get user info if userId provided
    let userEmail = email;
    if (userId && !email) {
      const userResult = await query('SELECT email, first_name, last_name FROM users WHERE id = $1', [userId]);
      if (userResult.rows.length > 0) {
        const user = userResult.rows[0];
        userEmail = user.email;
        data.firstName = user.first_name;
      }
    }

    if (!userEmail) {
      throw new Error('No email address provided');
    }

    await sendEmail({
      to: userEmail,
      template,
      data
    });

    // Log email notification
    await createNotification({
      userId,
      eventId: null,
      notificationType: 'email_sent',
      title: 'Email Sent',
      message: `Email notification sent: ${subject}`,
      metadata: { subject, template }
    });

    return true;

  } catch (error) {
    console.error('❌ Send email notification error:', error);
    throw error;
  }
};

// Notification templates
const notificationTemplates = {
  new_message: {
    title: 'New Message',
    message: 'You received a new message'
  },
  event_confirmed: {
    title: 'Event Confirmed',
    message: 'Your event has been confirmed'
  },
  payment_received: {
    title: 'Payment Received',
    message: 'Your payment has been processed'
  },
  review_request: {
    title: 'Review Request',
    message: 'Please leave a review for your experience'
  },
  talent_assigned: {
    title: 'Talent Assigned',
    message: 'A talent has been assigned to your event'
  }
};

module.exports = {
  createNotification,
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  getUnreadCount,
  sendEmailNotification,
  notificationTemplates
};
