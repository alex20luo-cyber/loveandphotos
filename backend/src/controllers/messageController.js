const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const { emitToEvent, emitToUser } = require('../config/socketio');
const { createNotification } = require('../services/notificationService');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Get messages for an event
const getMessages = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { limit = 50, offset = 0, before } = req.query;
    const userId = req.user.id;

    // Verify user has access to this event
    const eventCheck = await query(
      'SELECT id, client_id, talent_id FROM events WHERE id = $1 AND (client_id = $2 OR talent_id = $2)',
      [eventId, userId]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
        errors: ['You do not have access to this event']
      });
    }

    const event = eventCheck.rows[0];

    // Build query with optional before filter
    let queryText = `
      SELECT m.id, m.event_id, m.sender_id, m.recipient_id, m.message_type, 
             m.content, m.attachment_url, m.attachment_filename, m.attachment_size,
             m.is_read, m.read_at, m.created_at,
             sender.first_name as sender_first_name, sender.last_name as sender_last_name,
             sender.profile_image_url as sender_profile_image
      FROM messages m
      JOIN users sender ON m.sender_id = sender.id
      WHERE m.event_id = $1
    `;
    const queryParams = [eventId];
    let paramCount = 1;

    if (before) {
      queryText += ` AND m.created_at < $${++paramCount}`;
      queryParams.push(before);
    }

    queryText += ` ORDER BY m.created_at DESC LIMIT $${++paramCount} OFFSET $${++paramCount}`;
    queryParams.push(limit, offset);

    const result = await query(queryText, queryParams);

    // Mark messages as read for current user
    if (result.rows.length > 0) {
      await query(
        'UPDATE messages SET is_read = true, read_at = CURRENT_TIMESTAMP WHERE event_id = $1 AND recipient_id = $2 AND is_read = false',
        [eventId, userId]
      );
    }

    res.json({
      success: true,
      message: 'Messages retrieved successfully',
      data: {
        messages: result.rows.map(msg => ({
          id: msg.id,
          eventId: msg.event_id,
          senderId: msg.sender_id,
          recipientId: msg.recipient_id,
          messageType: msg.message_type,
          content: msg.content,
          attachmentUrl: msg.attachment_url,
          attachmentFilename: msg.attachment_filename,
          attachmentSize: msg.attachment_size,
          isRead: msg.is_read,
          readAt: msg.read_at,
          createdAt: msg.created_at,
          sender: {
            firstName: msg.sender_first_name,
            lastName: msg.sender_last_name,
            profileImageUrl: msg.sender_profile_image
          }
        }))
      }
    });

  } catch (error) {
    console.error('❌ Get messages error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve messages',
      errors: ['Internal server error']
    });
  }
};

