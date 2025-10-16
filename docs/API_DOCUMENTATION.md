# Love and Photos Platform - API Documentation

## Base URL
- **Development**: `http://localhost:5000/api/v1`
- **Production**: `https://api.yourdomain.com/api/v1`

## Authentication
All API endpoints require authentication using JWT tokens, except for registration and login endpoints.

### Headers
```
Authorization: Bearer <access_token>
Content-Type: application/json
```

### Token Types
- **Access Token**: Short-lived (15 minutes), used for API requests
- **Refresh Token**: Long-lived (7 days), used to get new access tokens

## Error Handling
All errors follow a consistent format:

```json
{
  "error": "Error message",
  "details": "Additional error details",
  "code": "ERROR_CODE"
}
```

### HTTP Status Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `422` - Validation Error
- `500` - Internal Server Error

## API Endpoints

## Authentication

### Register User
```http
POST /auth/register
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "role": "client"
}
```

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "first_name": "John",
    "last_name": "Doe",
    "role": "client",
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

### Login User
```http
POST /auth/login
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "accessToken": "jwt_access_token",
  "refreshToken": "jwt_refresh_token",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "first_name": "John",
    "last_name": "Doe",
    "role": "client"
  }
}
```

### Refresh Token
```http
POST /auth/refresh-token
```

**Request Body:**
```json
{
  "refreshToken": "jwt_refresh_token"
}
```

**Response:**
```json
{
  "success": true,
  "accessToken": "new_jwt_access_token",
  "refreshToken": "new_jwt_refresh_token"
}
```

### Logout
```http
POST /auth/logout
```

**Request Body:**
```json
{
  "refreshToken": "jwt_refresh_token"
}
```

## Events

### Get Events
```http
GET /events?page=1&limit=10&status=confirmed
```

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 10)
- `status` (optional): Filter by status (pending, confirmed, completed, cancelled)

**Response:**
```json
{
  "events": [
    {
      "id": "uuid",
      "event_type": "Wedding",
      "event_date": "2024-06-15T00:00:00Z",
      "location": "New York, NY",
      "status": "confirmed",
      "base_price": 2000,
      "travel_fees": 100,
      "client_first_name": "John",
      "client_last_name": "Doe"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  }
}
```

### Create Event
```http
POST /events
```

**Request Body:**
```json
{
  "client_id": "uuid",
  "talent_id": "uuid",
  "event_type": "Wedding",
  "event_date": "2024-06-15T00:00:00Z",
  "location": "New York, NY",
  "duration_hours": 8,
  "base_price": 2000,
  "travel_fees": 100,
  "notes": "Outdoor ceremony"
}
```

### Get Event Details
```http
GET /events/{eventId}
```

### Update Event
```http
PUT /events/{eventId}
```

### Confirm Event
```http
POST /events/{eventId}/confirm
```

### Get Event Templates
```http
GET /events/templates
```

**Response:**
```json
{
  "templates": [
    {
      "id": "wedding_basic",
      "name": "Wedding Basic",
      "event_type": "Wedding",
      "duration_hours": 6,
      "base_price": 1500,
      "includes": ["Ceremony coverage", "Reception coverage"],
      "addons": [
        {
          "name": "Engagement Session",
          "price": 300
        }
      ]
    }
  ]
}
```

### Create Event from Template
```http
POST /events/from-template
```

**Request Body:**
```json
{
  "templateId": "wedding_basic",
  "clientId": "uuid",
  "talentId": "uuid",
  "eventDate": "2024-06-15T00:00:00Z",
  "location": "New York, NY",
  "customizations": {
    "addons": ["Engagement Session"],
    "durationHours": 8
  }
}
```

### Get Calendar Events
```http
GET /events/calendar?month=6&year=2024
```

### Get Event Analytics
```http
GET /events/analytics?period=30d
```

## Messages

### Get Messages
```http
GET /messages/events/{eventId}?limit=50&offset=0
```

**Response:**
```json
{
  "messages": [
    {
      "id": "uuid",
      "content": "Hello! Looking forward to working with you.",
      "sender_id": "uuid",
      "sender_name": "John Doe",
      "created_at": "2024-01-01T00:00:00Z",
      "read_at": null
    }
  ]
}
```

### Send Message
```http
POST /messages/events/{eventId}
```

**Request Body:**
```json
{
  "content": "Hello! Looking forward to working with you."
}
```

### Send Template Message
```http
POST /messages/events/{eventId}/template
```

**Request Body:**
```json
{
  "templateId": "greeting",
  "variables": {
    "location": "New York, NY"
  }
}
```

### Upload File
```http
POST /messages/events/{eventId}/upload-file
Content-Type: multipart/form-data
```

**Form Data:**
- `file`: File to upload

### Mark Message as Read
```http
PUT /messages/{messageId}/read
```

### Get Unread Count
```http
GET /messages/unread-count
```

### Get Message Templates
```http
GET /messages/templates
```

### Get Message Analytics
```http
GET /messages/analytics?period=30d
```

## Payments

### Create Payment Intent
```http
POST /payments/events/{eventId}/create-intent
```

**Request Body:**
```json
{
  "paymentMethodId": "pm_card_visa"
}
```

**Response:**
```json
{
  "success": true,
  "payment": {
    "id": "uuid",
    "amount": 2310,
    "currency": "usd",
    "status": "pending"
  },
  "clientSecret": "pi_xxx_secret_xxx",
  "status": "requires_confirmation"
}
```

### Get Payment History
```http
GET /payments/history?page=1&limit=10
```

### Get Payment Details
```http
GET /payments/{paymentId}
```

