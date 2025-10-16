const { v4: uuidv4 } = require('uuid');
const { query, transaction } = require('../config/database');
const { createNotification } = require('../services/notificationService');
const { sendEmail } = require('../services/emailService');
const { emitToUser } = require('../config/socketio');

// Create a review for an event
const createReview = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { rating, comment, categories } = req.body;
    const userId = req.user.id;

    // Validate rating
    if (rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    // Check if event exists and user has access
    const eventQuery = `
      SELECT e.*, c.first_name as client_first_name, c.last_name as client_last_name,
             t.first_name as talent_first_name, t.last_name as talent_last_name, t.email as talent_email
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

    // Check if event is completed
    if (event.status !== 'completed') {
      return res.status(400).json({ error: 'Can only review completed events' });
    }

    // Check if user has already reviewed this event
    const existingReviewQuery = `
      SELECT id FROM reviews WHERE event_id = $1 AND user_id = $2
    `;
    const existingReview = await query(existingReviewQuery, [eventId, userId]);
    
    if (existingReview.rows.length > 0) {
      return res.status(400).json({ error: 'You have already reviewed this event' });
    }

    // Validate categories
    const validCategories = ['quality', 'communication', 'punctuality', 'value', 'overall'];
    const reviewCategories = {};
    
    if (categories) {
      Object.keys(categories).forEach(category => {
        if (validCategories.includes(category) && categories[category] >= 1 && categories[category] <= 5) {
          reviewCategories[category] = categories[category];
        }
      });
    }

    // Create review
    const reviewId = uuidv4();
    const reviewQuery = `
      INSERT INTO reviews (id, event_id, user_id, rating, comment, categories, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      RETURNING *
    `;

    const reviewResult = await query(reviewQuery, [
      reviewId,
      eventId,
      userId,
      rating,
      comment || null,
      JSON.stringify(reviewCategories)
    ]);

    // Update talent's average rating
    await updateTalentRating(event.talent_id);

    // Create notifications
    const reviewAuthor = userId === event.client_id ? 'client' : 'talent';
    const notificationTarget = userId === event.client_id ? event.talent_id : event.client_id;

    await createNotification({
      userId: notificationTarget,
      type: 'review_received',
      title: 'New Review Received',
      message: `You received a ${rating}-star review for your ${event.event_type}`,
      metadata: { eventId, reviewId, rating }
    });

    // Send email notification to talent if client reviewed
    if (reviewAuthor === 'client') {
      await sendEmail({
        to: event.talent_email,
        subject: 'New Review Received - Love and Photos',
        template: 'reviewReceived',
        data: {
          talentName: `${event.talent_first_name} ${event.talent_last_name}`,
          clientName: `${event.client_first_name} ${event.client_last_name}`,
          eventType: event.event_type,
          rating: rating,
          comment: comment,
          eventDate: event.event_date
        }
      });

      // Send real-time notification
      emitToUser(event.talent_id, 'review_received', {
        reviewId,
        rating,
        comment,
        clientName: `${event.client_first_name} ${event.client_last_name}`
      });
    }

    res.status(201).json({
      success: true,
      review: reviewResult.rows[0]
    });

  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({ error: 'Failed to create review' });
  }
};

// Get reviews for an event
const getEventReviews = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const reviewsQuery = `
      SELECT r.*, u.first_name, u.last_name, u.avatar_url
      FROM reviews r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.event_id = $1
      ORDER BY r.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const countQuery = `
      SELECT COUNT(*) as total FROM reviews WHERE event_id = $1
    `;

    const [reviewsResult, countResult] = await Promise.all([
      query(reviewsQuery, [eventId, limit, offset]),
      query(countQuery, [eventId])
    ]);

    const total = parseInt(countResult.rows[0].total);

    res.json({
      reviews: reviewsResult.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get event reviews error:', error);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
};

// Get talent's reviews
const getTalentReviews = async (req, res) => {
  try {
    const { talentId } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const reviewsQuery = `
      SELECT r.*, u.first_name, u.last_name, u.avatar_url, e.event_type, e.event_date
      FROM reviews r
      LEFT JOIN users u ON r.user_id = u.id
      LEFT JOIN events e ON r.event_id = e.id
      WHERE e.talent_id = $1
      ORDER BY r.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const countQuery = `
      SELECT COUNT(*) as total 
      FROM reviews r
      LEFT JOIN events e ON r.event_id = e.id
      WHERE e.talent_id = $1
    `;

    const [reviewsResult, countResult] = await Promise.all([
      query(reviewsQuery, [talentId, limit, offset]),
      query(countQuery, [talentId])
    ]);

    const total = parseInt(countResult.rows[0].total);

    // Get talent's rating summary
    const ratingSummaryQuery = `
      SELECT 
        AVG(rating) as average_rating,
        COUNT(*) as total_reviews,
        COUNT(CASE WHEN rating = 5 THEN 1 END) as five_star,
        COUNT(CASE WHEN rating = 4 THEN 1 END) as four_star,
        COUNT(CASE WHEN rating = 3 THEN 1 END) as three_star,
        COUNT(CASE WHEN rating = 2 THEN 1 END) as two_star,
        COUNT(CASE WHEN rating = 1 THEN 1 END) as one_star
      FROM reviews r
      LEFT JOIN events e ON r.event_id = e.id
      WHERE e.talent_id = $1
    `;

    const ratingSummary = await query(ratingSummaryQuery, [talentId]);

    res.json({
      reviews: reviewsResult.rows,
      ratingSummary: ratingSummary.rows[0],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get talent reviews error:', error);
    res.status(500).json({ error: 'Failed to fetch talent reviews' });
  }
};

// Get user's reviews
const getUserReviews = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const reviewsQuery = `
      SELECT r.*, e.event_type, e.event_date, e.location,
             t.first_name as talent_first_name, t.last_name as talent_last_name
      FROM reviews r
      LEFT JOIN events e ON r.event_id = e.id
      LEFT JOIN users t ON e.talent_id = t.id
      WHERE r.user_id = $1
      ORDER BY r.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const countQuery = `
      SELECT COUNT(*) as total FROM reviews WHERE user_id = $1
    `;

    const [reviewsResult, countResult] = await Promise.all([
      query(reviewsQuery, [userId, limit, offset]),
      query(countQuery, [userId])
    ]);

    const total = parseInt(countResult.rows[0].total);

    res.json({
      reviews: reviewsResult.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get user reviews error:', error);
    res.status(500).json({ error: 'Failed to fetch user reviews' });
  }
};

// Update a review
const updateReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { rating, comment, categories } = req.body;
    const userId = req.user.id;

    // Check if review exists and user owns it
    const reviewQuery = `
      SELECT r.*, e.talent_id
      FROM reviews r
      LEFT JOIN events e ON r.event_id = e.id
      WHERE r.id = $1 AND r.user_id = $2
    `;
    const reviewResult = await query(reviewQuery, [reviewId, userId]);
    
    if (reviewResult.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found or access denied' });
    }

    const review = reviewResult.rows[0];

    // Validate rating
    if (rating && (rating < 1 || rating > 5)) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    // Validate categories
    let reviewCategories = review.categories;
    if (categories) {
      const validCategories = ['quality', 'communication', 'punctuality', 'value', 'overall'];
      reviewCategories = {};
      
      Object.keys(categories).forEach(category => {
        if (validCategories.includes(category) && categories[category] >= 1 && categories[category] <= 5) {
          reviewCategories[category] = categories[category];
        }
      });
    }

    // Update review
    const updateQuery = `
      UPDATE reviews 
      SET rating = COALESCE($1, rating),
          comment = COALESCE($2, comment),
          categories = $3,
          updated_at = NOW()
      WHERE id = $4
      RETURNING *
    `;

    const result = await query(updateQuery, [
      rating || null,
      comment !== undefined ? comment : null,
      JSON.stringify(reviewCategories),
      reviewId
    ]);

    // Update talent's average rating
    await updateTalentRating(review.talent_id);

    res.json({
      success: true,
      review: result.rows[0]
    });

  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({ error: 'Failed to update review' });
  }
};

// Delete a review
const deleteReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user.id;

    // Check if review exists and user owns it
    const reviewQuery = `
      SELECT r.*, e.talent_id
      FROM reviews r
      LEFT JOIN events e ON r.event_id = e.id
      WHERE r.id = $1 AND r.user_id = $2
    `;
    const reviewResult = await query(reviewQuery, [reviewId, userId]);
    
    if (reviewResult.rows.length === 0) {
      return res.status(404).json({ error: 'Review not found or access denied' });
    }

    const review = reviewResult.rows[0];

    // Delete review
    await query('DELETE FROM reviews WHERE id = $1', [reviewId]);

    // Update talent's average rating
    await updateTalentRating(review.talent_id);

    res.json({
      success: true,
      message: 'Review deleted successfully'
    });

  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ error: 'Failed to delete review' });
  }
};

