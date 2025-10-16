# Love and Photos - Wedding Photography Marketplace

A comprehensive wedding photography and videography marketplace platform connecting clients with talent, featuring automated fee calculations, real-time communication, and quality control systems.

## 🎯 Project Overview

Love and Photos is a full-stack web application that facilitates connections between couples planning their weddings and professional photographers/videographers. The platform includes sophisticated business logic for automated pricing, quality control through ratings, real-time communication, and comprehensive admin tools.

## 🏗️ Architecture

### Technology Stack

**Backend:**
- Node.js with Express.js
- PostgreSQL database
- Redis for caching and sessions
- Socket.io for real-time communication
- Stripe for payment processing
- JWT for authentication

**Frontend:**
- React.js with TypeScript
- Material-UI for components
- React Router for navigation
- Socket.io client for real-time features
- React Hook Form for form handling

**Infrastructure:**
- Docker for containerization
- Nginx for reverse proxy
- PostgreSQL for data persistence
- Redis for caching

## 📋 Features

### Core Features (Week 1-4 Implementation)
- **User Authentication & Authorization** - Role-based access control
- **Real-time Chat System** - Secure messaging between clients and talent
- **Event Management** - Wedding booking and management system
- **Payment Processing** - Stripe integration with tipping system
- **Rating & Review System** - Automated quality control
- **Admin Dashboard** - Comprehensive management tools
- **File Upload System** - Portfolio and document management
- **Automated Fee Calculations** - Travel and mileage fees
- **Notification System** - Email and in-app notifications

### Advanced Features (Month 3)
- **Multi-talent Job Handling** - Support for multiple photographers
- **AI-powered Content Verification** - Portfolio validation
- **IP-based Blacklisting** - Security enhancements
- **Advanced Chat Features** - File attachments and notifications

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 13+
- Redis 6+
- npm or yarn

### Development Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd loveandphotos
   ```

2. **Run the setup script**
   ```bash
   chmod +x scripts/setup.sh
   ./scripts/setup.sh
   ```

3. **Configure environment variables**
   - Update `backend/.env` with your database and API keys
   - Update `frontend/.env` with your API URLs

4. **Start required services**
   ```bash
   # Start PostgreSQL
   brew services start postgresql  # macOS
   # or
   sudo systemctl start postgresql  # Linux

   # Start Redis
   brew services start redis  # macOS
   # or
   sudo systemctl start redis  # Linux
   ```

5. **Run database migrations**
   ```bash
   cd backend
   npm run db:migrate
   ```

6. **Start development servers**
   ```bash
   # Option 1: Use the start script
   ./scripts/start-dev.sh

   # Option 2: Start manually
   # Terminal 1 - Backend
   cd backend && npm run dev

   # Terminal 2 - Frontend
   cd frontend && npm start
   ```

7. **Access the application**
   - Frontend: http://localhost:3001
   - Backend API: http://localhost:3000
   - Health Check: http://localhost:3000/health

### Docker Setup

1. **Build and start all services**
   ```bash
   docker-compose up -d
   ```

2. **View logs**
   ```bash
   docker-compose logs -f
   ```

3. **Stop services**
   ```bash
   docker-compose down
   ```

## 📁 Project Structure

```
loveandphotos/
├── backend/                 # Node.js API server
│   ├── src/
│   │   ├── controllers/     # Request handlers
│   │   ├── models/         # Database models
│   │   ├── routes/         # API routes
│   │   ├── middleware/     # Custom middleware
│   │   ├── services/       # Business logic
│   │   ├── config/         # Configuration files
│   │   └── utils/          # Utility functions
│   ├── database/           # Database schemas and migrations
│   └── tests/              # Backend tests
├── frontend/               # React.js client
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── services/       # API services
│   │   ├── contexts/       # React contexts
│   │   ├── hooks/          # Custom hooks
│   │   └── utils/          # Utility functions
│   └── public/             # Static assets
├── database/               # Database schemas
├── docs/                   # Documentation
├── scripts/                # Setup and deployment scripts
└── docker-compose.yml      # Docker configuration
```

## 🔧 Configuration

### Environment Variables

**Backend (.env):**
```env
# Database
DATABASE_URL=postgresql://username:password@localhost:5432/loveandphotos
DB_HOST=localhost
DB_PORT=5432
DB_NAME=loveandphotos
DB_USER=username
DB_PASSWORD=password

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=24h

