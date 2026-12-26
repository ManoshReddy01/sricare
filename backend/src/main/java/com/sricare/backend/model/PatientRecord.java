package com.sricare.backend.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;

@Entity
@Table(name = "patient_records")
@Data
public class PatientRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "record_id")
    private Long recordId;

    @Column(name = "patient_id")
    private Long patientId;

    @Column(name = "record_type")
    private String recordType;

    @Column(name = "record_date")
    private LocalDate recordDate;

    @Column(name = "doctor_or_department")
    private String doctorOrDepartment;

    private String notes;

    @Column(name = "hospital_name")
    private String hospitalName;

    @Column(name = "image_data", columnDefinition = "LONGTEXT")
    private String imageData;
}
