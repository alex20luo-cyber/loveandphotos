const { body, param, query, validationResult } = require('express-validator');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(error => ({
        field: error.path,
        message: error.msg,
        value: error.value
      }))
    });
  }
  next();
};

// User registration validation
const validateUserRegistration = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('phone')
    .optional()
    .isMobilePhone()
    .withMessage('Please provide a valid phone number'),
  body('role')
    .isIn(['client', 'photographer', 'videographer'])
    .withMessage('Role must be client, photographer, or videographer'),
  handleValidationErrors
];

// User login validation
const validateUserLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors
];

// Event creation validation
const validateEventCreation = [
  body('eventType')
    .isIn(['wedding', 'engagement', 'portrait', 'corporate'])
    .withMessage('Event type must be wedding, engagement, portrait, or corporate'),
  body('weddingDate')
    .isISO8601()
    .withMessage('Wedding date must be a valid date')
    .custom((value) => {
      const weddingDate = new Date(value);
      const today = new Date();
      const minDate = new Date(today.getTime() + (10 * 24 * 60 * 60 * 1000)); // 10 days from now
      
      if (weddingDate < minDate) {
        throw new Error('Wedding date must be at least 10 days in the future');
      }
      return true;
    }),
  body('ceremonyTime')
    .optional()
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Ceremony time must be in HH:MM format'),
  body('receptionTime')
    .optional()
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Reception time must be in HH:MM format'),
  body('ceremonyVenueName')
    .trim()
    .isLength({ min: 2, max: 255 })
    .withMessage('Ceremony venue name must be between 2 and 255 characters'),
  body('ceremonyAddress')
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage('Ceremony address must be between 10 and 500 characters'),
  body('ceremonyCity')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Ceremony city must be between 2 and 100 characters'),
  body('ceremonyState')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Ceremony state must be between 2 and 50 characters'),
  body('ceremonyZip')
    .trim()
    .isLength({ min: 5, max: 10 })
    .withMessage('Ceremony zip code must be between 5 and 10 characters'),
  body('packageHours')
    .isInt({ min: 1, max: 24 })
    .withMessage('Package hours must be between 1 and 24'),
  body('packagePrice')
    .isFloat({ min: 0 })
    .withMessage('Package price must be a positive number'),
  body('shotList')
    .optional()
    .isArray()
    .withMessage('Shot list must be an array'),
  body('specialRequests')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Special requests must be less than 1000 characters'),
  handleValidationErrors
];

// Message validation
const validateMessage = [
  body('content')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Message content must be between 1 and 2000 characters'),
  body('messageType')
    .isIn(['text', 'image', 'file', 'system'])
    .withMessage('Message type must be text, image, file, or system'),
  handleValidationErrors
];

// Review validation
const validateReview = [
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),
  body('reviewText')
    .optional()
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Review text must be between 10 and 1000 characters'),
  body('weddingPhotoUrl')
    .optional()
    .isURL()
    .withMessage('Wedding photo must be a valid URL'),
  handleValidationErrors
];

// Payment validation
const validatePayment = [
  body('amount')
    .isFloat({ min: 0.01 })
    .withMessage('Amount must be greater than 0'),
  body('paymentType')
    .isIn(['booking', 'upgrade', 'tip', 'refund'])
    .withMessage('Payment type must be booking, upgrade, tip, or refund'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Description must be less than 255 characters'),
  handleValidationErrors
];

// UUID parameter validation
const validateUUID = (paramName) => [
  param(paramName)
    .isUUID()
    .withMessage(`${paramName} must be a valid UUID`),
  handleValidationErrors
];

// Pagination validation
const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('sort')
    .optional()
    .isIn(['created_at', 'updated_at', 'name', 'email', 'rating'])
    .withMessage('Invalid sort field'),
  query('order')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Order must be asc or desc'),
  handleValidationErrors
];

// File upload validation
const validateFileUpload = [
  body('filename')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Filename is required and must be less than 255 characters'),
  body('type')
    .isIn(['portfolio', 'contract', 'invoice', 'wedding_photo'])
    .withMessage('File type must be portfolio, contract, invoice, or wedding_photo'),
  handleValidationErrors
];

// Admin user management validation
const validateAdminUserUpdate = [
  body('isBlacklisted')
    .optional()
    .isBoolean()
    .withMessage('isBlacklisted must be a boolean'),
  body('blacklistReason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Blacklist reason must be less than 500 characters'),
  body('isLovePhotosChoice')
    .optional()
    .isBoolean()
    .withMessage('isLovePhotosChoice must be a boolean'),
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateUserRegistration,
  validateUserLogin,
  validateEventCreation,
  validateMessage,
  validateReview,
  validatePayment,
  validateUUID,
  validatePagination,
  validateFileUpload,
  validateAdminUserUpdate
};
