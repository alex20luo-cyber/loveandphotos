const request = require('supertest');
const app = require('../../src/app');
const bcrypt = require('bcryptjs');

describe('API Integration Tests', () => {
  let clientToken, talentToken, adminToken;
  let clientId, talentId, adminId;
  let eventId;

  beforeAll(async () => {
    // Create test users
    const clientPassword = await bcrypt.hash('password123', 10);
    const talentPassword = await bcrypt.hash('password123', 10);
    const adminPassword = await bcrypt.hash('password123', 10);

    // Create client user
    const clientResult = await global.createTestUser({
      id: 'client-test-id',
      email: 'client@test.com',
      password_hash: clientPassword,
      first_name: 'Client',
      last_name: 'User',
      role: 'client'
    });
    clientId = clientResult.id;

    // Create talent user
    const talentResult = await global.createTestUser({
      id: 'talent-test-id',
      email: 'talent@test.com',
      password_hash: talentPassword,
      first_name: 'Talent',
      last_name: 'User',
      role: 'talent'
    });
    talentId = talentResult.id;

    // Create admin user
    const adminResult = await global.createTestUser({
      id: 'admin-test-id',
      email: 'admin@test.com',
      password_hash: adminPassword,
      first_name: 'Admin',
      last_name: 'User',
      role: 'admin'
    });
    adminId = adminResult.id;

    // Login to get tokens
    const clientLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'client@test.com', password: 'password123' });
    clientToken = clientLogin.body.accessToken;

    const talentLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'talent@test.com', password: 'password123' });
    talentToken = talentLogin.body.accessToken;

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.com', password: 'password123' });
    adminToken = adminLogin.body.accessToken;
  });

  describe('Authentication Flow', () => {
    it('should complete full authentication flow', async () => {
      // Register new user
      const registerResponse = await request(app)
        .post('/api/v1/auth/register')
        .send({
          email: 'newuser@test.com',
          password: 'password123',
          firstName: 'New',
          lastName: 'User',
          role: 'client'
        })
        .expect(201);

      expect(registerResponse.body.success).toBe(true);

      // Login user
      const loginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'newuser@test.com',
          password: 'password123'
        })
        .expect(200);

      expect(loginResponse.body.accessToken).toBeDefined();
      expect(loginResponse.body.refreshToken).toBeDefined();

      // Refresh token
      const refreshResponse = await request(app)
        .post('/api/v1/auth/refresh-token')
        .send({
          refreshToken: loginResponse.body.refreshToken
        })
        .expect(200);

      expect(refreshResponse.body.accessToken).toBeDefined();

      // Logout
      const logoutResponse = await request(app)
        .post('/api/v1/auth/logout')
        .send({
          refreshToken: loginResponse.body.refreshToken
        })
        .expect(200);

      expect(logoutResponse.body.success).toBe(true);
    });
  });

  describe('Event Management Flow', () => {
    it('should complete full event management flow', async () => {
      // Create event
      const createEventResponse = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          client_id: clientId,
          talent_id: talentId,
          event_type: 'Wedding',
          event_date: new Date(Date.now() + 86400000).toISOString(),
          location: 'Test Venue',
          duration_hours: 8,
          base_price: 2000,
          travel_fees: 100
        })
        .expect(201);

      expect(createEventResponse.body.success).toBe(true);
      eventId = createEventResponse.body.event.id;

      // Get event details
      const getEventResponse = await request(app)
        .get(`/api/v1/events/${eventId}`)
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);

      expect(getEventResponse.body.event.id).toBe(eventId);

      // Confirm event
      const confirmEventResponse = await request(app)
        .post(`/api/v1/events/${eventId}/confirm`)
        .set('Authorization', `Bearer ${talentToken}`)
        .expect(200);

      expect(confirmEventResponse.body.success).toBe(true);

      // Update event
      const updateEventResponse = await request(app)
        .put(`/api/v1/events/${eventId}`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          notes: 'Updated event notes'
        })
        .expect(200);

      expect(updateEventResponse.body.success).toBe(true);
    });
  });

  describe('Messaging Flow', () => {
    it('should complete full messaging flow', async () => {
      // Send message
      const sendMessageResponse = await request(app)
        .post(`/api/v1/messages/events/${eventId}`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          content: 'Hello, looking forward to working with you!'
        })
        .expect(201);

      expect(sendMessageResponse.body.success).toBe(true);
      const messageId = sendMessageResponse.body.message.id;

      // Get messages
      const getMessagesResponse = await request(app)
        .get(`/api/v1/messages/events/${eventId}`)
        .set('Authorization', `Bearer ${talentToken}`)
        .expect(200);

      expect(getMessagesResponse.body.messages.length).toBeGreaterThan(0);

      // Mark message as read
      const markReadResponse = await request(app)
        .put(`/api/v1/messages/${messageId}/read`)
        .set('Authorization', `Bearer ${talentToken}`)
        .expect(200);

      expect(markReadResponse.body.success).toBe(true);

      // Get unread count
      const unreadCountResponse = await request(app)
        .get('/api/v1/messages/unread-count')
        .set('Authorization', `Bearer ${talentToken}`)
        .expect(200);

      expect(unreadCountResponse.body.unreadCount).toBeDefined();
    });
  });

  describe('Payment Flow', () => {
    it('should handle payment creation', async () => {
      // Create payment intent
      const paymentResponse = await request(app)
        .post(`/api/v1/payments/events/${eventId}/create-intent`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          paymentMethodId: 'pm_test_mock'
        })
        .expect(201);

      expect(paymentResponse.body.success).toBe(true);
      expect(paymentResponse.body.clientSecret).toBeDefined();

      // Get payment history
      const historyResponse = await request(app)
        .get('/api/v1/payments/history')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);

      expect(historyResponse.body.payments).toBeDefined();
    });
  });

  describe('Review Flow', () => {
    it('should complete review flow', async () => {
      // Update event status to completed for review
      await global.testPool.query(
        'UPDATE events SET status = $1 WHERE id = $2',
        ['completed', eventId]
      );

      // Create review
      const reviewResponse = await request(app)
        .post(`/api/v1/reviews/events/${eventId}`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          rating: 5,
          comment: 'Excellent service!',
          categories: {
            quality: 5,
            communication: 5,
            punctuality: 5,
            value: 5
          }
        })
        .expect(201);

      expect(reviewResponse.body.success).toBe(true);

      // Get event reviews
      const getReviewsResponse = await request(app)
        .get(`/api/v1/reviews/events/${eventId}`)
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);

      expect(getReviewsResponse.body.reviews.length).toBeGreaterThan(0);

      // Get talent reviews
      const talentReviewsResponse = await request(app)
        .get(`/api/v1/reviews/talents/${talentId}`)
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);

      expect(talentReviewsResponse.body.reviews).toBeDefined();
      expect(talentReviewsResponse.body.ratingSummary).toBeDefined();
    });
  });

  describe('Admin Functions', () => {
    it('should handle admin dashboard operations', async () => {
      // Get admin dashboard
      const dashboardResponse = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(dashboardResponse.body.statistics).toBeDefined();

      // Get users
      const usersResponse = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(usersResponse.body.users).toBeDefined();

      // Get analytics
      const analyticsResponse = await request(app)
        .get('/api/v1/admin/analytics')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(analyticsResponse.body.analytics).toBeDefined();
    });
  });

  describe('Error Handling', () => {
    it('should handle unauthorized access', async () => {
      await request(app)
        .get('/api/v1/events')
        .expect(401);
    });

    it('should handle invalid token', async () => {
      await request(app)
        .get('/api/v1/events')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('should handle missing required fields', async () => {
      await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({})
        .expect(400);
    });

    it('should handle non-existent resources', async () => {
      await request(app)
        .get('/api/v1/events/non-existent-id')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(404);
    });
  });
});
