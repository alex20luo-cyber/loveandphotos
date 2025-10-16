const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { authenticateToken } = require('../middleware/auth');
const { validateBody, validateParams } = require('../middleware/validation');
const Joi = require('joi');

// Validation schemas
const createPaymentSchema = Joi.object({
  paymentMethodId: Joi.string().required()
});

const refundSchema = Joi.object({
  reason: Joi.string().required().min(10).max(500)
});

const paymentIdSchema = Joi.object({
  paymentId: Joi.string().uuid().required()
});

const eventIdSchema = Joi.object({
  eventId: Joi.string().uuid().required()
});

// Payment routes
router.post('/events/:eventId/create-intent', 
  authenticateToken,
  validateParams(eventIdSchema),
  validateBody(createPaymentSchema),
  paymentController.createPaymentIntent
);

router.get('/history',
  authenticateToken,
  paymentController.getPaymentHistory
);

router.get('/:paymentId',
  authenticateToken,
  validateParams(paymentIdSchema),
  paymentController.getPaymentDetails
);

router.post('/:paymentId/refund',
  authenticateToken,
  validateParams(paymentIdSchema),
  validateBody(refundSchema),
  paymentController.requestRefund
);

router.get('/admin/analytics',
  authenticateToken,
  paymentController.getPaymentAnalytics
);

module.exports = router;
