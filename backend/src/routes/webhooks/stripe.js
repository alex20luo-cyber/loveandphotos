const express = require('express');
const router = express.Router();
const { query } = require('../../config/database');
const { createNotification } = require('../../services/notificationService');
const { emitToUser } = require('../../config/socketio');

// Initialize Stripe
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Stripe webhook endpoint
router.post('/', express.raw({type: 'application/json'}), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {
      case 'payment_intent.succeeded':
        await handlePaymentSuccess(event.data.object);
        break;
      
      case 'payment_intent.payment_failed':
        await handlePaymentFailure(event.data.object);
        break;
      
      case 'payment_intent.canceled':
        await handlePaymentCanceled(event.data.object);
        break;
      
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
});

// Handle successful payment
async function handlePaymentSuccess(paymentIntent) {
  try {
    const { id: stripePaymentIntentId, metadata } = paymentIntent;
    const { eventId, userId } = metadata;

    // Update payment status in database
    const updateQuery = `
      UPDATE payments 
      SET status = 'completed', 
          completed_at = NOW(),
          stripe_payment_intent_id = $1
      WHERE stripe_payment_intent_id = $1
      RETURNING *
    `;

    const result = await query(updateQuery, [stripePaymentIntentId]);
    
    if (result.rows.length === 0) {
      console.error('Payment not found for successful payment intent:', stripePaymentIntentId);
      return;
    }

    const payment = result.rows[0];

    // Update event status to paid
    await query(
      'UPDATE events SET payment_status = $1 WHERE id = $2',
      ['paid', eventId]
    );

    // Create notifications
    await createNotification({
      userId: userId,
      type: 'payment_completed',
      title: 'Payment Successful',
      message: `Your payment of $${payment.amount} has been processed successfully`,
      metadata: { paymentId: payment.id, eventId }
    });

    // Get event details for talent notification
    const eventQuery = `
      SELECT e.*, u.first_name, u.last_name
      FROM events e
      LEFT JOIN users u ON e.talent_id = u.id
      WHERE e.id = $1
    `;
    const eventResult = await query(eventQuery, [eventId]);
    
    if (eventResult.rows.length > 0) {
      const event = eventResult.rows[0];
      
      await createNotification({
        userId: event.talent_id,
        type: 'payment_received',
        title: 'Payment Received',
        message: `Payment of $${payment.amount} received for ${event.event_type}`,
        metadata: { paymentId: payment.id, eventId }
      });

      // Send real-time notification
      emitToUser(event.talent_id, 'payment_received', {
        paymentId: payment.id,
        amount: payment.amount,
        eventType: event.event_type
      });
    }

    console.log('Payment success handled:', payment.id);

  } catch (error) {
    console.error('Error handling payment success:', error);
  }
}

// Handle failed payment
async function handlePaymentFailure(paymentIntent) {
  try {
    const { id: stripePaymentIntentId, metadata } = paymentIntent;
    const { eventId, userId } = metadata;

    // Update payment status in database
    const updateQuery = `
      UPDATE payments 
      SET status = 'failed', 
          failed_at = NOW()
      WHERE stripe_payment_intent_id = $1
      RETURNING *
    `;

    const result = await query(updateQuery, [stripePaymentIntentId]);
    
    if (result.rows.length === 0) {
      console.error('Payment not found for failed payment intent:', stripePaymentIntentId);
      return;
    }

    const payment = result.rows[0];

    // Create notification for user
    await createNotification({
      userId: userId,
      type: 'payment_failed',
      title: 'Payment Failed',
      message: `Your payment of $${payment.amount} failed. Please try again or contact support.`,
      metadata: { paymentId: payment.id, eventId }
    });

    console.log('Payment failure handled:', payment.id);

  } catch (error) {
    console.error('Error handling payment failure:', error);
  }
}

// Handle canceled payment
async function handlePaymentCanceled(paymentIntent) {
  try {
    const { id: stripePaymentIntentId, metadata } = paymentIntent;
    const { eventId, userId } = metadata;

    // Update payment status in database
    const updateQuery = `
      UPDATE payments 
      SET status = 'canceled', 
          canceled_at = NOW()
      WHERE stripe_payment_intent_id = $1
      RETURNING *
    `;

    const result = await query(updateQuery, [stripePaymentIntentId]);
    
    if (result.rows.length === 0) {
      console.error('Payment not found for canceled payment intent:', stripePaymentIntentId);
      return;
    }

    const payment = result.rows[0];

    // Create notification for user
    await createNotification({
      userId: userId,
      type: 'payment_canceled',
      title: 'Payment Canceled',
      message: `Your payment of $${payment.amount} was canceled`,
      metadata: { paymentId: payment.id, eventId }
    });

    console.log('Payment cancellation handled:', payment.id);

  } catch (error) {
    console.error('Error handling payment cancellation:', error);
  }
}

module.exports = router;
