# Love and Photos API Design

## Base URL
```
https://api.loveandphotos.com/v1
```

## Authentication
All API endpoints require authentication via JWT token in the Authorization header:
```
Authorization: Bearer <jwt_token>
```

## Response Format
All API responses follow this format:
```json
{
  "success": true,
  "data": {},
  "message": "Success message",
  "errors": []
}
```

## Error Codes
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `422` - Validation Error
- `500` - Internal Server Error

---

## Authentication Endpoints

### POST /auth/register
Register a new user
```json
{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "role": "client"
}
```

### POST /auth/login
Login user
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

### POST /auth/refresh
Refresh JWT token
```json
{
  "refreshToken": "refresh_token_here"
}
```

### POST /auth/logout
Logout user (invalidate token)

---

## User Management

### GET /users/profile
Get current user profile

### PUT /users/profile
Update user profile
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890",
  "bio": "Professional photographer"
}
```

### GET /users/talent
Get all talent profiles (public)
Query params: `role`, `location`, `hasDrone`, `minRating`, `maxPrice`

### GET /users/talent/:id
Get specific talent profile

### PUT /users/talent/:id
Update talent profile (talent only)

---

## Event Management

### GET /events
Get user's events
Query params: `status`, `dateFrom`, `dateTo`

### POST /events
Create new event
```json
{
  "eventType": "wedding",
  "weddingDate": "2024-06-15",
  "ceremonyTime": "14:00",
  "receptionTime": "18:00",
  "ceremonyVenueName": "Beautiful Gardens",
  "ceremonyAddress": "123 Garden St",
  "ceremonyCity": "San Francisco",
  "ceremonyState": "CA",
  "ceremonyZip": "94102",
  "receptionVenueName": "Grand Ballroom",
  "receptionAddress": "456 Ballroom Ave",
  "receptionCity": "San Francisco",
  "receptionState": "CA",
  "receptionZip": "94103",
  "packageHours": 8,
  "packagePrice": 2500.00,
  "shotList": ["ceremony", "reception", "family photos"],
  "specialRequests": "Please capture the sunset"
}
```

### GET /events/:id
Get specific event details

### PUT /events/:id
Update event (with restrictions)
```json
{
  "shotList": ["ceremony", "reception", "family photos", "dancing"],
  "specialRequests": "Updated special requests"
}
```

### POST /events/:id/confirm
Confirm event booking

### POST /events/:id/complete
Mark event as completed

---

## Chat System

### GET /events/:id/messages
Get chat messages for an event
Query params: `limit`, `offset`, `before`

### POST /events/:id/messages
Send a message
```json
{
  "content": "Hello, looking forward to your wedding!",
  "messageType": "text"
}
```

### POST /events/:id/messages/upload
Upload file attachment
```json
{
  "file": "base64_encoded_file",
  "filename": "contract.pdf",
  "messageType": "file"
}
```

### PUT /messages/:id/read
Mark message as read

---

## Payment System

### GET /events/:id/payments
Get payment history for an event

### POST /events/:id/payments
Create payment intent
```json
{
  "amount": 2500.00,
  "paymentType": "booking",
  "description": "Wedding photography package"
}
```

### POST /payments/:id/confirm
Confirm payment with Stripe

### POST /events/:id/tip
Send tip to talent
```json
{
  "amount": 200.00,
  "message": "Thank you for the amazing photos!"
}
```

---

## Reviews and Ratings

### GET /talent/:id/reviews
Get public reviews for talent

### POST /events/:id/review
Submit review and rating
```json
{
  "rating": 5,
  "reviewText": "Amazing photographer! Highly recommend.",
  "weddingPhotoUrl": "https://example.com/photo.jpg"
}
```

### GET /reviews/pending
Get pending reviews (admin only)

### PUT /reviews/:id/moderate
Moderate review (admin only)
```json
{
  "isPublic": true,
  "moderationNotes": "Approved for public display"
}
```

---

## Admin Endpoints

### GET /admin/dashboard
Get admin dashboard data

### GET /admin/users
Get all users with filters
Query params: `role`, `isActive`, `isBlacklisted`, `search`

### PUT /admin/users/:id/blacklist
Blacklist/unblacklist user
```json
{
  "isBlacklisted": true,
  "reason": "Poor performance"
}
```

### PUT /admin/users/:id/love-photos-choice
Set Love & Photos Choice label
```json
{
  "isLovePhotosChoice": true
}
```

### POST /admin/announcements
Send site-wide announcement
```json
{
  "title": "System Maintenance",
  "message": "We'll be performing maintenance tonight",
  "targetRoles": ["photographer", "videographer"]
}
```

### GET /admin/analytics
Get platform analytics
Query params: `dateFrom`, `dateTo`, `metric`

---

## File Management

### POST /upload/image
Upload image file
```json
{
  "file": "base64_encoded_image",
  "filename": "portfolio1.jpg",
  "type": "portfolio"
}
```

### GET /files/:id
Get file details

### DELETE /files/:id
Delete file

---

## Notification System

### GET /notifications
Get user notifications
Query params: `isRead`, `type`

### PUT /notifications/:id/read
Mark notification as read

### PUT /notifications/read-all
Mark all notifications as read

---

## System Settings

### GET /settings
Get system settings (admin only)

### PUT /settings/:key
Update system setting (admin only)
```json
{
  "value": "70",
  "description": "Updated travel fee threshold"
}
```

---

## Webhook Endpoints

### POST /webhooks/stripe
Stripe payment webhook

### POST /webhooks/email
Email service webhook

---

## Real-time Events (WebSocket)

### Connection
```
wss://api.loveandphotos.com/ws?token=<jwt_token>
```

### Events
- `message:new` - New chat message
- `notification:new` - New notification
- `event:status_changed` - Event status update
- `payment:completed` - Payment completed

---

## Rate Limiting
- Authentication endpoints: 5 requests per minute
- General API: 100 requests per minute
- File upload: 10 requests per minute
- Admin endpoints: 200 requests per minute

## Pagination
All list endpoints support pagination:
```
GET /endpoint?page=1&limit=20&sort=created_at&order=desc
```

Response includes:
```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "pages": 5
  }
}
```
