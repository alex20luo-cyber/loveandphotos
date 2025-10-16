const { v4: uuidv4 } = require('uuid');
const { query, transaction } = require('../config/database');
const { createNotification } = require('../services/notificationService');
const { sendEmail } = require('../services/emailService');
const { emitToUser } = require('../config/socketio');

// Initialize Stripe
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Create payment intent for an event
const createPaymentIntent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { paymentMethodId } = req.body;
    const userId = req.user.id;

    // Get event details with pricing
    const eventQuery = `
      SELECT e.*, u.first_name, u.last_name, u.email as client_email,
             t.first_name as talent_first_name, t.last_name as talent_last_name, t.email as talent_email
      FROM events e
      LEFT JOIN users u ON e.client_id = u.id
      LEFT JOIN users t ON e.talent_id = t.id
      WHERE e.id = $1 AND (e.client_id = $2 OR e.talent_id = $2)
    `;
    const eventResult = await query(eventQuery, [eventId, userId]);
    
    if (eventResult.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found or access denied' });
    }

    const event = eventResult.rows[0];
    
    // Check if event is confirmed
    if (event.status !== 'confirmed') {
      return res.status(400).json({ error: 'Event must be confirmed before payment' });
    }

    // Check if already paid
    const existingPaymentQuery = `
      SELECT id, status FROM payments 
      WHERE event_id = $1 AND status IN ('completed', 'pending')
    `;
    const existingPayment = await query(existingPaymentQuery, [eventId]);
    
    if (existingPayment.rows.length > 0) {
      return res.status(400).json({ error: 'Payment already exists for this event' });
    }

    // Calculate total amount (base price + travel fees + taxes)
    const baseAmount = event.base_price || 0;
    const travelFees = event.travel_fees || 0;
    const taxRate = 0.1; // 10% tax
    const taxAmount = Math.round((baseAmount + travelFees) * taxRate);
    const totalAmount = baseAmount + travelFees + taxAmount;

    if (totalAmount <= 0) {
      return res.status(400).json({ error: 'Invalid payment amount' });
    }

    // Create Stripe payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: totalAmount * 100, // Convert to cents
      currency: 'usd',
      payment_method: paymentMethodId,
      confirmation_method: 'manual',
      confirm: true,
      metadata: {
        eventId: eventId,
        userId: userId,
        eventType: event.event_type
      },
      description: `Payment for ${event.event_type} - ${event.event_date}`,
      receipt_email: event.client_email
    });

    // Save payment record
    const paymentId = uuidv4();
    const paymentInsertQuery = `
      INSERT INTO payments (id, event_id, user_id, amount, currency, status, 
                           stripe_payment_intent_id, payment_method, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      RETURNING *
    `;
    const paymentResult = await query(paymentInsertQuery, [
      paymentId,
      eventId,
      userId,
      totalAmount,
      'usd',
      'pending',
      paymentIntent.id,
      'stripe'
    ]);

    // Send confirmation email
    await sendEmail({
      to: event.client_email,
      subject: 'Payment Confirmation - Love and Photos',
      template: 'paymentConfirmation',
      data: {
        clientName: `${event.first_name} ${event.last_name}`,
        eventType: event.event_type,
        eventDate: event.event_date,
        amount: totalAmount,
        paymentId: paymentId
      }
    });

    // Create notification for talent
    await createNotification({
      userId: event.talent_id,
      type: 'payment_received',
      title: 'Payment Received',
      message: `Payment of $${totalAmount} received for ${event.event_type}`,
      metadata: { eventId, paymentId }
    });

    res.json({
      success: true,
      payment: paymentResult.rows[0],
      clientSecret: paymentIntent.client_secret,
      status: paymentIntent.status
    });

  } catch (error) {
    console.error('Payment creation error:', error);
    res.status(500).json({ 
      error: 'Failed to create payment', 
      details: error.message 
    });
  }
};

