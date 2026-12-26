package com.sricare.backend.repository;

import com.sricare.backend.model.BloodRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BloodRequestRepository extends JpaRepository<BloodRequest, Long> {
    List<BloodRequest> findByDonorId(Long donorId);
    List<BloodRequest> findByPatientId(Long patientId);
    long countByStatus(String status);
}
