const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query, transaction } = require('../config/database');
const { setCache, deleteCache, getCache } = require('../config/redis');
const { sendEmail } = require('../services/emailService');

// Generate JWT tokens
const generateTokens = (userId, role) => {
  const accessToken = jwt.sign(
    { userId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );

  const refreshToken = jwt.sign(
    { userId, role, type: 'refresh' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );

  return { accessToken, refreshToken };
};

// Register new user
const register = async (req, res) => {
  try {
    const { email, password, firstName, lastName, phone, role } = req.body;

    // Check if user already exists
    const existingUser = await query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'User already exists',
        errors: ['Email address is already registered']
      });
    }

    // Hash password
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user in transaction
    const result = await transaction(async (client) => {
      // Insert user
      const userResult = await client.query(
        `INSERT INTO users (email, password_hash, first_name, last_name, phone, role, ip_address)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, email, first_name, last_name, role, created_at`,
        [email, passwordHash, firstName, lastName, phone, role, req.ip]
      );

      const user = userResult.rows[0];

      // Create talent profile if user is photographer or videographer
      if (role === 'photographer' || role === 'videographer') {
        await client.query(
          `INSERT INTO talent_profiles (user_id, business_name, years_experience, service_areas)
           VALUES ($1, $2, $3, $4)`,
          [user.id, `${firstName} ${lastName} Photography`, 0, []]
        );
      }

      return user;
    });

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(result.id, result.role);

    // Store refresh token in Redis
    await setCache(`refresh_token:${result.id}`, refreshToken, 7 * 24 * 60 * 60); // 7 days

    // Send welcome email
    try {
      await sendEmail({
        to: email,
        subject: 'Welcome to Love and Photos!',
        template: 'welcome',
        data: {
          firstName,
          role: role === 'client' ? 'Client' : 'Talent'
        }
      });
    } catch (emailError) {
      console.error('❌ Welcome email failed:', emailError);
      // Don't fail registration if email fails
    }

    // Log registration
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent)
       VALUES ($1, 'user_registered', 'user', $2, $3, $4)`,
      [result.id, result.id, req.ip, req.get('User-Agent')]
    );

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: {
          id: result.id,
          email: result.email,
          firstName: result.first_name,
          lastName: result.last_name,
          role: result.role,
          createdAt: result.created_at
        },
        tokens: {
          accessToken,
          refreshToken
        }
      }
    });

  } catch (error) {
    console.error('❌ Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      errors: ['Internal server error']
    });
  }
};

// Login user
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user
    const userResult = await query(
      `SELECT id, email, password_hash, first_name, last_name, role, is_active, is_blacklisted, last_login
       FROM users WHERE email = $1`,
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
        errors: ['Email or password is incorrect']
      });
    }

    const user = userResult.rows[0];

    // Check if account is active
    if (!user.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Account deactivated',
        errors: ['Your account has been deactivated. Please contact support.']
      });
    }

    // Check if account is blacklisted
    if (user.is_blacklisted) {
      return res.status(403).json({
        success: false,
        message: 'Account blacklisted',
        errors: ['Your account has been blacklisted. Please contact support.']
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
        errors: ['Email or password is incorrect']
      });
    }

    // Update last login
    await query(
      'UPDATE users SET last_login = CURRENT_TIMESTAMP, ip_address = $1 WHERE id = $2',
      [req.ip, user.id]
    );

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(user.id, user.role);

    // Store refresh token in Redis
    await setCache(`refresh_token:${user.id}`, refreshToken, 7 * 24 * 60 * 60); // 7 days

    // Log login
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent)
       VALUES ($1, 'user_login', 'user', $2, $3, $4)`,
      [user.id, user.id, req.ip, req.get('User-Agent')]
    );

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role,
          lastLogin: user.last_login
        },
        tokens: {
          accessToken,
          refreshToken
        }
      }
    });

  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      errors: ['Internal server error']
    });
  }
};