// Get payment history for a user
const getPaymentHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const paymentsQuery = `
      SELECT p.*, e.event_type, e.event_date, e.location,
             u.first_name, u.last_name
      FROM payments p
      LEFT JOIN events e ON p.event_id = e.id
      LEFT JOIN users u ON e.talent_id = u.id
      WHERE p.user_id = $1
      ORDER BY p.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const countQuery = `
      SELECT COUNT(*) as total FROM payments WHERE user_id = $1
    `;

    const [paymentsResult, countResult] = await Promise.all([
      query(paymentsQuery, [userId, limit, offset]),
      query(countQuery, [userId])
    ]);

    const total = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(total / limit);

    res.json({
      payments: paymentsResult.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages
      }
    });

  } catch (error) {
    console.error('Payment history error:', error);
    res.status(500).json({ error: 'Failed to fetch payment history' });
  }
};

// Get payment details
const getPaymentDetails = async (req, res) => {
  try {
    const { paymentId } = req.params;
    const userId = req.user.id;

    const paymentQuery = `
      SELECT p.*, e.event_type, e.event_date, e.location, e.base_price, e.travel_fees,
             c.first_name as client_first_name, c.last_name as client_last_name,
             t.first_name as talent_first_name, t.last_name as talent_last_name
      FROM payments p
      LEFT JOIN events e ON p.event_id = e.id
      LEFT JOIN users c ON e.client_id = c.id
      LEFT JOIN users t ON e.talent_id = t.id
      WHERE p.id = $1 AND (p.user_id = $2 OR e.client_id = $2 OR e.talent_id = $2)
    `;

    const result = await query(paymentQuery, [paymentId, userId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    res.json({ payment: result.rows[0] });

  } catch (error) {
    console.error('Payment details error:', error);
    res.status(500).json({ error: 'Failed to fetch payment details' });
  }
};

// Request refund
const requestRefund = async (req, res) => {
  try {
    const { paymentId } = req.params;
    const { reason } = req.body;
    const userId = req.user.id;

    // Get payment details
    const paymentQuery = `
      SELECT p.*, e.event_type, e.event_date
      FROM payments p
      LEFT JOIN events e ON p.event_id = e.id
      WHERE p.id = $1 AND p.user_id = $2
    `;
    const result = await query(paymentQuery, [paymentId, userId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    const payment = result.rows[0];

    // Check if payment is eligible for refund
    if (payment.status !== 'completed') {
      return res.status(400).json({ error: 'Only completed payments can be refunded' });
    }

    // Create refund request
    const refundId = uuidv4();
    const refundQuery = `
      INSERT INTO refunds (id, payment_id, user_id, amount, reason, status, created_at)
      VALUES ($1, $2, $3, $4, $5, 'pending', NOW())
      RETURNING *
    `;

    const refundResult = await query(refundQuery, [
      refundId,
      paymentId,
      userId,
      payment.amount,
      reason
    ]);

    // Notify admin about refund request
    await createNotification({
      userId: 'admin', // This would be the admin user ID
      type: 'refund_request',
      title: 'Refund Request',
      message: `Refund request for $${payment.amount} - ${payment.event_type}`,
      metadata: { paymentId, refundId, reason }
    });

    res.json({
      success: true,
      refund: refundResult.rows[0]
    });

  } catch (error) {
    console.error('Refund request error:', error);
    res.status(500).json({ error: 'Failed to request refund' });
  }
};

// Get payment analytics for admin
const getPaymentAnalytics = async (req, res) => {
  try {
    const { period = '30d' } = req.query;
    
    // Calculate date range based on period
    let dateFilter = '';
    const now = new Date();
    
    switch (period) {
      case '7d':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        dateFilter = `AND p.created_at >= '${weekAgo.toISOString()}'`;
        break;
      case '30d':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        dateFilter = `AND p.created_at >= '${monthAgo.toISOString()}'`;
        break;
      case '90d':
        const quarterAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        dateFilter = `AND p.created_at >= '${quarterAgo.toISOString()}'`;
        break;
    }

    // Get payment statistics
    const statsQuery = `
      SELECT 
        COUNT(*) as total_payments,
        SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_revenue,
        AVG(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as avg_payment,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_payments,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_payments,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_payments
      FROM payments p
      WHERE 1=1 ${dateFilter}
    `;

    // Get payment trends by day
    const trendsQuery = `
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as payment_count,
        SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as daily_revenue
      FROM payments
      WHERE 1=1 ${dateFilter}
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `;

    // Get top event types by revenue
    const eventTypesQuery = `
      SELECT 
        e.event_type,
        COUNT(*) as payment_count,
        SUM(CASE WHEN p.status = 'completed' THEN p.amount ELSE 0 END) as total_revenue
      FROM payments p
      LEFT JOIN events e ON p.event_id = e.id
      WHERE 1=1 ${dateFilter}
      GROUP BY e.event_type
      ORDER BY total_revenue DESC
      LIMIT 10
    `;

    const [statsResult, trendsResult, eventTypesResult] = await Promise.all([
      query(statsQuery),
      query(trendsQuery),
      query(eventTypesQuery)
    ]);

    res.json({
      period,
      statistics: statsResult.rows[0],
      trends: trendsResult.rows,
      topEventTypes: eventTypesResult.rows
    });

  } catch (error) {
    console.error('Payment analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch payment analytics' });
  }
};

module.exports = {
  createPaymentIntent,
  getPaymentHistory,
  getPaymentDetails,
  requestRefund,
  getPaymentAnalytics
};
