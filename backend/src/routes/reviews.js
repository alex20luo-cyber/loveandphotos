const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { authenticateToken } = require('../middleware/auth');
const { validateBody, validateParams } = require('../middleware/validation');
const Joi = require('joi');

// Validation schemas
const createReviewSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  comment: Joi.string().max(1000).optional(),
  categories: Joi.object({
    quality: Joi.number().integer().min(1).max(5).optional(),
    communication: Joi.number().integer().min(1).max(5).optional(),
    punctuality: Joi.number().integer().min(1).max(5).optional(),
    value: Joi.number().integer().min(1).max(5).optional(),
    overall: Joi.number().integer().min(1).max(5).optional()
  }).optional()
});

const updateReviewSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).optional(),
  comment: Joi.string().max(1000).optional(),
  categories: Joi.object({
    quality: Joi.number().integer().min(1).max(5).optional(),
    communication: Joi.number().integer().min(1).max(5).optional(),
    punctuality: Joi.number().integer().min(1).max(5).optional(),
    value: Joi.number().integer().min(1).max(5).optional(),
    overall: Joi.number().integer().min(1).max(5).optional()
  }).optional()
});

const eventIdSchema = Joi.object({
  eventId: Joi.string().uuid().required()
});

const talentIdSchema = Joi.object({
  talentId: Joi.string().uuid().required()
});

const reviewIdSchema = Joi.object({
  reviewId: Joi.string().uuid().required()
});

// Review routes
router.post('/events/:eventId',
  authenticateToken,
  validateParams(eventIdSchema),
  validateBody(createReviewSchema),
  reviewController.createReview
);

router.get('/events/:eventId',
  authenticateToken,
  validateParams(eventIdSchema),
  reviewController.getEventReviews
);

router.get('/talents/:talentId',
  authenticateToken,
  validateParams(talentIdSchema),
  reviewController.getTalentReviews
);

router.get('/my-reviews',
  authenticateToken,
  reviewController.getUserReviews
);

router.put('/:reviewId',
  authenticateToken,
  validateParams(reviewIdSchema),
  validateBody(updateReviewSchema),
  reviewController.updateReview
);

router.delete('/:reviewId',
  authenticateToken,
  validateParams(reviewIdSchema),
  reviewController.deleteReview
);

router.get('/admin/analytics',
  authenticateToken,
  reviewController.getReviewAnalytics
);

module.exports = router;
