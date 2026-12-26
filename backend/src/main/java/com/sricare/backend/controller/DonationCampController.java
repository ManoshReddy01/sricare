package com.sricare.backend.controller;

import com.sricare.backend.dto.CampForwardRequest;
import com.sricare.backend.model.DonationCamp;
import com.sricare.backend.service.DonationCampService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/camps")
public class DonationCampController {

    @Autowired
    private DonationCampService campService;

    @GetMapping("/approved")
    public List<DonationCamp> getApprovedCamps() {
        return campService.getApprovedCamps();
    }

    @PostMapping
    public ResponseEntity<?> createCamp(@RequestBody DonationCamp camp) {
        if (camp.getTitle() == null || camp.getTitle().isBlank() ||
                camp.getDate() == null || camp.getVenue() == null || camp.getVenue().isBlank()) {
            return ResponseEntity.badRequest().body("Title, date and venue are required.");
        }
        DonationCamp created = campService.createCamp(camp);
        return ResponseEntity.ok(created);
    }

    @PatchMapping("/{campId}/approve")
    public ResponseEntity<?> approveCamp(@PathVariable Long campId, @RequestBody Map<String, Long> body) {
        Long adminId = body.get("adminId");
        if (adminId == null) return ResponseEntity.badRequest().body("adminId required");
        DonationCamp camp = campService.approveCamp(campId, adminId);
        if (camp == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(camp);
    }

    @PatchMapping("/{campId}/reject")
    public ResponseEntity<?> rejectCamp(@PathVariable Long campId) {
        DonationCamp camp = campService.rejectCamp(campId);
        if (camp == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(camp);
    }

    @PostMapping("/forward")
    public ResponseEntity<?> forwardCamp(@RequestBody CampForwardRequest req) {
        if (req.getCampId() == null || req.getPostedBy() == null) {
            return ResponseEntity.badRequest().body("campId and postedBy are required");
        }
        DonationCamp camp = campService.forwardCamp(req);
        if (camp == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(camp);
    }

    @GetMapping
    public List<DonationCamp> getAllCamps() {
        return campService.getAllCamps();
    }

    @GetMapping("/by-user/{userId}")
    public List<DonationCamp> getCampsByUser(@PathVariable Long userId) {
        return campService.getCampsByPostedBy(userId);
    }
}
