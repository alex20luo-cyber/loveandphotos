const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log error
  console.error('❌ Error:', err);

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    const message = 'Resource not found';
    error = { message, statusCode: 404 };
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const message = 'Duplicate field value entered';
    error = { message, statusCode: 400 };
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(val => val.message).join(', ');
    error = { message, statusCode: 400 };
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    const message = 'Invalid token';
    error = { message, statusCode: 401 };
  }

  if (err.name === 'TokenExpiredError') {
    const message = 'Token expired';
    error = { message, statusCode: 401 };
  }

  // PostgreSQL errors
  if (err.code === '23505') { // Unique violation
    const message = 'Duplicate entry. This record already exists.';
    error = { message, statusCode: 409 };
  }

  if (err.code === '23503') { // Foreign key violation
    const message = 'Referenced record does not exist.';
    error = { message, statusCode: 400 };
  }

  if (err.code === '23502') { // Not null violation
    const message = 'Required field is missing.';
    error = { message, statusCode: 400 };
  }

  if (err.code === '22P02') { // Invalid input syntax
    const message = 'Invalid input format.';
    error = { message, statusCode: 400 };
  }

  // Multer errors (file upload)
  if (err.code === 'LIMIT_FILE_SIZE') {
    const message = 'File too large';
    error = { message, statusCode: 413 };
  }

  if (err.code === 'LIMIT_FILE_COUNT') {
    const message = 'Too many files';
    error = { message, statusCode: 413 };
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    const message = 'Unexpected file field';
    error = { message, statusCode: 400 };
  }

  // Stripe errors
  if (err.type === 'StripeCardError') {
    const message = err.message || 'Card error';
    error = { message, statusCode: 400 };
  }

  if (err.type === 'StripeRateLimitError') {
    const message = 'Too many requests to Stripe';
    error = { message, statusCode: 429 };
  }

  if (err.type === 'StripeInvalidRequestError') {
    const message = err.message || 'Invalid request to Stripe';
    error = { message, statusCode: 400 };
  }

  if (err.type === 'StripeAPIError') {
    const message = 'Stripe API error';
    error = { message, statusCode: 502 };
  }

  if (err.type === 'StripeConnectionError') {
    const message = 'Stripe connection error';
    error = { message, statusCode: 502 };
  }

  if (err.type === 'StripeAuthenticationError') {
    const message = 'Stripe authentication error';
    error = { message, statusCode: 502 };
  }

  // Default error response
  const statusCode = error.statusCode || 500;
  const message = error.message || 'Internal Server Error';

  // Don't leak error details in production
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  res.status(statusCode).json({
    success: false,
    message,
    errors: isDevelopment ? [err.stack] : [],
    ...(isDevelopment && { stack: err.stack })
  });
};

module.exports = errorHandler;
