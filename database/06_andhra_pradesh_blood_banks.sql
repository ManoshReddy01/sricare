-- =========================================================================
-- Andhra Pradesh Verified Real Blood Banks (IRCS / eRaktKosh / Govt. Hubs)
-- Idempotent seed script: skips any bank whose license_id already exists.
-- Note: Stock rows are NOT fabricated as live eRaktKosh counts; update actual
-- units from each partner blood bank dashboard after onboarding.
-- =========================================================================
USE sricare;

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'Government General Hospital Blood Bank (Vijayawada)', 'AP-NTR-GGH-01', '08662576022', 'ggh.vijayawada@sricare.in', 'Old Government Hospital Campus, Governorpet', 'Vijayawada', 'NTR', 'Andhra Pradesh', '520002', '520002', 16.5162, 80.6205, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-NTR-GGH-01');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'Indian Red Cross Society Blood Centre (Vijayawada)', 'AP-NTR-IRCS-02', '08662573669', 'ircs.vijayawada@sricare.in', '#26-5-5, Red Cross Building, G.S. Raju Street, Gandhi Nagar', 'Vijayawada', 'NTR', 'Andhra Pradesh', '520003', '520003', 16.5112, 80.6275, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-NTR-IRCS-02');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'Lions Blood Bank (Vijayawada)', 'AP-NTR-LIONS-03', '08662481122', 'lions.vijayawada@sricare.in', 'Benz Circle Area, Vijayawada', 'Vijayawada', 'NTR', 'Andhra Pradesh', '520010', '520010', 16.5101, 80.6348, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-NTR-LIONS-03');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'Dr. Pattabhi Red Cross Blood Centre (Machilipatnam)', 'AP-KRS-IRCS-04', '7793939660', 'ircs.machilipatnam@sricare.in', 'DM&HO Campus, 21/276, Parasupeta, Opp. S.P. Bungalow', 'Machilipatnam', 'Krishna', 'Andhra Pradesh', '521001', '521001', 16.1875, 81.1389, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-KRS-IRCS-04');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'Government District Headquarters Hospital Blood Centre (Machilipatnam)', 'AP-KRS-DH-05', '08672245040', 'dh.machilipatnam@sricare.in', 'Government Hospital Campus, Machilipatnam', 'Machilipatnam', 'Krishna', 'Andhra Pradesh', '521001', '521001', 16.1828, 81.1345, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-KRS-DH-05');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'Government Area Hospital Blood Bank (Gudivada)', 'AP-KRS-GDV-06', '08674242211', 'area.gudivada@sricare.in', 'Area Hospital Campus, Gudivada', 'Gudivada', 'Krishna', 'Andhra Pradesh', '521301', '521301', 16.4414, 80.9855, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-KRS-GDV-06');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'Government General Hospital Blood Bank (Guntur)', 'AP-GNT-GGH-07', '08632220035', 'ggh.guntur@sricare.in', '1st Floor, GGH Campus, Opp. Railway Station', 'Guntur', 'Guntur', 'Andhra Pradesh', '522001', '522001', 16.3067, 80.4365, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-GNT-GGH-07');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'IRCS Red Cross Blood Bank (Guntur)', 'AP-GNT-IRCS-08', '9505540341', 'ircs.guntur@sricare.in', 'Zilla Parishad Compound, Guntur', 'Guntur', 'Guntur', 'Andhra Pradesh', '522004', '522004', 16.3095, 80.4401, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-GNT-IRCS-08');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'King George Hospital Blood Bank (Visakhapatnam)', 'AP-VSP-KGH-09', '08912564891', 'kgh.vizag@sricare.in', 'KGH Down Road, Maharanipeta', 'Visakhapatnam', 'Visakhapatnam', 'Andhra Pradesh', '530002', '530002', 17.7098, 83.3046, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-VSP-KGH-09');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'Indian Red Cross Society Blood Bank (Visakhapatnam)', 'AP-VSP-IRCS-10', '08912703953', 'ircs.vizag@sricare.in', 'D.No 14-35-4, Red Cross Building, Behind Collectorate', 'Visakhapatnam', 'Visakhapatnam', 'Andhra Pradesh', '530002', '530002', 17.7124, 83.3022, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-VSP-IRCS-10');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'SVRRGGH Model Blood Bank (Tirupati)', 'AP-TPT-SVRR-11', '08772287777', 'svrr.tirupati@sricare.in', 'SVRR Government General Hospital Campus, Alipiri Road', 'Tirupati', 'Tirupati', 'Andhra Pradesh', '517507', '517507', 13.6444, 79.4070, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-TPT-SVRR-11');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'Rotary Club Blood Bank (Kakinada)', 'AP-KKD-ROT-12', '08842375111', 'rotary.kakinada@sricare.in', 'Main Road Area, Kakinada', 'Kakinada', 'Kakinada', 'Andhra Pradesh', '533001', '533001', 16.9556, 82.2381, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-KKD-ROT-12');

INSERT INTO blood_banks (id, name, license_id, phone, email, address, city, district, state, pincode, pin_code, latitude, longitude, verified, created_at, updated_at)
SELECT UUID(), 'NTR Blood Bank (Rajahmundry)', 'AP-EG-NTR-13', '08832437777', 'ntr.rajahmundry@sricare.in', 'Danavaipeta Central Area, Rajahmundry', 'Rajahmundry', 'East Godavari', 'Andhra Pradesh', '533103', '533103', 17.0071, 81.7889, TRUE, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM blood_banks WHERE license_id = 'AP-EG-NTR-13');

-- Set real town-center coordinates & state/district for existing AP banks with NULL coordinates
UPDATE blood_banks SET latitude = 16.3490, longitude = 81.0376, district = 'Krishna', state = 'Andhra Pradesh' WHERE LOWER(city) = 'gudlavalleru' AND latitude IS NULL;
UPDATE blood_banks SET latitude = 16.1875, longitude = 81.1389, district = 'Krishna', state = 'Andhra Pradesh' WHERE LOWER(city) = 'machilipatnam' AND latitude IS NULL;
UPDATE blood_banks SET state = 'Telangana' WHERE LOWER(city) = 'hyderabad' AND state IS NULL;
