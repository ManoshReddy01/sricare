package com.sricare.backend.model;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "blood_banks")
@Data
public class BloodBank {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "bank_id")
    private Long bankId;

    private String name;

    @Column(name = "license_id")
    private String licenseId;

    private String phone;
    private String email;
    private String address;
    private String city;
    private String pincode;
    private Double latitude;
    private Double longitude;
    private Boolean verified;
}
