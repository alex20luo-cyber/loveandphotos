const { v4: uuidv4 } = require('uuid');
const { query, transaction } = require('../config/database');
const { createNotification } = require('../services/notificationService');
const { sendEmail } = require('../services/emailService');

// Get admin dashboard data
const getDashboard = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get various metrics for the dashboard
    const [
      usersCount,
      eventsCount,
      blacklistedCount,
      messagesCount,
      reviewsCount,
      paymentsCount,
      recentUsers,
      recentEvents,
      flaggedAccounts
    ] = await Promise.all([
      // Total users count
      query(`
        SELECT 
          COUNT(*) as total_users,
          COUNT(CASE WHEN role = 'client' THEN 1 END) as clients,
          COUNT(CASE WHEN role = 'photographer' THEN 1 END) as photographers,
          COUNT(CASE WHEN role = 'videographer' THEN 1 END) as videographers
        FROM users 
        WHERE is_active = true
      `),
      
      // Events count
      query(`
        SELECT 
          COUNT(*) as total_events,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_events,
          COUNT(CASE WHEN status = 'confirmed' THEN 1 END) as confirmed_events,
          COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_events
        FROM events
      `),
      
      // Blacklisted users count
      query('SELECT COUNT(*) as blacklisted_count FROM users WHERE is_blacklisted = true'),
      
      // Messages count
      query('SELECT COUNT(*) as messages_count FROM messages'),
      
      // Reviews count
      query(`
        SELECT 
          COUNT(*) as total_reviews,
          COUNT(CASE WHEN rating >= 4.0 THEN 1 END) as positive_reviews,
          COUNT(CASE WHEN rating < 4.0 THEN 1 END) as negative_reviews,
          AVG(rating) as average_rating
        FROM reviews 
        WHERE is_public = true
      `),
      
      // Payments count
      query(`
        SELECT 
          COUNT(*) as total_payments,
          SUM(amount) as total_revenue,
          COUNT(CASE WHEN payment_type = 'tip' THEN 1 END) as total_tips
        FROM payments 
        WHERE status = 'succeeded'
      `),
      
      // Recent users
      query(`
        SELECT id, email, first_name, last_name, role, created_at, is_blacklisted
        FROM users 
        ORDER BY created_at DESC 
        LIMIT 10
      `),
      
      // Recent events
      query(`
        SELECT e.id, e.event_type, e.wedding_date, e.status, e.total_price,
               c.first_name as client_first_name, c.last_name as client_last_name,
               t.first_name as talent_first_name, t.last_name as talent_last_name
        FROM events e
        JOIN users c ON e.client_id = c.id
        LEFT JOIN users t ON e.talent_id = t.id
        ORDER BY e.created_at DESC 
        LIMIT 10
      `),
      
      // Flagged accounts
      query(`
        SELECT id, email, first_name, last_name, role, blacklist_reason, blacklisted_at
        FROM users 
        WHERE is_blacklisted = true 
        ORDER BY blacklisted_at DESC 
        LIMIT 5
      `)
    ]);

    res.json({
      success: true,
      message: 'Dashboard data retrieved successfully',
      data: {
        metrics: {
          users: usersCount.rows[0],
          events: eventsCount.rows[0],
          blacklisted: blacklistedCount.rows[0],
          messages: messagesCount.rows[0],
          reviews: reviewsCount.rows[0],
          payments: paymentsCount.rows[0]
        },
        recentUsers: recentUsers.rows,
        recentEvents: recentEvents.rows,
        flaggedAccounts: flaggedAccounts.rows
      }
    });

  } catch (error) {
    console.error('❌ Get dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve dashboard data',
      errors: ['Internal server error']
    });
  }
};

