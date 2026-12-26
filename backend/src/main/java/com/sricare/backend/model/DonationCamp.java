package com.sricare.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "donation_camps")
@Data
public class DonationCamp {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "camp_id")
    private Long campId;

    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    private LocalDate date;

    private String time;

    private String venue;

    private String city;

    private String address;

    private Double latitude;

    private Double longitude;

    private String phone;

    @Column(name = "contact_person")
    private String contactPerson;

    @Column(name = "blood_groups_needed")
    private String bloodGroupsNeeded;

    @Column(name = "posted_by")
    private Long postedBy;

    @Column(name = "posted_by_role")
    private String postedByRole;

    @Column(name = "status")
    private String status;

    @Column(name = "approved_by")
    private Long approvedBy;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "is_active")
    private Boolean isActive = true;
}