// Refresh token
const refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token required',
        errors: ['No refresh token provided']
      });
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
    
    if (decoded.type !== 'refresh') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token type',
        errors: ['Token is not a refresh token']
      });
    }

    // Check if refresh token exists in Redis
    const storedToken = await getCache(`refresh_token:${decoded.userId}`);
    if (!storedToken || storedToken !== refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
        errors: ['Refresh token not found or expired']
      });
    }

    // Get user info
    const userResult = await query(
      'SELECT id, role, is_active, is_blacklisted FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
        errors: ['User associated with token not found']
      });
    }

    const user = userResult.rows[0];

    if (!user.is_active || user.is_blacklisted) {
      // Delete refresh token
      await deleteCache(`refresh_token:${user.id}`);
      return res.status(401).json({
        success: false,
        message: 'Account deactivated or blacklisted',
        errors: ['Account is no longer active']
      });
    }

    // Generate new tokens
    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user.id, user.role);

    // Update refresh token in Redis
    await setCache(`refresh_token:${user.id}`, newRefreshToken, 7 * 24 * 60 * 60);

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        tokens: {
          accessToken,
          refreshToken: newRefreshToken
        }
      }
    });

  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
        errors: ['Token is invalid or expired']
      });
    }

    console.error('❌ Token refresh error:', error);
    res.status(500).json({
      success: false,
      message: 'Token refresh failed',
      errors: ['Internal server error']
    });
  }
};

// Logout user
const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    const userId = req.user.id;

    // Delete refresh token from Redis
    if (refreshToken) {
      await deleteCache(`refresh_token:${userId}`);
    }

    // Log logout
    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, user_agent)
       VALUES ($1, 'user_logout', 'user', $2, $3, $4)`,
      [userId, userId, req.ip, req.get('User-Agent')]
    );

    res.json({
      success: true,
      message: 'Logout successful'
    });

  } catch (error) {
    console.error('❌ Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Logout failed',
      errors: ['Internal server error']
    });
  }
};

// Get current user profile
const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const userResult = await query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.role, u.profile_image_url, 
              u.bio, u.location_city, u.location_state, u.location_zip, u.created_at, u.last_login,
              tp.business_name, tp.years_experience, tp.portfolio_url, tp.instagram_handle, 
              tp.website_url, tp.pricing_starting_at, tp.service_areas, tp.has_drone, 
              tp.gear_list, tp.specialties, tp.languages, tp.insurance_verified, 
              tp.background_check_verified, tp.average_rating, tp.total_reviews, tp.total_bookings
       FROM users u
       LEFT JOIN talent_profiles tp ON u.id = tp.user_id
       WHERE u.id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        errors: ['User profile not found']
      });
    }

    const user = userResult.rows[0];

    res.json({
      success: true,
      message: 'Profile retrieved successfully',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          phone: user.phone,
          role: user.role,
          profileImageUrl: user.profile_image_url,
          bio: user.bio,
          location: {
            city: user.location_city,
            state: user.location_state,
            zip: user.location_zip
          },
          createdAt: user.created_at,
          lastLogin: user.last_login,
          talentProfile: user.role === 'photographer' || user.role === 'videographer' ? {
            businessName: user.business_name,
            yearsExperience: user.years_experience,
            portfolioUrl: user.portfolio_url,
            instagramHandle: user.instagram_handle,
            websiteUrl: user.website_url,
            pricingStartingAt: user.pricing_starting_at,
            serviceAreas: user.service_areas,
            hasDrone: user.has_drone,
            gearList: user.gear_list,
            specialties: user.specialties,
            languages: user.languages,
            insuranceVerified: user.insurance_verified,
            backgroundCheckVerified: user.background_check_verified,
            averageRating: user.average_rating,
            totalReviews: user.total_reviews,
            totalBookings: user.total_bookings
          } : null
        }
      }
    });

  } catch (error) {
    console.error('❌ Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve profile',
      errors: ['Internal server error']
    });
  }
};

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  getProfile
};
