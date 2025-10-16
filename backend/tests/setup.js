const { Pool } = require('pg');

// Test database configuration
const testDbConfig = {
  host: process.env.TEST_DB_HOST || 'localhost',
  port: process.env.TEST_DB_PORT || 5432,
  database: process.env.TEST_DB_NAME || 'loveandphotos_test',
  user: process.env.TEST_DB_USER || 'postgres',
  password: process.env.TEST_DB_PASSWORD || 'password',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
};

// Create test database pool
const testPool = new Pool(testDbConfig);

// Mock Redis for testing
const mockRedis = {
  set: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  expire: jest.fn(),
  on: jest.fn(),
  connect: jest.fn(),
};

// Mock Socket.IO for testing
const mockSocketIO = {
  emit: jest.fn(),
  to: jest.fn().mockReturnThis(),
};

// Mock Stripe for testing
const mockStripe = {
  paymentIntents: {
    create: jest.fn(),
  },
  webhooks: {
    constructEvent: jest.fn(),
  },
};

// Mock AWS SDK for testing
const mockAWS = {
  S3: jest.fn(() => ({
    upload: jest.fn(),
    deleteObject: jest.fn(),
  })),
};

// Mock Nodemailer for testing
const mockNodemailer = {
  createTransport: jest.fn(() => ({
    sendMail: jest.fn(),
  })),
};

// Global test setup
beforeAll(async () => {
  // Set test environment variables
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  process.env.STRIPE_SECRET_KEY = 'sk_test_mock';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_mock';
  
  // Mock external services
  jest.mock('redis', () => mockRedis);
  jest.mock('socket.io', () => mockSocketIO);
  jest.mock('stripe', () => jest.fn(() => mockStripe));
  jest.mock('aws-sdk', () => mockAWS);
  jest.mock('nodemailer', () => mockNodemailer);
  
  // Connect to test database
  try {
    await testPool.connect();
    console.log('Connected to test database');
  } catch (error) {
    console.error('Failed to connect to test database:', error);
  }
});

// Clean up after each test
afterEach(async () => {
  // Clear all mocks
  jest.clearAllMocks();
  
  // Clean up test database
  try {
    await testPool.query('TRUNCATE TABLE messages, events, users, payments, reviews, notifications RESTART IDENTITY CASCADE');
  } catch (error) {
    console.error('Failed to clean up test database:', error);
  }
});

// Global test cleanup
afterAll(async () => {
  // Close database connection
  await testPool.end();
  console.log('Disconnected from test database');
});

// Export test utilities
global.testPool = testPool;
global.mockRedis = mockRedis;
global.mockSocketIO = mockSocketIO;
global.mockStripe = mockStripe;
global.mockAWS = mockAWS;
global.mockNodemailer = mockNodemailer;

// Test data factories
global.createTestUser = async (userData = {}) => {
  const defaultUser = {
    id: 'test-user-id',
    email: 'test@example.com',
    password_hash: 'hashed-password',
    first_name: 'Test',
    last_name: 'User',
    role: 'client',
    ...userData
  };
  
  const query = `
    INSERT INTO users (id, email, password_hash, first_name, last_name, role, created_at)
    VALUES ($1, $2, $3, $4, $5, $6, NOW())
    RETURNING *
  `;
  
  const result = await testPool.query(query, [
    defaultUser.id,
    defaultUser.email,
    defaultUser.password_hash,
    defaultUser.first_name,
    defaultUser.last_name,
    defaultUser.role
  ]);
  
  return result.rows[0];
};

global.createTestEvent = async (eventData = {}) => {
  const defaultEvent = {
    id: 'test-event-id',
    client_id: 'test-user-id',
    talent_id: 'test-talent-id',
    event_type: 'Wedding',
    event_date: new Date(Date.now() + 86400000), // Tomorrow
    location: 'Test Location',
    duration_hours: 8,
    base_price: 2000,
    travel_fees: 100,
    status: 'pending',
    ...eventData
  };
  
  const query = `
    INSERT INTO events (id, client_id, talent_id, event_type, event_date, location, 
                       duration_hours, base_price, travel_fees, status, created_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
    RETURNING *
  `;
  
  const result = await testPool.query(query, [
    defaultEvent.id,
    defaultEvent.client_id,
    defaultEvent.talent_id,
    defaultEvent.event_type,
    defaultEvent.event_date,
    defaultEvent.location,
    defaultEvent.duration_hours,
    defaultEvent.base_price,
    defaultEvent.travel_fees,
    defaultEvent.status
  ]);
  
  return result.rows[0];
};

global.createTestMessage = async (messageData = {}) => {
  const defaultMessage = {
    id: 'test-message-id',
    event_id: 'test-event-id',
    sender_id: 'test-user-id',
    content: 'Test message',
    message_type: 'text',
    ...messageData
  };
  
  const query = `
    INSERT INTO messages (id, event_id, sender_id, content, message_type, created_at)
    VALUES ($1, $2, $3, $4, $5, NOW())
    RETURNING *
  `;
  
  const result = await testPool.query(query, [
    defaultMessage.id,
    defaultMessage.event_id,
    defaultMessage.sender_id,
    defaultMessage.content,
    defaultMessage.message_type
  ]);
  
  return result.rows[0];
};