// Get all users with filters
const getUsers = async (req, res) => {
  try {
    const { role, isActive, isBlacklisted, search, page = 1, limit = 20, sort = 'created_at', order = 'desc' } = req.query;
    const offset = (page - 1) * limit;

    let queryText = `
      SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.is_active, u.is_blacklisted, 
             u.is_love_photos_choice, u.created_at, u.last_login, u.blacklist_reason, u.blacklisted_at,
             tp.average_rating, tp.total_reviews, tp.total_bookings
      FROM users u
      LEFT JOIN talent_profiles tp ON u.id = tp.user_id
      WHERE 1=1
    `;
    const queryParams = [];
    let paramCount = 0;

    // Apply filters
    if (role) {
      queryText += ` AND u.role = $${++paramCount}`;
      queryParams.push(role);
    }

    if (isActive !== undefined) {
      queryText += ` AND u.is_active = $${++paramCount}`;
      queryParams.push(isActive === 'true');
    }

    if (isBlacklisted !== undefined) {
      queryText += ` AND u.is_blacklisted = $${++paramCount}`;
      queryParams.push(isBlacklisted === 'true');
    }

    if (search) {
      queryText += ` AND (u.email ILIKE $${++paramCount} OR u.first_name ILIKE $${++paramCount} OR u.last_name ILIKE $${++paramCount})`;
      const searchTerm = `%${search}%`;
      queryParams.push(searchTerm, searchTerm, searchTerm);
    }

    // Add sorting
    const validSortFields = ['created_at', 'last_login', 'email', 'first_name', 'last_name', 'average_rating'];
    const sortField = validSortFields.includes(sort) ? sort : 'created_at';
    const sortOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    
    queryText += ` ORDER BY u.${sortField} ${sortOrder}`;
    queryText += ` LIMIT $${++paramCount} OFFSET $${++paramCount}`;
    queryParams.push(limit, offset);

    const result = await query(queryText, queryParams);

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) as total FROM users u WHERE 1=1';
    const countParams = [];
    let countParamCount = 0;

    if (role) {
      countQuery += ` AND u.role = $${++countParamCount}`;
      countParams.push(role);
    }

    if (isActive !== undefined) {
      countQuery += ` AND u.is_active = $${++countParamCount}`;
      countParams.push(isActive === 'true');
    }

    if (isBlacklisted !== undefined) {
      countQuery += ` AND u.is_blacklisted = $${++countParamCount}`;
      countParams.push(isBlacklisted === 'true');
    }

    if (search) {
      countQuery += ` AND (u.email ILIKE $${++countParamCount} OR u.first_name ILIKE $${++countParamCount} OR u.last_name ILIKE $${++countParamCount})`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm);
    }

    const countResult = await query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);

    res.json({
      success: true,
      message: 'Users retrieved successfully',
      data: {
        users: result.rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('❌ Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve users',
      errors: ['Internal server error']
    });
  }
};

// Blacklist/unblacklist user
const toggleBlacklist = async (req, res) => {
  try {
    const { userId } = req.params;
    const { isBlacklisted, reason } = req.body;
    const adminId = req.user.id;

    // Check if user exists
    const userCheck = await query('SELECT id, email, first_name, last_name, is_blacklisted FROM users WHERE id = $1', [userId]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        errors: ['User does not exist']
      });
    }

    const user = userCheck.rows[0];

    // Update blacklist status
    const result = await query(
      `UPDATE users 
       SET is_blacklisted = $1, blacklist_reason = $2, blacklisted_at = $3
       WHERE id = $4
       RETURNING id, email, first_name, last_name, is_blacklisted, blacklist_reason`,
      [
        isBlacklisted,
        isBlacklisted ? reason : null,
        isBlacklisted ? new Date() : null,
        userId
      ]
    );

    const updatedUser = result.rows[0];

    // Log the action
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
       VALUES ($1, $2, 'user', $3, $4, $5, $6)`,
      [
        adminId,
        isBlacklisted ? 'user_blacklisted' : 'user_unblacklisted',
        userId,
        JSON.stringify({ isBlacklisted, reason }),
        req.ip,
        req.get('User-Agent')
      ]
    );

    // Send notification to user if being blacklisted
    if (isBlacklisted) {
      await createNotification({
        userId: userId,
        eventId: null,
        notificationType: 'account_blacklisted',
        title: 'Account Status Update',
        message: `Your account has been flagged. Reason: ${reason || 'Not specified'}`,
        metadata: { reason, blacklistedAt: new Date().toISOString() }
      });

      // Send email notification
      try {
        await sendEmail({
          to: user.email,
          template: 'account_blacklisted',
          data: {
            firstName: user.first_name,
            reason: reason || 'Not specified'
          }
        });
      } catch (emailError) {
        console.error('❌ Failed to send blacklist email:', emailError);
      }
    }

    res.json({
      success: true,
      message: `User ${isBlacklisted ? 'blacklisted' : 'unblacklisted'} successfully`,
      data: { user: updatedUser }
    });

  } catch (error) {
    console.error('❌ Toggle blacklist error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user status',
      errors: ['Internal server error']
    });
  }
};

// Toggle Love & Photos Choice label
const toggleLovePhotosChoice = async (req, res) => {
  try {
    const { userId } = req.params;
    const { isLovePhotosChoice } = req.body;
    const adminId = req.user.id;

    // Check if user exists
    const userCheck = await query('SELECT id, email, first_name, last_name FROM users WHERE id = $1', [userId]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        errors: ['User does not exist']
      });
    }

    const user = userCheck.rows[0];

    // Update Love & Photos Choice status
    const result = await query(
      'UPDATE users SET is_love_photos_choice = $1 WHERE id = $2 RETURNING id, email, first_name, last_name, is_love_photos_choice',
      [isLovePhotosChoice, userId]
    );

    const updatedUser = result.rows[0];

    // Log the action
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
       VALUES ($1, $2, 'user', $3, $4, $5, $6)`,
      [
        adminId,
        isLovePhotosChoice ? 'love_photos_choice_assigned' : 'love_photos_choice_removed',
        userId,
        JSON.stringify({ isLovePhotosChoice }),
        req.ip,
        req.get('User-Agent')
      ]
    );

    // Send notification to user
    await createNotification({
      userId: userId,
      eventId: null,
      notificationType: isLovePhotosChoice ? 'love_photos_choice_assigned' : 'love_photos_choice_removed',
      title: isLovePhotosChoice ? 'Love & Photos Choice' : 'Status Update',
      message: isLovePhotosChoice 
        ? 'Congratulations! You have been selected as a Love & Photos Choice talent.'
        : 'Your Love & Photos Choice status has been removed.',
      metadata: { isLovePhotosChoice }
    });

    res.json({
      success: true,
      message: `Love & Photos Choice ${isLovePhotosChoice ? 'assigned' : 'removed'} successfully`,
      data: { user: updatedUser }
    });

  } catch (error) {
    console.error('❌ Toggle Love Photos Choice error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update Love & Photos Choice status',
      errors: ['Internal server error']
    });
  }
};

