package com.sricare.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class OptimizedMatchResult {
    private String type; // "BLOOD_BANK" or "DONOR"
    private Long id;
    private String name;
    private String bloodGroup;
    private String compatibilityType; // "EXACT" or "COMPATIBLE"
    private String city;
    private String phone;
    private Double distanceKm;
    private Integer unitsAvailable;
    private String lastDonationDate;
    private Double latitude;
    private Double longitude;
    private String rank;

    // Multi-criteria scoring & XAI
    private Double matchScore; // 0..100
    private Double responseLikelihood; // 0..1
    private String explanation;
    private Map<String, Double> contributions; // normalized percentages summing to 100
}
