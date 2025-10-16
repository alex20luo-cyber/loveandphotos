#!/bin/bash

# Love and Photos Platform Deployment Script
set -e

echo "🚀 Starting Love and Photos Platform Deployment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="loveandphotos"
DOCKER_COMPOSE_FILE="docker-compose.prod.yml"
ENV_FILE=".env.production"

# Check if required files exist
check_requirements() {
    echo "📋 Checking requirements..."
    
    if [ ! -f "$DOCKER_COMPOSE_FILE" ]; then
        echo -e "${RED}❌ Docker Compose file not found: $DOCKER_COMPOSE_FILE${NC}"
        exit 1
    fi
    
    if [ ! -f "$ENV_FILE" ]; then
        echo -e "${RED}❌ Environment file not found: $ENV_FILE${NC}"
        echo -e "${YELLOW}💡 Please copy .env.production.example to .env.production and configure it${NC}"
        exit 1
    fi
    
    # Check if Docker is installed
    if ! command -v docker &> /dev/null; then
        echo -e "${RED}❌ Docker is not installed${NC}"
        exit 1
    fi
    
    # Check if Docker Compose is installed
    if ! command -v docker-compose &> /dev/null; then
        echo -e "${RED}❌ Docker Compose is not installed${NC}"
        exit 1
    fi
    
    echo -e "${GREEN}✅ All requirements met${NC}"
}

# Backup existing data
backup_data() {
    echo "💾 Creating backup..."
    
    BACKUP_DIR="backups/$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$BACKUP_DIR"
    
    # Backup database
    if docker-compose -f "$DOCKER_COMPOSE_FILE" ps postgres | grep -q "Up"; then
        echo "📦 Backing up database..."
        docker-compose -f "$DOCKER_COMPOSE_FILE" exec -T postgres pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" > "$BACKUP_DIR/database.sql"
        echo -e "${GREEN}✅ Database backed up to $BACKUP_DIR/database.sql${NC}"
    fi
    
    # Backup uploads
    if [ -d "uploads" ]; then
        echo "📁 Backing up uploads..."
        cp -r uploads "$BACKUP_DIR/"
        echo -e "${GREEN}✅ Uploads backed up to $BACKUP_DIR/uploads${NC}"
    fi
    
    echo -e "${GREEN}✅ Backup completed${NC}"
}

# Run tests
run_tests() {
    echo "🧪 Running tests..."
    
    # Build test image
    docker-compose -f "$DOCKER_COMPOSE_FILE" build backend
    
    # Run tests
    docker-compose -f "$DOCKER_COMPOSE_FILE" run --rm backend npm test
    
    echo -e "${GREEN}✅ Tests passed${NC}"
}

# Build and deploy
deploy() {
    echo "🏗️ Building and deploying application..."
    
    # Stop existing containers
    echo "🛑 Stopping existing containers..."
    docker-compose -f "$DOCKER_COMPOSE_FILE" down
    
    # Build images
    echo "🔨 Building images..."
    docker-compose -f "$DOCKER_COMPOSE_FILE" build --no-cache
    
    # Start services
    echo "🚀 Starting services..."
    docker-compose -f "$DOCKER_COMPOSE_FILE" up -d
    
    # Wait for services to be ready
    echo "⏳ Waiting for services to be ready..."
    sleep 30
    
    # Run database migrations
    echo "🗄️ Running database migrations..."
    docker-compose -f "$DOCKER_COMPOSE_FILE" exec backend npm run migrate
    
    echo -e "${GREEN}✅ Deployment completed${NC}"
}

# Health check
health_check() {
    echo "🏥 Performing health check..."
    
    # Check backend health
    if curl -f http://localhost:5000/health > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Backend is healthy${NC}"
    else
        echo -e "${RED}❌ Backend health check failed${NC}"
        return 1
    fi
    
    # Check frontend health
    if curl -f http://localhost/ > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Frontend is healthy${NC}"
    else
        echo -e "${RED}❌ Frontend health check failed${NC}"
        return 1
    fi
    
    # Check database connection
    if docker-compose -f "$DOCKER_COMPOSE_FILE" exec -T postgres pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Database is healthy${NC}"
    else
        echo -e "${RED}❌ Database health check failed${NC}"
        return 1
    fi
    
    # Check Redis connection
    if docker-compose -f "$DOCKER_COMPOSE_FILE" exec -T redis redis-cli ping > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Redis is healthy${NC}"
    else
        echo -e "${RED}❌ Redis health check failed${NC}"
        return 1
    fi
    
    echo -e "${GREEN}✅ All services are healthy${NC}"
}

# Show deployment status
show_status() {
    echo "📊 Deployment Status:"
    echo "===================="
    docker-compose -f "$DOCKER_COMPOSE_FILE" ps
    
    echo ""
    echo "🌐 Application URLs:"
    echo "Frontend: http://localhost"
    echo "Backend API: http://localhost:5000"
    echo "API Documentation: http://localhost:5000/api-docs"
    
    echo ""
    echo "📝 Useful Commands:"
    echo "View logs: docker-compose -f $DOCKER_COMPOSE_FILE logs -f"
    echo "Stop services: docker-compose -f $DOCKER_COMPOSE_FILE down"
    echo "Restart services: docker-compose -f $DOCKER_COMPOSE_FILE restart"
}

# Main deployment flow
main() {
    echo -e "${GREEN}🎉 Love and Photos Platform Deployment${NC}"
    echo "========================================"
    
    # Parse command line arguments
    SKIP_TESTS=false
    SKIP_BACKUP=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --skip-tests)
                SKIP_TESTS=true
                shift
                ;;
            --skip-backup)
                SKIP_BACKUP=true
                shift
                ;;
            -h|--help)
                echo "Usage: $0 [OPTIONS]"
                echo "Options:"
                echo "  --skip-tests     Skip running tests"
                echo "  --skip-backup    Skip creating backup"
                echo "  -h, --help       Show this help message"
                exit 0
                ;;
            *)
                echo -e "${RED}Unknown option: $1${NC}"
                exit 1
                ;;
        esac
    done
    
    # Load environment variables
    source "$ENV_FILE"
    
    # Run deployment steps
    check_requirements
    
    if [ "$SKIP_BACKUP" = false ]; then
        backup_data
    fi
    
    if [ "$SKIP_TESTS" = false ]; then
        run_tests
    fi
    
    deploy
    
    if health_check; then
        show_status
        echo -e "${GREEN}🎉 Deployment completed successfully!${NC}"
    else
        echo -e "${RED}❌ Deployment failed health check${NC}"
        echo -e "${YELLOW}💡 Check the logs: docker-compose -f $DOCKER_COMPOSE_FILE logs${NC}"
        exit 1
    fi
}

# Run main function
main "$@"
