# Love and Photos Platform - Deployment Guide

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Database Setup](#database-setup)
4. [Production Deployment](#production-deployment)
5. [SSL Configuration](#ssl-configuration)
6. [Monitoring & Logging](#monitoring--logging)
7. [Backup Strategy](#backup-strategy)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements
- **Operating System**: Ubuntu 20.04+ or CentOS 8+
- **RAM**: Minimum 4GB, Recommended 8GB+
- **Storage**: Minimum 20GB free space
- **CPU**: 2+ cores recommended

### Software Requirements
- **Docker**: Version 20.10+
- **Docker Compose**: Version 2.0+
- **Git**: For code deployment
- **Nginx**: For reverse proxy (included in Docker setup)

### External Services
- **PostgreSQL Database** (or use containerized version)
- **Redis Cache** (or use containerized version)
- **Stripe Account** (for payments)
- **SendGrid Account** (for emails)
- **AWS S3 Bucket** (for file storage)
- **Google Maps API Key** (for location services)

## Environment Setup

### 1. Clone Repository
```bash
git clone https://github.com/your-org/loveandphotos.git
cd loveandphotos
```

### 2. Configure Environment Variables
```bash
# Copy environment template
cp .env.production.example .env.production

# Edit with your values
nano .env.production
```

### Required Environment Variables

#### Database Configuration
```env
POSTGRES_DB=loveandphotos_prod
POSTGRES_USER=loveandphotos_user
POSTGRES_PASSWORD=your_secure_password_here
```

#### Security Configuration
```env
JWT_SECRET=your_super_secure_jwt_secret_at_least_32_characters
JWT_REFRESH_SECRET=your_super_secure_refresh_secret_at_least_32_characters
```

#### External Services
```env
# Stripe
STRIPE_SECRET_KEY=sk_live_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# Email
EMAIL_HOST=smtp.sendgrid.net
EMAIL_PORT=587
EMAIL_USER=apikey
EMAIL_PASS=your_sendgrid_api_key

# AWS S3
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
AWS_S3_BUCKET_NAME=your_bucket_name

# Google Maps
GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

## Database Setup

### Option 1: Containerized Database (Recommended for small deployments)
The Docker Compose setup includes PostgreSQL and Redis containers.

### Option 2: External Database
For production environments, consider using managed database services:

#### AWS RDS
```env
DATABASE_URL=postgresql://username:password@your-rds-endpoint:5432/loveandphotos
```

#### Google Cloud SQL
```env
DATABASE_URL=postgresql://username:password@your-cloud-sql-ip:5432/loveandphotos
```

## Production Deployment

### 1. Quick Deployment
```bash
# Make deployment script executable
chmod +x scripts/deploy.sh

# Run deployment
./scripts/deploy.sh
```

### 2. Manual Deployment Steps

#### Step 1: Build Images
```bash
docker-compose -f docker-compose.prod.yml build
```

#### Step 2: Start Services
```bash
docker-compose -f docker-compose.prod.yml up -d
```

#### Step 3: Run Migrations
```bash
docker-compose -f docker-compose.prod.yml exec backend npm run migrate
```

#### Step 4: Verify Deployment
```bash
# Check service status
docker-compose -f docker-compose.prod.yml ps

# Check logs
docker-compose -f docker-compose.prod.yml logs -f
```

### 3. Health Checks
```bash
# Backend health
curl http://localhost:5000/health

# Frontend health
curl http://localhost/

# Database health
docker-compose -f docker-compose.prod.yml exec postgres pg_isready -U loveandphotos_user -d loveandphotos_prod
```

## SSL Configuration

### 1. Obtain SSL Certificates
```bash
# Using Let's Encrypt (recommended)
sudo apt install certbot
sudo certbot certonly --standalone -d yourdomain.com -d api.yourdomain.com
```

### 2. Configure Nginx SSL
```nginx
server {
    listen 443 ssl http2;
    server_name yourdomain.com;
    
    ssl_certificate /etc/nginx/ssl/yourdomain.com.crt;
    ssl_certificate_key /etc/nginx/ssl/yourdomain.com.key;
    
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    ssl_prefer_server_ciphers off;
    
    location / {
        proxy_pass http://frontend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 3. HTTP to HTTPS Redirect
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$server_name$request_uri;
}
```

## Monitoring & Logging

### 1. Application Logs
```bash
# View all logs
docker-compose -f docker-compose.prod.yml logs -f

# View specific service logs
docker-compose -f docker-compose.prod.yml logs -f backend
docker-compose -f docker-compose.prod.yml logs -f frontend
```

### 2. System Monitoring
```bash
# Monitor resource usage
docker stats

# Check disk usage
df -h

# Monitor database connections
docker-compose -f docker-compose.prod.yml exec postgres psql -U loveandphotos_user -d loveandphotos_prod -c "SELECT count(*) FROM pg_stat_activity;"
```

### 3. Log Rotation
Configure log rotation to prevent disk space issues:

```bash
# Create logrotate configuration
sudo nano /etc/logrotate.d/loveandphotos
```

```conf
/var/lib/docker/containers/*/*.log {
    daily
    rotate 7
    compress
    delaycompress
    missingok
    notifempty
    copytruncate
}
```

## Backup Strategy

### 1. Automated Backups
```bash
# Create backup script
nano scripts/backup.sh
```

```bash
#!/bin/bash
BACKUP_DIR="/backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

# Database backup
docker-compose -f docker-compose.prod.yml exec -T postgres pg_dump -U loveandphotos_user loveandphotos_prod > "$BACKUP_DIR/database.sql"

# File uploads backup
cp -r uploads "$BACKUP_DIR/"

# Compress backup
tar -czf "$BACKUP_DIR.tar.gz" -C /backups "$(basename $BACKUP_DIR)"
rm -rf "$BACKUP_DIR"

# Upload to S3 (optional)
aws s3 cp "$BACKUP_DIR.tar.gz" s3://your-backup-bucket/
```

### 2. Scheduled Backups
```bash
# Add to crontab
crontab -e
```

```cron
# Daily backup at 2 AM
0 2 * * * /path/to/loveandphotos/scripts/backup.sh

# Weekly cleanup of old backups
0 3 * * 0 find /backups -name "*.tar.gz" -mtime +30 -delete
```

## Troubleshooting

### Common Issues

#### 1. Database Connection Issues
```bash
# Check database status
docker-compose -f docker-compose.prod.yml exec postgres pg_isready

# Check connection logs
docker-compose -f docker-compose.prod.yml logs postgres
```

#### 2. Memory Issues
```bash
# Check memory usage
free -h
docker stats

# Restart services if needed
docker-compose -f docker-compose.prod.yml restart
```

#### 3. SSL Certificate Issues
```bash
# Test SSL configuration
openssl s_client -connect yourdomain.com:443

# Renew certificates
sudo certbot renew
```

#### 4. File Upload Issues
```bash
# Check upload directory permissions
ls -la uploads/
sudo chown -R 1001:1001 uploads/

# Check disk space
df -h
```

### Performance Optimization

#### 1. Database Optimization
```sql
-- Add indexes for better performance
CREATE INDEX CONCURRENTLY idx_events_date ON events(event_date);
CREATE INDEX CONCURRENTLY idx_messages_event_id ON messages(event_id);
CREATE INDEX CONCURRENTLY idx_payments_user_id ON payments(user_id);
```

#### 2. Redis Optimization
```bash
# Configure Redis for production
docker-compose -f docker-compose.prod.yml exec redis redis-cli CONFIG SET maxmemory 512mb
docker-compose -f docker-compose.prod.yml exec redis redis-cli CONFIG SET maxmemory-policy allkeys-lru
```

#### 3. Nginx Optimization
```nginx
# Enable gzip compression
gzip on;
gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

# Enable caching
location ~* \.(jpg|jpeg|png|gif|ico|css|js)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

### Security Checklist

- [ ] Change default passwords
- [ ] Configure firewall rules
- [ ] Enable SSL/TLS encryption
- [ ] Set up regular security updates
- [ ] Configure rate limiting
- [ ] Enable CORS properly
- [ ] Set up monitoring and alerting
- [ ] Regular security audits

## Support

For deployment support and troubleshooting:
- Check the logs: `docker-compose -f docker-compose.prod.yml logs`
- Review the API documentation: `/api-docs`
- Contact support: support@loveandphotos.com

## Updates and Maintenance

### Updating the Application
```bash
# Pull latest changes
git pull origin main

# Rebuild and restart
docker-compose -f docker-compose.prod.yml down
docker-compose -f docker-compose.prod.yml build --no-cache
docker-compose -f docker-compose.prod.yml up -d
```

### Database Migrations
```bash
# Run new migrations
docker-compose -f docker-compose.prod.yml exec backend npm run migrate
```

### Regular Maintenance Tasks
- Weekly: Review logs and performance metrics
- Monthly: Update dependencies and security patches
- Quarterly: Full security audit and backup restoration test