// Get review analytics for admin
const getReviewAnalytics = async (req, res) => {
  try {
    const { period = '30d' } = req.query;
    
    // Calculate date range
    let dateFilter = '';
    const now = new Date();
    
    switch (period) {
      case '7d':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        dateFilter = `AND r.created_at >= '${weekAgo.toISOString()}'`;
        break;
      case '30d':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        dateFilter = `AND r.created_at >= '${monthAgo.toISOString()}'`;
        break;
      case '90d':
        const quarterAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        dateFilter = `AND r.created_at >= '${quarterAgo.toISOString()}'`;
        break;
    }

    // Get review statistics
    const statsQuery = `
      SELECT 
        COUNT(*) as total_reviews,
        AVG(rating) as average_rating,
        COUNT(CASE WHEN rating = 5 THEN 1 END) as five_star,
        COUNT(CASE WHEN rating = 4 THEN 1 END) as four_star,
        COUNT(CASE WHEN rating = 3 THEN 1 END) as three_star,
        COUNT(CASE WHEN rating = 2 THEN 1 END) as two_star,
        COUNT(CASE WHEN rating = 1 THEN 1 END) as one_star
      FROM reviews r
      WHERE 1=1 ${dateFilter}
    `;

    // Get top rated talents
    const topTalentsQuery = `
      SELECT 
        u.id, u.first_name, u.last_name, u.avatar_url,
        AVG(r.rating) as average_rating,
        COUNT(r.id) as review_count
      FROM reviews r
      LEFT JOIN events e ON r.event_id = e.id
      LEFT JOIN users u ON e.talent_id = u.id
      WHERE 1=1 ${dateFilter}
      GROUP BY u.id, u.first_name, u.last_name, u.avatar_url
      HAVING COUNT(r.id) >= 3
      ORDER BY average_rating DESC, review_count DESC
      LIMIT 10
    `;

    // Get review trends
    const trendsQuery = `
      SELECT 
        DATE_TRUNC('month', r.created_at) as month,
        COUNT(*) as review_count,
        AVG(rating) as average_rating
      FROM reviews r
      WHERE r.created_at >= NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', r.created_at)
      ORDER BY month DESC
    `;

    const [statsResult, topTalentsResult, trendsResult] = await Promise.all([
      query(statsQuery),
      query(topTalentsQuery),
      query(trendsQuery)
    ]);

    res.json({
      period,
      statistics: statsResult.rows[0],
      topTalents: topTalentsResult.rows,
      trends: trendsResult.rows
    });

  } catch (error) {
    console.error('Review analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch review analytics' });
  }
};

// Helper function to update talent's average rating
const updateTalentRating = async (talentId) => {
  try {
    const ratingQuery = `
      SELECT AVG(rating) as average_rating, COUNT(*) as review_count
      FROM reviews r
      LEFT JOIN events e ON r.event_id = e.id
      WHERE e.talent_id = $1
    `;
    
    const result = await query(ratingQuery, [talentId]);
    
    if (result.rows.length > 0) {
      const { average_rating, review_count } = result.rows[0];
      
      await query(
        'UPDATE users SET average_rating = $1, review_count = $2 WHERE id = $3',
        [average_rating || 0, review_count || 0, talentId]
      );
    }
  } catch (error) {
    console.error('Update talent rating error:', error);
  }
};

module.exports = {
  createReview,
  getEventReviews,
  getTalentReviews,
  getUserReviews,
  updateReview,
  deleteReview,
  getReviewAnalytics
};
