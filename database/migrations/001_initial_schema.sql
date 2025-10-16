-- Migration 001: Initial Schema
-- This migration creates the initial database schema for Love and Photos

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table (clients, talent, admins)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    role VARCHAR(20) NOT NULL CHECK (role IN ('client', 'photographer', 'videographer', 'admin', 'coordinator')),
    is_active BOOLEAN DEFAULT true,
    is_blacklisted BOOLEAN DEFAULT false,
    is_love_photos_choice BOOLEAN DEFAULT false,
    profile_image_url TEXT,
    bio TEXT,
    location_city VARCHAR(100),
    location_state VARCHAR(50),
    location_zip VARCHAR(10),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP WITH TIME ZONE,
    ip_address INET,
    blacklist_reason TEXT,
    blacklisted_at TIMESTAMP WITH TIME ZONE
);

-- Talent-specific information
CREATE TABLE talent_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    business_name VARCHAR(255),
    years_experience INTEGER,
    portfolio_url TEXT,
    instagram_handle VARCHAR(100),
    website_url TEXT,
    pricing_starting_at DECIMAL(10,2),
    service_areas TEXT[],
    has_drone BOOLEAN DEFAULT false,
    gear_list TEXT[],
    specialties TEXT[],
    languages TEXT[],
    insurance_verified BOOLEAN DEFAULT false,
    background_check_verified BOOLEAN DEFAULT false,
    average_rating DECIMAL(3,2) DEFAULT 0.00,
    total_reviews INTEGER DEFAULT 0,
    total_bookings INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Events/Bookings table
CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    talent_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(50) NOT NULL CHECK (event_type IN ('wedding', 'engagement', 'portrait', 'corporate')),
    wedding_date DATE NOT NULL,
    ceremony_time TIME,
    reception_time TIME,
    ceremony_venue_name VARCHAR(255),
    ceremony_address TEXT,
    ceremony_city VARCHAR(100),
    ceremony_state VARCHAR(50),
    ceremony_zip VARCHAR(10),
    reception_venue_name VARCHAR(255),
    reception_address TEXT,
    reception_city VARCHAR(100),
    reception_state VARCHAR(50),
    reception_zip VARCHAR(10),
    package_hours INTEGER NOT NULL,
    package_price DECIMAL(10,2) NOT NULL,
    travel_fee DECIMAL(10,2) DEFAULT 0.00,
    mileage_fee DECIMAL(10,2) DEFAULT 0.00,
    additional_fees DECIMAL(10,2) DEFAULT 0.00,
    total_price DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'in_progress', 'completed', 'cancelled')),
    payment_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'refunded')),
    questionnaire_data JSONB,
    shot_list TEXT[],
    special_requests TEXT,
    contact_person_name VARCHAR(255),
    contact_person_phone VARCHAR(20),
    contact_person_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE
);

-- Messages/Chat system
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message_type VARCHAR(20) NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'file', 'system')),
    content TEXT,
    attachment_url TEXT,
    attachment_filename VARCHAR(255),
    attachment_size INTEGER,
    is_read BOOLEAN DEFAULT false,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- System settings
CREATE TABLE system_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT NOT NULL,
    description TEXT,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insert default system settings
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('travel_fee_threshold_miles', '60', 'Distance threshold for applying travel fees'),
('mileage_fee_threshold_miles', '20', 'Distance threshold for applying mileage fees'),
('minimum_booking_days', '10', 'Minimum days in advance for booking'),
('talent_rating_blacklist_threshold', '3.8', 'Rating threshold for blacklisting talent'),
('review_public_threshold', '4.0', 'Rating threshold for making reviews public'),
('travel_fee_per_mile', '2.00', 'Travel fee per mile over threshold'),
('mileage_fee_per_mile', '1.50', 'Mileage fee per mile over threshold');
