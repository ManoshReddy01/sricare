package com.sricare.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "blood_stock")
@Data
public class BloodStock {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "stock_id")
    private Long stockId;

    @Column(name = "bank_id")
    private Long bankId;

    @Column(name = "blood_group")
    private String bloodGroup;

    @Column(name = "units_available")
    private Integer unitsAvailable;

    @Column(name = "expiry_date")
    private LocalDate expiryDate;

    @Column(name = "last_updated")
    private LocalDateTime lastUpdated;
}