### Request Refund
```http
POST /payments/{paymentId}/refund
```

**Request Body:**
```json
{
  "reason": "Client requested cancellation"
}
```

### Get Payment Analytics
```http
GET /payments/admin/analytics?period=30d
```

## Reviews

### Create Review
```http
POST /reviews/events/{eventId}
```

**Request Body:**
```json
{
  "rating": 5,
  "comment": "Excellent service!",
  "categories": {
    "quality": 5,
    "communication": 5,
    "punctuality": 5,
    "value": 5
  }
}
```

### Get Event Reviews
```http
GET /reviews/events/{eventId}?page=1&limit=10
```

### Get Talent Reviews
```http
GET /reviews/talents/{talentId}?page=1&limit=10
```

**Response:**
```json
{
  "reviews": [...],
  "ratingSummary": {
    "average_rating": 4.8,
    "total_reviews": 25,
    "five_star": 20,
    "four_star": 4,
    "three_star": 1,
    "two_star": 0,
    "one_star": 0
  },
  "pagination": {...}
}
```

### Get User Reviews
```http
GET /reviews/my-reviews?page=1&limit=10
```

### Update Review
```http
PUT /reviews/{reviewId}
```

### Delete Review
```http
DELETE /reviews/{reviewId}
```

### Get Review Analytics
```http
GET /reviews/admin/analytics?period=30d
```

## Admin

### Get Dashboard
```http
GET /admin/dashboard
```

**Response:**
```json
{
  "statistics": {
    "total_users": 150,
    "total_events": 75,
    "total_revenue": 150000,
    "pending_events": 5,
    "completed_events": 65
  }
}
```

### Get Users
```http
GET /admin/users?page=1&limit=10&role=talent
```

### Toggle User Blacklist
```http
POST /admin/users/{userId}/blacklist
```

### Toggle Love Photos Choice
```http
POST /admin/users/{userId}/love-photos-choice
```

### Send Announcement
```http
POST /admin/announcements
```

**Request Body:**
```json
{
  "title": "Platform Update",
  "message": "New features have been added!",
  "targetRoles": ["talent", "client"]
}
```

### Get Analytics
```http
GET /admin/analytics?period=30d
```

## Notifications

### Get Notifications
```http
GET /notifications?page=1&limit=10&unreadOnly=true
```

### Mark Notification as Read
```http
PUT /notifications/{notificationId}/read
```

### Mark All Notifications as Read
```http
PUT /notifications/read-all
```

### Get Unread Count
```http
GET /notifications/unread-count
```

## Talent Reach-Out

### Mark Contacted
```http
POST /talent-reach-out/events/{eventId}/mark-contacted
```

### Get Reach-Out Reminders
```http
GET /talent-reach-out/events/{eventId}/reminders
```

### Get Compliance Report
```http
GET /talent-reach-out/events/{eventId}/compliance
```

## Webhooks

### Stripe Webhook
```http
POST /webhooks/stripe
```

**Headers:**
```
Stripe-Signature: t=timestamp,v1=signature
```

### Email Webhook
```http
POST /webhooks/email
```

## Rate Limiting

API endpoints are rate limited to prevent abuse:

- **Authentication endpoints**: 5 requests per minute per IP
- **General API endpoints**: 100 requests per 15 minutes per user
- **File upload endpoints**: 10 requests per minute per user

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640995200
```

## SDKs and Libraries

### JavaScript/TypeScript
```bash
npm install loveandphotos-sdk
```

```javascript
import { LoveAndPhotosClient } from 'loveandphotos-sdk';

const client = new LoveAndPhotosClient({
  apiUrl: 'https://api.yourdomain.com/api/v1',
  accessToken: 'your_access_token'
});

// Get events
const events = await client.events.list();

// Create event
const event = await client.events.create({
  client_id: 'uuid',
  talent_id: 'uuid',
  event_type: 'Wedding',
  event_date: '2024-06-15T00:00:00Z',
  location: 'New York, NY',
  duration_hours: 8,
  base_price: 2000
});
```

### Python
```bash
pip install loveandphotos-sdk
```

```python
from loveandphotos import LoveAndPhotosClient

client = LoveAndPhotosClient(
    api_url='https://api.yourdomain.com/api/v1',
    access_token='your_access_token'
)

# Get events
events = client.events.list()

# Create event
event = client.events.create({
    'client_id': 'uuid',
    'talent_id': 'uuid',
    'event_type': 'Wedding',
    'event_date': '2024-06-15T00:00:00Z',
    'location': 'New York, NY',
    'duration_hours': 8,
    'base_price': 2000
})
```

## Testing

### Test Environment
Use the test environment for development and testing:
- **Base URL**: `https://api-test.yourdomain.com/api/v1`
- **Test Stripe Keys**: Use Stripe test keys
- **Test Database**: Separate test database

### Postman Collection
Import our Postman collection for easy API testing:
[Download Collection](postman-collection.json)

### API Testing Tools
- **Postman**: GUI-based API testing
- **Insomnia**: Alternative to Postman
- **curl**: Command-line testing
- **HTTPie**: User-friendly command-line HTTP client

## Support

For API support and questions:
- **Documentation**: [https://docs.yourdomain.com](https://docs.yourdomain.com)
- **Support Email**: api-support@yourdomain.com
- **Status Page**: [https://status.yourdomain.com](https://status.yourdomain.com)

## Changelog

### Version 1.0.0 (2024-01-01)
- Initial API release
- Authentication system
- Event management
- Messaging system
- Payment processing
- Review system
- Admin dashboard
