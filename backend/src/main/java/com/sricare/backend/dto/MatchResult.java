package com.sricare.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class MatchResult {
    private String type;
    private Long id;
    private String name;
    private String bloodGroup;
    private String city;
    private String phone;
    private Double distanceKm;
    private Integer unitsAvailable;
    private String lastDonationDate;
    private Double latitude;
    private Double longitude;
    private String rank;
}
