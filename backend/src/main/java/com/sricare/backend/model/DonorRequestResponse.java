package com.sricare.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Entity
@Table(name = "donor_request_responses")
@Data
public class DonorRequestResponse {
    @Id
    @Column(name = "id", nullable = false)
    private String id;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "distance_km")
    private Double distanceKm;

    @Column(name = "notes", columnDefinition = "text")
    private String notes;

    @Column(name = "responded_at")
    private LocalDateTime respondedAt;

    private String status;

    @Column(name = "request_id", nullable = false)
    private String requestId;

    @Column(name = "donor_id", nullable = false)
    private String donorId;
}
