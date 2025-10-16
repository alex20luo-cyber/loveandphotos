#!/usr/bin/env node

// Simple authentication test script
const axios = require('axios');

const API_BASE_URL = 'http://localhost:3000/api/v1';

async function testAuthentication() {
  console.log('🧪 Testing Love and Photos Authentication System...\n');

  try {
    // Test 1: Register a new user
    console.log('1. Testing user registration...');
    const registerData = {
      email: 'test@example.com',
      password: 'TestPassword123',
      firstName: 'Test',
      lastName: 'User',
      phone: '+1234567890',
      role: 'client'
    };

    const registerResponse = await axios.post(`${API_BASE_URL}/auth/register`, registerData);
    console.log('✅ Registration successful:', registerResponse.data.data.user.email);

    const { accessToken, refreshToken } = registerResponse.data.data.tokens;

    // Test 2: Get user profile
    console.log('\n2. Testing profile retrieval...');
    const profileResponse = await axios.get(`${API_BASE_URL}/auth/profile`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    console.log('✅ Profile retrieved:', profileResponse.data.data.user.firstName, profileResponse.data.data.user.lastName);

    // Test 3: Test protected route
    console.log('\n3. Testing protected route access...');
    const eventsResponse = await axios.get(`${API_BASE_URL}/events`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    console.log('✅ Protected route accessed:', eventsResponse.data.data.events.length, 'events found');

    // Test 4: Test token refresh
    console.log('\n4. Testing token refresh...');
    const refreshResponse = await axios.post(`${API_BASE_URL}/auth/refresh`, {
      refreshToken
    });
    console.log('✅ Token refreshed successfully');

    // Test 5: Test logout
    console.log('\n5. Testing logout...');
    const logoutResponse = await axios.post(`${API_BASE_URL}/auth/logout`, {
      refreshToken
    }, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    console.log('✅ Logout successful');

    console.log('\n🎉 All authentication tests passed!');

  } catch (error) {
    console.error('❌ Authentication test failed:', error.response?.data || error.message);
    process.exit(1);
  }
}

// Test admin functionality
async function testAdminFeatures() {
  console.log('\n🔧 Testing Admin Features...\n');

  try {
    // Register an admin user
    console.log('1. Registering admin user...');
    const adminData = {
      email: 'admin@loveandphotos.com',
      password: 'AdminPassword123',
      firstName: 'Admin',
      lastName: 'User',
      role: 'admin'
    };

    const registerResponse = await axios.post(`${API_BASE_URL}/auth/register`, adminData);
    const { accessToken } = registerResponse.data.data.tokens;

    // Test admin dashboard
    console.log('2. Testing admin dashboard...');
    const dashboardResponse = await axios.get(`${API_BASE_URL}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    console.log('✅ Admin dashboard accessed');

    // Test user management
    console.log('3. Testing user management...');
    const usersResponse = await axios.get(`${API_BASE_URL}/admin/users`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    console.log('✅ User management accessed:', usersResponse.data.data.users.length, 'users found');

    console.log('\n🎉 All admin tests passed!');

  } catch (error) {
    console.error('❌ Admin test failed:', error.response?.data || error.message);
    process.exit(1);
  }
}

// Run tests
async function runTests() {
  console.log('🚀 Starting Love and Photos API Tests...\n');
  
  try {
    // Test if server is running
    const healthResponse = await axios.get('http://localhost:3000/health');
    console.log('✅ Server is running:', healthResponse.data.message);
  } catch (error) {
    console.error('❌ Server is not running. Please start the server first:');
    console.error('   cd backend && npm run dev');
    process.exit(1);
  }

  await testAuthentication();
  await testAdminFeatures();
  
  console.log('\n🎊 All tests completed successfully!');
  console.log('\n📋 Next steps:');
  console.log('   1. Set up your database and environment variables');
  console.log('   2. Run database migrations');
  console.log('   3. Start building your frontend components');
  console.log('   4. Test the real-time chat functionality');
  console.log('   5. Implement the remaining Week 2-4 features');
}

// Run the tests
runTests().catch(console.error);
