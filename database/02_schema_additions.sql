-- Run AFTER 01_sample_data.sql.
-- Spring Boot (spring.jpa.hibernate.ddl-auto=update) creates most of these automatically
-- the first time the backend starts, so this file is only needed if you want to create
-- them by hand or something is missing.

USE sricare;

CREATE TABLE IF NOT EXISTS users (
    user_id BIGINT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    linked_id BIGINT
);

CREATE TABLE IF NOT EXISTS patients (
    patient_id BIGINT PRIMARY KEY AUTO_INCREMENT,
    full_name VARCHAR(255),
    gender VARCHAR(255),
    date_of_birth DATE,
    phone VARCHAR(255),
    email VARCHAR(255),
    city VARCHAR(255),
    pincode VARCHAR(255),
    blood_group VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS patient_records (
    record_id BIGINT PRIMARY KEY AUTO_INCREMENT,
    patient_id BIGINT NOT NULL,
    record_type VARCHAR(30) NOT NULL,
    record_date DATE,
    doctor_or_department VARCHAR(100),
    notes TEXT,
    hospital_name VARCHAR(100),
    image_data LONGTEXT,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
);

CREATE TABLE IF NOT EXISTS blood_requests_direct (
    request_id BIGINT PRIMARY KEY AUTO_INCREMENT,
    patient_id BIGINT,
    patient_name VARCHAR(255),
    patient_phone VARCHAR(255),
    patient_latitude DOUBLE,
    patient_longitude DOUBLE,
    donor_id BIGINT NOT NULL,
    blood_group VARCHAR(5),
    status VARCHAR(20) DEFAULT 'PENDING',
    created_at DATETIME
);

-- New columns added to tables from the sample data file.
-- (If a column already exists, MySQL will report an error for that line; just skip it.)
ALTER TABLE donors ADD COLUMN donation_count INT DEFAULT 0;
ALTER TABLE blood_stock ADD COLUMN last_updated DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;
