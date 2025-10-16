#!/usr/bin/env node

// Simple startup script to test the backend
console.log('🚀 Starting Love and Photos Backend...');

// Check environment variables
const requiredEnvVars = [
  'JWT_SECRET',
  'DATABASE_URL',
  'REDIS_URL'
];

const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  console.error('❌ Missing required environment variables:');
  missingEnvVars.forEach(envVar => {
    console.error(`   - ${envVar}`);
  });
  console.error('\nPlease create a .env file based on env.example');
  process.exit(1);
}

// Start the application
require('./src/app.js');
