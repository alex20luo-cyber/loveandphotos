const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const { getCache } = require('../config/redis');

// Verify JWT token
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required',
        errors: ['No token provided']
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if user exists and is active
    const userResult = await query(
      'SELECT id, email, role, is_active, is_blacklisted FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
        errors: ['User not found']
      });
    }

    const user = userResult.rows[0];

    if (!user.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Account deactivated',
        errors: ['User account is deactivated']
      });
    }

    if (user.is_blacklisted) {
      return res.status(403).json({
        success: false,
        message: 'Account blacklisted',
        errors: ['User account is blacklisted']
      });
    }

    // Add user info to request
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role
    };

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
        errors: ['Token is malformed']
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired',
        errors: ['Access token has expired']
      });
    }

    console.error('❌ Authentication error:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication failed',
      errors: ['Internal server error']
    });
  }
};

// Check if user has required role
const authorizeRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        errors: ['User not authenticated']
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
        errors: [`Access denied. Required roles: ${roles.join(', ')}`]
      });
    }

    next();
  };
};

// Check if user is admin or coordinator
const authorizeAdmin = authorizeRole('admin', 'coordinator');

// Check if user is talent (photographer or videographer)
const authorizeTalent = authorizeRole('photographer', 'videographer');

// Check if user owns the resource or is admin
const authorizeResourceOwner = (resourceUserIdField = 'user_id') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        errors: ['User not authenticated']
      });
    }

    // Admin can access any resource
    if (req.user.role === 'admin' || req.user.role === 'coordinator') {
      return next();
    }

    // Check if user owns the resource
    const resourceUserId = req.params[resourceUserIdField] || req.body[resourceUserIdField];
    
    if (resourceUserId && resourceUserId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
        errors: ['You can only access your own resources']
      });
    }

    next();
  };
};

// Optional authentication (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      const userResult = await query(
        'SELECT id, email, role, is_active, is_blacklisted FROM users WHERE id = $1',
        [decoded.userId]
      );

      if (userResult.rows.length > 0) {
        const user = userResult.rows[0];
        if (user.is_active && !user.is_blacklisted) {
          req.user = {
            id: user.id,
            email: user.email,
            role: user.role
          };
        }
      }
    }

    next();
  } catch (error) {
    // Continue without authentication
    next();
  }
};

// Rate limiting per user
const rateLimitPerUser = (maxRequests = 100, windowMs = 15 * 60 * 1000) => {
  return async (req, res, next) => {
    if (!req.user) {
      return next();
    }

    const key = `rate_limit:user:${req.user.id}`;
    const current = await incrementRateLimit(key, Math.floor(windowMs / 1000), maxRequests);

    if (current > maxRequests) {
      return res.status(429).json({
        success: false,
        message: 'Rate limit exceeded',
        errors: [`Too many requests. Limit: ${maxRequests} per ${Math.floor(windowMs / 60000)} minutes`]
      });
    }

    // Add rate limit headers
    res.set({
      'X-RateLimit-Limit': maxRequests,
      'X-RateLimit-Remaining': Math.max(0, maxRequests - current),
      'X-RateLimit-Reset': new Date(Date.now() + windowMs).toISOString()
    });

    next();
  };
};

module.exports = {
  authenticateToken,
  authorizeRole,
  authorizeAdmin,
  authorizeTalent,
  authorizeResourceOwner,
  optionalAuth,
  rateLimitPerUser
};
