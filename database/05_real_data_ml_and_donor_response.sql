-- SriCare real-data ML / donor-response migration notes
-- Safe to run against an existing sricare database after taking a backup.
CREATE TABLE IF NOT EXISTS donor_request_responses (
    id VARCHAR(255) NOT NULL PRIMARY KEY,
    created_at DATETIME(6) NULL,
    distance_km DOUBLE NULL,
    notes TEXT NULL,
    responded_at DATETIME(6) NULL,
    status VARCHAR(255) NULL,
    request_id VARCHAR(255) NOT NULL,
    donor_id VARCHAR(255) NOT NULL,
    INDEX idx_drr_request_id (request_id),
    INDEX idx_drr_donor_id (donor_id)
);

-- Note: Legacy Hibernate schema created FK `FK1wx4d3hdy6xmglxvtmb53bitx` referencing
-- an empty `donor_profiles(id)` table. Drop it if present so numeric `donors.donor_id`
-- values from `blood_requests_direct` can be logged cleanly:
-- ALTER TABLE donor_request_responses DROP FOREIGN KEY FK1wx4d3hdy6xmglxvtmb53bitx;

-- No historical response or hospital-request rows are fabricated.
