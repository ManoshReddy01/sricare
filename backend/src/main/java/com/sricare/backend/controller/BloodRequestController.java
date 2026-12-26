package com.sricare.backend.controller;

import com.sricare.backend.model.BloodRequest;
import com.sricare.backend.model.DonorRequestResponse;
import com.sricare.backend.repository.BloodRequestRepository;
import com.sricare.backend.repository.DonorRequestResponseRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/requests")
public class BloodRequestController {

    @Autowired
    private BloodRequestRepository requestRepository;

    @Autowired
    private DonorRequestResponseRepository responseRepository;

    @PostMapping
    public BloodRequest createRequest(@RequestBody BloodRequest request) {
        request.setStatus("PENDING");
        request.setCreatedAt(LocalDateTime.now());
        return requestRepository.save(request);
    }

    @GetMapping("/donor/{donorId}")
    public List<BloodRequest> getRequestsForDonor(@PathVariable Long donorId) {
        return requestRepository.findByDonorId(donorId);
    }

    @GetMapping("/patient/{patientId}")
    public List<BloodRequest> getRequestsForPatient(@PathVariable Long patientId) {
        return requestRepository.findByPatientId(patientId);
    }

    @PatchMapping("/{requestId}/status")
    @Transactional
    public BloodRequest updateStatus(@PathVariable Long requestId, @RequestBody StatusUpdate update) {
        BloodRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request not found"));
        String newStatus = update.getStatus() == null ? "" : update.getStatus().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("ACCEPTED", "DECLINED").contains(newStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Allowed donor responses are ACCEPTED or DECLINED");
        }
        if (!"PENDING".equalsIgnoreCase(req.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only pending requests can receive a donor response");
        }
        LocalDateTime now = LocalDateTime.now();
        if (req.getDonorId() != null) {
            String donorId = String.valueOf(req.getDonorId());
            DonorRequestResponse response = responseRepository
                    .findFirstByRequestIdAndDonorId(String.valueOf(requestId), donorId)
                    .orElseGet(() -> {
                        DonorRequestResponse created = new DonorRequestResponse();
                        created.setId(UUID.randomUUID().toString());
                        created.setCreatedAt(now);
                        created.setRequestId(String.valueOf(requestId));
                        created.setDonorId(donorId);
                        return created;
                    });
            response.setStatus(newStatus);
            response.setRespondedAt(now);
            responseRepository.save(response);
        }
        req.setStatus(newStatus);
        return requestRepository.save(req);
    }

    @GetMapping("/{requestId}/responses")
    public List<DonorRequestResponse> getResponses(@PathVariable Long requestId) {
        return responseRepository.findByRequestId(String.valueOf(requestId));
    }

    public static class StatusUpdate {
        private String status;
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
    }
}
