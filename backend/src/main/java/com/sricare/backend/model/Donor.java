package com.sricare.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;

@Entity
@Table(name = "donors")
@Data
public class Donor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "donor_id")
    private Long donorId;

    @Column(name = "full_name")
    private String fullName;

    private String gender;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(name = "blood_group")
    private String bloodGroup;

    @Column(name = "weight_kg")
    private Integer weightKg;

    private String phone;
    private String email;
    private String city;
    private String pincode;
    private Double latitude;
    private Double longitude;

    @Column(name = "last_donation_date")
    private LocalDate lastDonationDate;

    @Column(name = "is_available")
    private Boolean isAvailable;

    @Column(name = "has_chronic_condition")
    private Boolean hasChronicCondition;

    @Column(name = "donation_count")
    private Integer donationCount;
}
