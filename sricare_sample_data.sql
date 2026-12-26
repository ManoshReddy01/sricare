-- =========================================================
-- SriCare Sample Seed Data
-- Blood Banks and Donors (Hyderabad area, for demo/testing)
-- =========================================================

-- ---------------------------------------------------------
-- Table: blood_banks
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS blood_banks (
    bank_id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    license_id VARCHAR(50) NOT NULL,
    phone VARCHAR(15),
    email VARCHAR(100),
    address VARCHAR(200),
    city VARCHAR(50),
    pincode VARCHAR(10),
    latitude DECIMAL(9,6),
    longitude DECIMAL(9,6),
    verified BOOLEAN DEFAULT TRUE
);

INSERT INTO blood_banks (name, license_id, phone, email, address, city, pincode, latitude, longitude, verified) VALUES
('City Blood Bank', 'BB-TS-1042', '+914023456781', 'contact@citybloodbank.in', 'Near Clock Tower, Secunderabad', 'Hyderabad', '500003', 17.4399, 78.4983, TRUE),
('Red Cross Blood Bank', 'BB-TS-1077', '+914023456782', 'info@redcrossblood.in', 'Basheerbagh', 'Hyderabad', '500029', 17.4012, 78.4737, TRUE),
('Apollo Blood Bank', 'BB-TS-1103', '+914023456783', 'bloodbank@apollohyd.in', 'Jubilee Hills', 'Hyderabad', '500033', 17.4239, 78.4738, TRUE),
('Care Hospital Blood Bank', 'BB-TS-1156', '+914023456784', 'care.bb@carehospitals.in', 'Banjara Hills', 'Hyderabad', '500034', 17.4126, 78.4483, TRUE),
('LifeLine Blood Centre', 'BB-TS-1189', '+914023456785', 'support@lifelinebc.in', 'Kukatpally', 'Hyderabad', '500072', 17.4849, 78.4108, TRUE);

-- ---------------------------------------------------------
-- Table: blood_stock
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS blood_stock (
    stock_id INT PRIMARY KEY AUTO_INCREMENT,
    bank_id INT,
    blood_group VARCHAR(5),
    units_available INT,
    expiry_date DATE,
    FOREIGN KEY (bank_id) REFERENCES blood_banks(bank_id)
);

INSERT INTO blood_stock (bank_id, blood_group, units_available, expiry_date) VALUES
(1, 'O+', 42, '2026-09-15'), (1, 'O-', 3, '2026-08-20'), (1, 'A+', 28, '2026-09-10'), (1, 'B+', 15, '2026-09-05'),
(2, 'O-', 6, '2026-08-25'), (2, 'A+', 10, '2026-09-01'), (2, 'AB+', 4, '2026-08-30'),
(3, 'B-', 5, '2026-09-12'), (3, 'O+', 18, '2026-09-18'), (3, 'AB-', 2, '2026-08-22'),
(4, 'A-', 7, '2026-09-08'), (4, 'O+', 22, '2026-09-20'),
(5, 'O-', 9, '2026-08-28'), (5, 'B+', 12, '2026-09-14');

-- ---------------------------------------------------------
-- Table: donors
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS donors (
    donor_id INT PRIMARY KEY AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    gender VARCHAR(10),
    date_of_birth DATE,
    blood_group VARCHAR(5),
    weight_kg INT,
    phone VARCHAR(15),
    email VARCHAR(100),
    city VARCHAR(50),
    pincode VARCHAR(10),
    latitude DECIMAL(9,6),
    longitude DECIMAL(9,6),
    last_donation_date DATE,
    is_available BOOLEAN DEFAULT TRUE,
    has_chronic_condition BOOLEAN DEFAULT FALSE
);

INSERT INTO donors (full_name, gender, date_of_birth, blood_group, weight_kg, phone, email, city, pincode, latitude, longitude, last_donation_date, is_available, has_chronic_condition) VALUES
('Ravi Kumar', 'Male', '1996-04-12', 'O-', 68, '+919876500001', 'ravi.k@email.com', 'Hyderabad', '500003', 17.4420, 78.4995, '2026-04-08', TRUE, FALSE),
('Sara Mathew', 'Female', '1998-11-02', 'O-', 58, '+919876500002', 'sara.m@email.com', 'Hyderabad', '500029', 17.4030, 78.4750, '2026-03-15', TRUE, FALSE),
('Jai Varma', 'Male', '1994-07-21', 'O-', 74, '+919876500003', 'jai.v@email.com', 'Hyderabad', '500034', 17.4110, 78.4500, '2026-05-01', TRUE, FALSE),
('Ananya Rao', 'Female', '2000-01-30', 'A+', 55, '+919876500004', 'ananya.r@email.com', 'Hyderabad', '500033', 17.4245, 78.4720, '2026-02-20', TRUE, FALSE),
('Kiran Reddy', 'Male', '1990-09-14', 'B+', 80, '+919876500005', 'kiran.r@email.com', 'Hyderabad', '500072', 17.4860, 78.4120, '2026-01-05', TRUE, FALSE),
('Meera Iyer', 'Female', '1997-05-19', 'AB+', 60, '+919876500006', 'meera.i@email.com', 'Hyderabad', '500029', 17.4005, 78.4745, '2025-12-10', FALSE, FALSE),
('Arjun Nair', 'Male', '1993-03-08', 'A-', 72, '+919876500007', 'arjun.n@email.com', 'Hyderabad', '500034', 17.4140, 78.4490, '2026-04-25', TRUE, TRUE),
('Divya Sharma', 'Female', '1999-08-27', 'O+', 56, '+919876500008', 'divya.s@email.com', 'Hyderabad', '500003', 17.4405, 78.4970, '2026-03-30', TRUE, FALSE),
('Rahul Verma', 'Male', '1995-12-11', 'B-', 70, '+919876500009', 'rahul.v@email.com', 'Hyderabad', '500033', 17.4220, 78.4750, '2026-02-14', TRUE, FALSE),
('Priya Singh', 'Female', '1992-06-05', 'AB-', 62, '+919876500010', 'priya.s@email.com', 'Hyderabad', '500072', 17.4830, 78.4090, '2026-01-22', TRUE, FALSE);

-- ---------------------------------------------------------
-- Table: blood_requests (sample emergency requests)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS blood_requests (
    request_id INT PRIMARY KEY AUTO_INCREMENT,
    requester_name VARCHAR(100),
    blood_group VARCHAR(5),
    units_needed INT,
    city VARCHAR(50),
    latitude DECIMAL(9,6),
    longitude DECIMAL(9,6),
    urgency VARCHAR(20),
    status VARCHAR(20) DEFAULT 'Pending',
    request_date DATETIME
);

INSERT INTO blood_requests (requester_name, blood_group, units_needed, city, latitude, longitude, urgency, status, request_date) VALUES
('City General Hospital', 'O-', 2, 'Hyderabad', 17.4415, 78.4980, 'Urgent', 'Pending', '2026-08-08 09:15:00'),
('Ananya Rao', 'A+', 1, 'Hyderabad', 17.4239, 78.4738, 'Normal', 'Fulfilled', '2026-08-05 14:30:00'),
('Care Hospital', 'B-', 3, 'Hyderabad', 17.4126, 78.4483, 'Urgent', 'Pending', '2026-08-08 07:50:00');