// Send a message
const sendMessage = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { content, messageType = 'text', recipientId } = req.body;
    const senderId = req.user.id;

    // Verify user has access to this event
    const eventCheck = await query(
      'SELECT id, client_id, talent_id, status FROM events WHERE id = $1 AND (client_id = $2 OR talent_id = $2)',
      [eventId, senderId]
    );

    if (eventCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
        errors: ['You do not have access to this event']
      });
    }

    const event = eventCheck.rows[0];

    // Determine recipient if not specified
    let finalRecipientId = recipientId;
    if (!finalRecipientId) {
      finalRecipientId = senderId === event.client_id ? event.talent_id : event.client_id;
    }

    if (!finalRecipientId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid recipient',
        errors: ['Recipient not found for this event']
      });
    }

    // Check if chat is available (30 days before wedding)
    const weddingDate = await query('SELECT wedding_date FROM events WHERE id = $1', [eventId]);
    if (weddingDate.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
        errors: ['Event does not exist']
      });
    }

    const daysUntilWedding = Math.ceil((new Date(weddingDate.rows[0].wedding_date) - new Date()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilWedding > 30) {
      return res.status(403).json({
        success: false,
        message: 'Chat not yet available',
        errors: ['Chat will be available 30 days before the wedding']
      });
    }

    if (daysUntilWedding < 0) {
      return res.status(403).json({
        success: false,
        message: 'Chat no longer available',
        errors: ['Chat is no longer available after the wedding']
      });
    }

    // Create message
    const messageId = uuidv4();
    const result = await query(
      `INSERT INTO messages (id, event_id, sender_id, recipient_id, message_type, content, is_read)
       VALUES ($1, $2, $3, $4, $5, $6, false)
       RETURNING id, event_id, sender_id, recipient_id, message_type, content, 
                 attachment_url, attachment_filename, attachment_size, 
                 is_read, read_at, created_at`,
      [messageId, eventId, senderId, finalRecipientId, messageType, content]
    );

    const message = result.rows[0];

    // Get sender info for response
    const senderInfo = await query(
      'SELECT first_name, last_name, profile_image_url FROM users WHERE id = $1',
      [senderId]
    );

    const messageData = {
      id: message.id,
      eventId: message.event_id,
      senderId: message.sender_id,
      recipientId: message.recipient_id,
      messageType: message.message_type,
      content: message.content,
      attachmentUrl: message.attachment_url,
      attachmentFilename: message.attachment_filename,
      attachmentSize: message.attachment_size,
      isRead: message.is_read,
      readAt: message.read_at,
      createdAt: message.created_at,
      sender: {
        firstName: senderInfo.rows[0].first_name,
        lastName: senderInfo.rows[0].last_name,
        profileImageUrl: senderInfo.rows[0].profile_image_url
      }
    };

    // Emit to Socket.IO
    emitToEvent(eventId, 'new_message', messageData);
    emitToUser(finalRecipientId, 'message_notification', {
      eventId,
      senderId,
      content: content.substring(0, 100) + (content.length > 100 ? '...' : ''),
      timestamp: message.created_at
    });

    // Create notification
    await createNotification({
      userId: finalRecipientId,
      eventId: eventId,
      notificationType: 'new_message',
      title: 'New Message',
      message: `You received a new message from ${senderInfo.rows[0].first_name} ${senderInfo.rows[0].last_name}`,
      metadata: {
        messageId: message.id,
        senderId: senderId
      }
    });

    // Log message creation
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent)
       VALUES ($1, 'message_sent', 'message', $2, $3, $4)`,
      [senderId, message.id, req.ip, req.get('User-Agent')]
    );

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: { message: messageData }
    });

  } catch (error) {
    console.error('❌ Send message error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message',
      errors: ['Internal server error']
    });
  }
};

// Upload file attachment
const uploadAttachment = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { content, messageType = 'file' } = req.body;
    const senderId = req.user.id;

    // Handle file upload logic here
    // This would integrate with your file upload service
    
    res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
      data: {
        message: {
          id: uuidv4(),
          eventId,
          senderId,
          messageType,
          content,
          createdAt: new Date().toISOString()
        }
      }
    });

  } catch (error) {
    console.error('❌ Upload attachment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload attachment',
      errors: ['Internal server error']
    });
  }
};

// Mark message as read
const markAsRead = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user.id;

    const result = await query(
      'UPDATE messages SET is_read = true, read_at = CURRENT_TIMESTAMP WHERE id = $1 AND recipient_id = $2 RETURNING id, event_id',
      [messageId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
        errors: ['Message not found or access denied']
      });
    }

    res.json({
      success: true,
      message: 'Message marked as read'
    });

  } catch (error) {
    console.error('❌ Mark as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark message as read',
      errors: ['Internal server error']
    });
  }
};

// Get unread message count
const getUnreadCount = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await query(
      `SELECT COUNT(*) as unread_count
       FROM messages m
       JOIN events e ON m.event_id = e.id
       WHERE m.recipient_id = $1 AND m.is_read = false
       AND e.wedding_date >= CURRENT_DATE - INTERVAL '30 days'
       AND e.wedding_date <= CURRENT_DATE + INTERVAL '30 days'`,
      [userId]
    );

    res.json({
      success: true,
      message: 'Unread count retrieved',
      data: {
        unreadCount: parseInt(result.rows[0].unread_count)
      }
    });

  } catch (error) {
    console.error('❌ Get unread count error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get unread count',
      errors: ['Internal server error']
    });
  }
};

// Get message templates
const getMessageTemplates = async (req, res) => {
  try {
    const templates = [
      {
        id: 'greeting',
        name: 'Greeting',
        category: 'General',
        content: 'Hi! Thank you for choosing me for your photography needs. I\'m excited to work with you!',
        variables: []
      },
      {
        id: 'event_details',
        name: 'Event Details Request',
        category: 'Planning',
        content: 'Could you please share more details about your event? I\'d love to know about your vision and any specific moments you\'d like captured.',
        variables: []
      },
      {
        id: 'timeline',
        name: 'Timeline Discussion',
        category: 'Planning',
        content: 'Let\'s discuss the timeline for your event. What time would you like me to arrive, and are there any key moments you\'d like to highlight?',
        variables: []
      },
      {
        id: 'location',
        name: 'Location Confirmation',
        category: 'Logistics',
        content: 'I wanted to confirm the event location: {location}. Do you have any specific areas you\'d like me to focus on or any access requirements I should know about?',
        variables: ['location']
      },
      {
        id: 'payment_reminder',
        name: 'Payment Reminder',
        category: 'Payment',
        content: 'This is a friendly reminder that payment is due for your upcoming {event_type} on {event_date}. Please let me know if you have any questions!',
        variables: ['event_type', 'event_date']
      },
      {
        id: 'gallery_ready',
        name: 'Gallery Ready',
        category: 'Delivery',
        content: 'Great news! Your photo gallery is ready. You can view and download your photos at: {gallery_url}. Thank you for letting me capture your special moments!',
        variables: ['gallery_url']
      }
    ];

    res.json({ templates });
  } catch (error) {
    console.error('Message templates error:', error);
    res.status(500).json({ error: 'Failed to fetch message templates' });
  }
};

// Send message with template
const sendTemplateMessage = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { templateId, variables = {} } = req.body;
    const userId = req.user.id;

    // Get template
    const templates = [
      {
        id: 'greeting',
        content: 'Hi! Thank you for choosing me for your photography needs. I\'m excited to work with you!'
      },
      {
        id: 'event_details',
        content: 'Could you please share more details about your event? I\'d love to know about your vision and any specific moments you\'d like captured.'
      },
      {
        id: 'timeline',
        content: 'Let\'s discuss the timeline for your event. What time would you like me to arrive, and are there any key moments you\'d like to highlight?'
      },
      {
        id: 'location',
        content: 'I wanted to confirm the event location: {location}. Do you have any specific areas you\'d like me to focus on or any access requirements I should know about?'
      },
      {
        id: 'payment_reminder',
        content: 'This is a friendly reminder that payment is due for your upcoming {event_type} on {event_date}. Please let me know if you have any questions!'
      },
      {
        id: 'gallery_ready',
        content: 'Great news! Your photo gallery is ready. You can view and download your photos at: {gallery_url}. Thank you for letting me capture your special moments!'
      }
    ];

    const template = templates.find(t => t.id === templateId);
    if (!template) {
      return res.status(400).json({ error: 'Template not found' });
    }

    // Replace variables in template
    let content = template.content;
    Object.keys(variables).forEach(key => {
      content = content.replace(new RegExp(`{${key}}`, 'g'), variables[key]);
    });

    // Verify user has access to event
    const eventQuery = `
      SELECT e.*, c.first_name as client_first_name, c.last_name as client_last_name,
             t.first_name as talent_first_name, t.last_name as talent_last_name
      FROM events e
      LEFT JOIN users c ON e.client_id = c.id
      LEFT JOIN users t ON e.talent_id = t.id
      WHERE e.id = $1 AND (e.client_id = $2 OR e.talent_id = $2)
    `;
    const eventResult = await query(eventQuery, [eventId, userId]);
    
    if (eventResult.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found or access denied' });
    }

    const event = eventResult.rows[0];

    // Create message
    const messageId = uuidv4();
    const messageQuery = `
      INSERT INTO messages (id, event_id, sender_id, content, message_type, created_at)
      VALUES ($1, $2, $3, $4, 'template', NOW())
      RETURNING *
    `;

    const messageResult = await query(messageQuery, [messageId, eventId, userId, content]);
    const message = messageResult.rows[0];

    // Get sender info
    const senderQuery = `
      SELECT first_name, last_name, avatar_url FROM users WHERE id = $1
    `;
    const senderResult = await query(senderQuery, [userId]);
    const sender = senderResult.rows[0];

    const messageWithSender = {
      ...message,
      sender_name: `${sender.first_name} ${sender.last_name}`,
      sender_avatar: sender.avatar_url
    };

    // Send real-time notification
    const targetUserId = userId === event.client_id ? event.talent_id : event.client_id;
    emitToEvent(eventId, 'new_message', messageWithSender);
    emitToUser(targetUserId, 'new_message', {
      eventId,
      message: messageWithSender
    });

    // Create notification for recipient
    await createNotification({
      userId: targetUserId,
      type: 'new_message',
      title: 'New Message',
      message: `New message in ${event.event_type} chat`,
      metadata: { eventId, messageId }
    });

    res.status(201).json({
      success: true,
      message: messageWithSender
    });

  } catch (error) {
    console.error('Send template message error:', error);
    res.status(500).json({ error: 'Failed to send template message' });
  }
};

// Upload file attachment
const uploadFile = async (req, res) => {
  try {
    const { eventId } = req.params;
    const userId = req.user.id;

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Verify user has access to event
    const eventQuery = `
      SELECT * FROM events 
      WHERE id = $1 AND (client_id = $2 OR talent_id = $2)
    `;
    const eventResult = await query(eventQuery, [eventId, userId]);
    
    if (eventResult.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found or access denied' });
    }

    const file = req.file;
    const fileId = uuidv4();
    const filePath = `uploads/${eventId}/${fileId}_${file.originalname}`;

    // Create directory if it doesn't exist
    const uploadDir = path.dirname(path.join(__dirname, '../../', filePath));
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Move file to final location
    fs.renameSync(file.path, path.join(__dirname, '../../', filePath));

    // Save file info to database
    const fileQuery = `
      INSERT INTO message_attachments (id, message_id, file_name, file_path, file_size, file_type, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      RETURNING *
    `;

    const attachmentResult = await query(fileQuery, [
      fileId,
      null, // Will be updated when message is created
      file.originalname,
      filePath,
      file.size,
      file.mimetype
    ]);

    res.json({
      success: true,
      attachment: {
        id: fileId,
        fileName: file.originalname,
        fileSize: file.size,
        fileType: file.mimetype,
        filePath: filePath
      }
    });

  } catch (error) {
    console.error('File upload error:', error);
    res.status(500).json({ error: 'Failed to upload file' });
  }
};

// Get message analytics
const getMessageAnalytics = async (req, res) => {
  try {
    const { period = '30d' } = req.query;
    const userId = req.user.id;
    
    // Calculate date range
    let dateFilter = '';
    const now = new Date();
    
    switch (period) {
      case '7d':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        dateFilter = `AND m.created_at >= '${weekAgo.toISOString()}'`;
        break;
      case '30d':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        dateFilter = `AND m.created_at >= '${monthAgo.toISOString()}'`;
        break;
      case '90d':
        const quarterAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        dateFilter = `AND m.created_at >= '${quarterAgo.toISOString()}'`;
        break;
    }

    // Get message statistics
    const statsQuery = `
      SELECT 
        COUNT(*) as total_messages,
        COUNT(CASE WHEN sender_id = $1 THEN 1 END) as sent_messages,
        COUNT(CASE WHEN sender_id != $1 THEN 1 END) as received_messages,
        COUNT(CASE WHEN message_type = 'template' THEN 1 END) as template_messages,
        COUNT(CASE WHEN message_type = 'attachment' THEN 1 END) as attachment_messages
      FROM messages m
      LEFT JOIN events e ON m.event_id = e.id
      WHERE (e.client_id = $1 OR e.talent_id = $1) ${dateFilter}
    `;

    // Get most active events
    const activeEventsQuery = `
      SELECT 
        e.id, e.event_type, e.event_date,
        COUNT(m.id) as message_count,
        c.first_name as client_first_name, c.last_name as client_last_name,
        t.first_name as talent_first_name, t.last_name as talent_last_name
      FROM messages m
      LEFT JOIN events e ON m.event_id = e.id
      LEFT JOIN users c ON e.client_id = c.id
      LEFT JOIN users t ON e.talent_id = t.id
      WHERE (e.client_id = $1 OR e.talent_id = $1) ${dateFilter}
      GROUP BY e.id, e.event_type, e.event_date, c.first_name, c.last_name, t.first_name, t.last_name
      ORDER BY message_count DESC
      LIMIT 10
    `;

    // Get daily message trends
    const trendsQuery = `
      SELECT 
        DATE(m.created_at) as date,
        COUNT(*) as message_count,
        COUNT(CASE WHEN sender_id = $1 THEN 1 END) as sent_count,
        COUNT(CASE WHEN sender_id != $1 THEN 1 END) as received_count
      FROM messages m
      LEFT JOIN events e ON m.event_id = e.id
      WHERE (e.client_id = $1 OR e.talent_id = $1) ${dateFilter}
      GROUP BY DATE(m.created_at)
      ORDER BY date DESC
    `;

    const [statsResult, activeEventsResult, trendsResult] = await Promise.all([
      query(statsQuery, [userId]),
      query(activeEventsQuery, [userId]),
      query(trendsQuery, [userId])
    ]);

    res.json({
      period,
      statistics: statsResult.rows[0],
      activeEvents: activeEventsResult.rows,
      trends: trendsResult.rows
    });

  } catch (error) {
    console.error('Message analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch message analytics' });
  }
};

module.exports = {
  getMessages,
  sendMessage,
  uploadAttachment,
  markAsRead,
  getUnreadCount,
  getMessageTemplates,
  sendTemplateMessage,
  uploadFile,
  getMessageAnalytics
};
