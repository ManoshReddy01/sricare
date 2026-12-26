-- =========================================================
-- SriCare New Features Migration
-- Run after 01_sample_data.sql and 02_schema_additions.sql
-- =========================================================

USE sricare;

-- ---------------------------------------------------------
-- Add columns to users table for password reset + Google sign-in
-- (MySQL 8.0 compatible: run once; if a column already exists, skip that line)
-- ---------------------------------------------------------
ALTER TABLE users ADD COLUMN reset_token VARCHAR(255);
ALTER TABLE users ADD COLUMN reset_token_expiry DATETIME;
ALTER TABLE users ADD COLUMN google_id VARCHAR(255);
ALTER TABLE users ADD COLUMN provider VARCHAR(20) DEFAULT 'LOCAL';

-- ---------------------------------------------------------
-- Default Admin User (admin@sricare.in / sricareadmin)
-- Password is BCrypt hash of 'sricareadmin' (cost 10)
-- ---------------------------------------------------------
INSERT IGNORE INTO users (email, password, role, provider, linked_id)
VALUES ('admin@sricare.in', '$2b$10$9InURbVgcEDlq4OHKa2pAeVy.iCsQEXFSZ37XWiBinio/Bb.vPgzm', 'ADMIN', 'LOCAL', NULL);

-- ---------------------------------------------------------
-- Donation camps table
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS donation_camps (
    camp_id BIGINT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    date DATE NOT NULL,
    time VARCHAR(50),
    venue VARCHAR(200) NOT NULL,
    city VARCHAR(100),
    address VARCHAR(300),
    latitude DECIMAL(9,6),
    longitude DECIMAL(9,6),
    phone VARCHAR(20),
    contact_person VARCHAR(100),
    blood_groups_needed VARCHAR(100),
    posted_by BIGINT,
    posted_by_role VARCHAR(20),
    status VARCHAR(20) DEFAULT 'PENDING',
    approved_by BIGINT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

-- ---------------------------------------------------------
-- Sample donation camps (preloaded for demo)
-- ---------------------------------------------------------
INSERT INTO donation_camps (title, description, date, time, venue, city, address, latitude, longitude, phone, contact_person, blood_groups_needed, posted_by, posted_by_role, status, approved_by, is_active) VALUES
('World Blood Donor Day Camp', 'Join us to celebrate World Blood Donor Day. All blood groups welcome.', '2026-06-14', '09:00-15:00', 'Community Hall, Banjara Hills', 'Hyderabad', 'Road No. 2, Banjara Hills', 17.4126, 78.4483, '+914023456781', 'Dr. Reddy', 'O+,O-,A+,A-,B+,B-', NULL, 'ADMIN', 'APPROVED', 1, TRUE),
('Monsoon Emergency Blood Drive', 'Stock up before the monsoon season. Urgent need for O- and B-.', '2026-07-01', '10:00-16:00', 'City Blood Bank, Secunderabad', 'Hyderabad', 'Near Clock Tower', 17.4399, 78.4983, '+914023456782', 'Ms. Lakshmi', 'O-,B-,AB-', NULL, 'ADMIN', 'APPROVED', 1, TRUE),
('Student Blood Donation Camp', 'College students encouraged to donate. Certificate provided.', '2026-08-15', '09:30-14:00', 'Engineering College Auditorium', 'Hyderabad', 'Kukatpally', 17.4849, 78.4108, '+914023456783', 'Prof. Kumar', 'A+,B+,O+,AB+', NULL, 'ADMIN', 'APPROVED', 1, TRUE),
('Corporate Blood Drive - Tech Park', 'Open to all employees and visitors. Refreshments provided.', '2026-09-05', '10:00-17:00', 'HITEC City Convention Center', 'Hyderabad', 'HITEC City, Madhapur', 17.4474, 78.3764, '+914023456784', 'HR Team', 'All groups', NULL, 'ADMIN', 'APPROVED', 1, TRUE),
('Festival Season Blood Camp', 'Prepare for the festival season. Every donation saves 3 lives.', '2026-10-20', '08:00-14:00', 'Red Cross Blood Bank', 'Hyderabad', 'Basheerbagh', 17.4012, 78.4737, '+914023456785', 'Mr. Venkat', 'O-,O+,A-,A+', NULL, 'ADMIN', 'APPROVED', 1, TRUE),
('Women\'s Health Blood Donation Camp', 'Special camp for women donors. Free hemoglobin check.', '2026-11-10', '09:00-13:00', 'Women\'s College, Koti', 'Hyderabad', 'Koti', 17.3916, 78.4856, '+914023456786', 'Dr. Priya', 'A+,B+,O+,AB+', NULL, 'ADMIN', 'APPROVED', 1, TRUE);

-- ---------------------------------------------------------
-- Indexes for performance (MySQL 8.0 compatible)
-- ---------------------------------------------------------
CREATE INDEX idx_donation_camps_status ON donation_camps(status);
CREATE INDEX idx_donation_camps_active ON donation_camps(is_active);
CREATE INDEX idx_donation_camps_date ON donation_camps(date);
CREATE INDEX idx_donation_camps_posted_by ON donation_camps(posted_by);
