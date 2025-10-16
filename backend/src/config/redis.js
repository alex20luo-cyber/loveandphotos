const redis = require('redis');

let client;

const connectRedis = () => {
  try {
    client = redis.createClient({
      url: process.env.REDIS_URL,
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      retry_strategy: (options) => {
        if (options.error && options.error.code === 'ECONNREFUSED') {
          console.error('❌ Redis server connection refused');
          return new Error('Redis server connection refused');
        }
        if (options.total_retry_time > 1000 * 60 * 60) {
          console.error('❌ Redis retry time exhausted');
          return new Error('Retry time exhausted');
        }
        if (options.attempt > 10) {
          console.error('❌ Redis max retry attempts reached');
          return undefined;
        }
        return Math.min(options.attempt * 100, 3000);
      }
    });

    client.on('connect', () => {
      console.log('✅ Redis connected successfully');
    });

    client.on('error', (err) => {
      console.error('❌ Redis connection error:', err);
    });

    client.on('ready', () => {
      console.log('✅ Redis client ready');
    });

    client.on('end', () => {
      console.log('❌ Redis connection ended');
    });

    client.connect();

  } catch (error) {
    console.error('❌ Redis configuration error:', error.message);
  }
};

const getClient = () => {
  if (!client) {
    throw new Error('Redis not initialized. Call connectRedis() first.');
  }
  return client;
};

// Cache helper functions
const setCache = async (key, value, expireInSeconds = 3600) => {
  try {
    const client = getClient();
    await client.setEx(key, expireInSeconds, JSON.stringify(value));
  } catch (error) {
    console.error('❌ Redis set error:', error);
  }
};

const getCache = async (key) => {
  try {
    const client = getClient();
    const value = await client.get(key);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.error('❌ Redis get error:', error);
    return null;
  }
};

const deleteCache = async (key) => {
  try {
    const client = getClient();
    await client.del(key);
  } catch (error) {
    console.error('❌ Redis delete error:', error);
  }
};

const deleteCachePattern = async (pattern) => {
  try {
    const client = getClient();
    const keys = await client.keys(pattern);
    if (keys.length > 0) {
      await client.del(keys);
    }
  } catch (error) {
    console.error('❌ Redis delete pattern error:', error);
  }
};

// Session management
const setSession = async (sessionId, data, expireInSeconds = 86400) => {
  await setCache(`session:${sessionId}`, data, expireInSeconds);
};

const getSession = async (sessionId) => {
  return await getCache(`session:${sessionId}`);
};

const deleteSession = async (sessionId) => {
  await deleteCache(`session:${sessionId}`);
};

// Rate limiting
const incrementRateLimit = async (key, windowInSeconds = 60, maxRequests = 100) => {
  try {
    const client = getClient();
    const current = await client.incr(key);
    if (current === 1) {
      await client.expire(key, windowInSeconds);
    }
    return current;
  } catch (error) {
    console.error('❌ Redis rate limit error:', error);
    return 0;
  }
};

module.exports = {
  connectRedis,
  getClient,
  setCache,
  getCache,
  deleteCache,
  deleteCachePattern,
  setSession,
  getSession,
  deleteSession,
  incrementRateLimit
};