// Send site-wide announcement
const sendAnnouncement = async (req, res) => {
  try {
    const { title, message, targetRoles } = req.body;
    const adminId = req.user.id;

    // Get users based on target roles
    let queryText = 'SELECT id, email, first_name, last_name, role FROM users WHERE is_active = true';
    const queryParams = [];

    if (targetRoles && targetRoles.length > 0) {
      const placeholders = targetRoles.map((_, index) => `$${index + 1}`).join(', ');
      queryText += ` AND role IN (${placeholders})`;
      queryParams.push(...targetRoles);
    }

    const usersResult = await query(queryText, queryParams);
    const users = usersResult.rows;

    // Create notifications for all users
    const notificationPromises = users.map(user =>
      createNotification({
        userId: user.id,
        eventId: null,
        notificationType: 'site_announcement',
        title,
        message,
        metadata: { announcementId: uuidv4(), targetRoles }
      })
    );

    await Promise.all(notificationPromises);

    // Send emails to all users
    const emailPromises = users.map(user =>
      sendEmail({
        to: user.email,
        template: 'announcement',
        data: {
          firstName: user.first_name,
          title,
          message
        }
      }).catch(error => {
        console.error(`❌ Failed to send announcement email to ${user.email}:`, error);
        return null; // Don't fail the whole operation for individual email failures
      })
    );

    await Promise.all(emailPromises);

    // Log the action
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address, user_agent)
       VALUES ($1, 'site_announcement_sent', 'announcement', $2, $3, $4, $5)`,
      [
        adminId,
        uuidv4(),
        JSON.stringify({ title, message, targetRoles, userCount: users.length }),
        req.ip,
        req.get('User-Agent')
      ]
    );

    res.json({
      success: true,
      message: 'Announcement sent successfully',
      data: {
        usersNotified: users.length,
        targetRoles: targetRoles || 'all'
      }
    });

  } catch (error) {
    console.error('❌ Send announcement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send announcement',
      errors: ['Internal server error']
    });
  }
};

// Get system analytics
const getAnalytics = async (req, res) => {
  try {
    const { dateFrom, dateTo, metric } = req.query;

    // Default to last 30 days if no dates provided
    const fromDate = dateFrom || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const toDate = dateTo || new Date().toISOString();

    const analytics = await query(`
      SELECT 
        DATE_TRUNC('day', created_at) as date,
        COUNT(*) as count
      FROM ${metric || 'events'}
      WHERE created_at >= $1 AND created_at <= $2
      GROUP BY DATE_TRUNC('day', created_at)
      ORDER BY date ASC
    `, [fromDate, toDate]);

    res.json({
      success: true,
      message: 'Analytics retrieved successfully',
      data: {
        analytics: analytics.rows,
        period: { fromDate, toDate },
        metric: metric || 'events'
      }
    });

  } catch (error) {
    console.error('❌ Get analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve analytics',
      errors: ['Internal server error']
    });
  }
};

module.exports = {
  getDashboard,
  getUsers,
  toggleBlacklist,
  toggleLovePhotosChoice,
  sendAnnouncement,
  getAnalytics
};
