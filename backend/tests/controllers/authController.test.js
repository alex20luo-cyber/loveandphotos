const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

// Mock the database module
jest.mock('../../src/config/database', () => ({
  query: jest.fn(),
  transaction: jest.fn(),
}));

// Mock the Redis module
jest.mock('../../src/config/redis', () => ({
  setCache: jest.fn(),
  getCache: jest.fn(),
  deleteCache: jest.fn(),
}));

// Mock the email service
jest.mock('../../src/services/emailService', () => ({
  sendEmail: jest.fn(),
}));

const { query } = require('../../src/config/database');
const { setCache, getCache, deleteCache } = require('../../src/config/redis');
const { sendEmail } = require('../../src/services/emailService');

describe('Auth Controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/v1/auth/register', () => {
    it('should register a new user successfully', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
        role: 'client'
      };

      // Mock database responses
      query.mockResolvedValueOnce({ rows: [] }); // Check if user exists
      query.mockResolvedValueOnce({ 
        rows: [{ 
          id: 'user-id',
          email: userData.email,
          first_name: userData.firstName,
          last_name: userData.lastName,
          role: userData.role
        }] 
      }); // Insert user

      // Mock external services
      setCache.mockResolvedValue();
      sendEmail.mockResolvedValue();

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send(userData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.user.email).toBe(userData.email);
      expect(response.body.user.password_hash).toBeUndefined();
      expect(setCache).toHaveBeenCalled();
      expect(sendEmail).toHaveBeenCalled();
    });

    it('should return error if user already exists', async () => {
      const userData = {
        email: 'existing@example.com',
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe'
      };

      query.mockResolvedValueOnce({ rows: [{ id: 'existing-user' }] });

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send(userData)
        .expect(400);

      expect(response.body.error).toBe('User already exists');
    });

    it('should return error for invalid input', async () => {
      const invalidData = {
        email: 'invalid-email',
        password: '123',
        firstName: '',
        lastName: 'Doe'
      };

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send(invalidData)
        .expect(400);

      expect(response.body.error).toBeDefined();
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('should login user successfully', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'password123'
      };

      const hashedPassword = await bcrypt.hash(loginData.password, 10);
      const mockUser = {
        id: 'user-id',
        email: loginData.email,
        password_hash: hashedPassword,
        first_name: 'John',
        last_name: 'Doe',
        role: 'client'
      };

      query.mockResolvedValueOnce({ rows: [mockUser] });
      setCache.mockResolvedValue();

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send(loginData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.accessToken).toBeDefined();
      expect(response.body.refreshToken).toBeDefined();
      expect(response.body.user.password_hash).toBeUndefined();
    });

    it('should return error for invalid credentials', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'wrongpassword'
      };

      const hashedPassword = await bcrypt.hash('correctpassword', 10);
      const mockUser = {
        id: 'user-id',
        email: loginData.email,
        password_hash: hashedPassword,
        first_name: 'John',
        last_name: 'Doe',
        role: 'client'
      };

      query.mockResolvedValueOnce({ rows: [mockUser] });

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body.error).toBe('Invalid credentials');
    });

    it('should return error for non-existent user', async () => {
      const loginData = {
        email: 'nonexistent@example.com',
        password: 'password123'
      };

      query.mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body.error).toBe('Invalid credentials');
    });
  });

  describe('POST /api/v1/auth/refresh-token', () => {
    it('should refresh token successfully', async () => {
      const userId = 'user-id';
      const refreshToken = jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

      const mockUser = {
        id: userId,
        email: 'test@example.com',
        first_name: 'John',
        last_name: 'Doe',
        role: 'client'
      };

      getCache.mockResolvedValueOnce(refreshToken);
      query.mockResolvedValueOnce({ rows: [mockUser] });
      setCache.mockResolvedValue();

      const response = await request(app)
        .post('/api/v1/auth/refresh-token')
        .send({ refreshToken })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.accessToken).toBeDefined();
      expect(response.body.refreshToken).toBeDefined();
    });

    it('should return error for invalid refresh token', async () => {
      const invalidToken = 'invalid-refresh-token';

      getCache.mockResolvedValueOnce(null);

      const response = await request(app)
        .post('/api/v1/auth/refresh-token')
        .send({ refreshToken: invalidToken })
        .expect(401);

      expect(response.body.error).toBe('Invalid refresh token');
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should logout user successfully', async () => {
      const refreshToken = 'valid-refresh-token';

      const response = await request(app)
        .post('/api/v1/auth/logout')
        .send({ refreshToken })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(deleteCache).toHaveBeenCalledWith(`refresh_token:${refreshToken}`);
    });
  });
});