# Stripe
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key

# Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Google Maps
GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

**Frontend (.env):**
```env
REACT_APP_API_URL=http://localhost:3000/api/v1
REACT_APP_SOCKET_URL=http://localhost:3000
```

## 📊 API Documentation

### Authentication Endpoints
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - Login user
- `POST /api/v1/auth/refresh` - Refresh JWT token
- `POST /api/v1/auth/logout` - Logout user
- `GET /api/v1/auth/profile` - Get user profile

### Event Management
- `GET /api/v1/events` - Get user events
- `POST /api/v1/events` - Create new event
- `GET /api/v1/events/:id` - Get event details
- `PUT /api/v1/events/:id` - Update event
- `POST /api/v1/events/:id/confirm` - Confirm event

### Chat System
- `GET /api/v1/events/:id/messages` - Get chat messages
- `POST /api/v1/events/:id/messages` - Send message
- `POST /api/v1/events/:id/messages/upload` - Upload file

### Payment Processing
- `GET /api/v1/events/:id/payments` - Get payment history
- `POST /api/v1/events/:id/payments` - Create payment
- `POST /api/v1/events/:id/tip` - Send tip

### Reviews & Ratings
- `GET /api/v1/talent/:id/reviews` - Get talent reviews
- `POST /api/v1/events/:id/review` - Submit review
- `PUT /api/v1/reviews/:id/moderate` - Moderate review

## 🧪 Testing

### Backend Tests
```bash
cd backend
npm test
```

### Frontend Tests
```bash
cd frontend
npm test
```

### Integration Tests
```bash
# Run all tests
npm run test:all
```

## 🚀 Deployment

### Production Deployment

1. **Build the application**
   ```bash
   # Backend
   cd backend && npm run build

   # Frontend
   cd frontend && npm run build
   ```

2. **Deploy with Docker**
   ```bash
   docker-compose -f docker-compose.prod.yml up -d
   ```

3. **Set up reverse proxy (Nginx)**
   ```bash
   # Copy nginx configuration
   sudo cp nginx.conf /etc/nginx/sites-available/loveandphotos
   sudo ln -s /etc/nginx/sites-available/loveandphotos /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

### Environment-specific Configurations

- **Development**: Use local databases and services
- **Staging**: Use staging databases with production-like setup
- **Production**: Use production databases with SSL and security hardening

## 📈 Monitoring & Logging

### Health Checks
- Backend: `GET /health`
- Database connectivity
- Redis connectivity
- External service status

### Logging
- Application logs: `backend/logs/app.log`
- Error logs: `backend/logs/error.log`
- Access logs: `backend/logs/access.log`

### Metrics
- API response times
- Database query performance
- User activity metrics
- Error rates

## 🔒 Security

### Authentication & Authorization
- JWT-based authentication
- Role-based access control (RBAC)
- Password hashing with bcrypt
- Session management with Redis

### Data Protection
- Input validation and sanitization
- SQL injection prevention
- XSS protection
- CSRF protection
- Rate limiting

### Infrastructure Security
- HTTPS enforcement
- Security headers
- Container security
- Database encryption

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow the existing code style
- Write tests for new features
- Update documentation
- Ensure all tests pass

## 📝 License

This project is licensed under the ISC License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation in the `docs/` folder
- Review the API documentation

## 🗺️ Roadmap

### Phase 1 (Weeks 1-4) - Core Platform
- ✅ User authentication and authorization
- ✅ Real-time chat system
- ✅ Event management
- ✅ Payment processing
- ✅ Rating and review system
- ✅ Admin dashboard

### Phase 2 (Month 3) - Advanced Features
- 🔄 Multi-talent job handling
- 🔄 AI-powered content verification
- 🔄 Advanced security features
- 🔄 Performance optimizations

### Phase 3 (Future) - Enhancements
- 📋 Mobile applications
- 📋 Advanced analytics
- 📋 Machine learning recommendations
- 📋 International expansion

---

**Built with ❤️ for the wedding photography community**