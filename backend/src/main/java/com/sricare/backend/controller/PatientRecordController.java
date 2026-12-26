package com.sricare.backend.controller;

import com.sricare.backend.model.PatientRecord;
import com.sricare.backend.repository.PatientRecordRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/records")
public class PatientRecordController {

    @Autowired
    private PatientRecordRepository recordRepository;

    // Hospital staff adds a new record
    @PostMapping
    public PatientRecord addRecord(@RequestBody PatientRecord record) {
        return recordRepository.save(record);
    }

    // Patient (or hospital) views all records for a specific patient
    @GetMapping("/patient/{patientId}")
    public List<PatientRecord> getRecordsForPatient(@PathVariable Long patientId) {
        return recordRepository.findByPatientId(patientId);
    }
}
