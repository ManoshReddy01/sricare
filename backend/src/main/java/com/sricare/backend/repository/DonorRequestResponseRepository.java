package com.sricare.backend.repository;

import com.sricare.backend.model.DonorRequestResponse;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DonorRequestResponseRepository extends JpaRepository<DonorRequestResponse, String> {
    Optional<DonorRequestResponse> findFirstByRequestIdAndDonorId(String requestId, String donorId);
    List<DonorRequestResponse> findByRequestId(String requestId);
}
