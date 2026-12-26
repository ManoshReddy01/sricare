package com.sricare.backend.controller;

import com.sricare.backend.model.BloodBank;
import com.sricare.backend.model.DonationCamp;
import com.sricare.backend.model.User;
import com.sricare.backend.repository.BloodBankRepository;
import com.sricare.backend.repository.BloodRequestRepository;
import com.sricare.backend.repository.BloodStockRepository;
import com.sricare.backend.repository.DonorRepository;
import com.sricare.backend.repository.PatientRepository;
import com.sricare.backend.repository.UserRepository;
import com.sricare.backend.service.DonationCampService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DonorRepository donorRepository;

    @Autowired
    private PatientRepository patientRepository;

    @Autowired
    private BloodBankRepository bloodBankRepository;

    @Autowired
    private BloodStockRepository bloodStockRepository;

    @Autowired
    private BloodRequestRepository bloodRequestRepository;

    @Autowired
    private DonationCampService campService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @GetMapping("/stats")
    public Map<String, Object> getStats() {
        Map<String, Object> stats = new LinkedHashMap<>();

        Map<String, Long> usersByRole = Arrays.asList("PATIENT", "DONOR", "BLOODBANK", "HOSPITAL", "ADMIN")
                .stream()
                .collect(Collectors.toMap(r -> r, userRepository::countByRole));
        stats.put("usersByRole", usersByRole);

        stats.put("totalDonors", donorRepository.count());
        stats.put("totalPatients", patientRepository.count());
        stats.put("totalBloodBanks", bloodBankRepository.count());
        stats.put("totalHospitals", userRepository.countByRole("HOSPITAL"));

        List<Object[]> stockSummary = bloodStockRepository.getStockSummary();
        Map<String, Integer> stockByGroup = new LinkedHashMap<>();
        List<String> groups = List.of("O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-");
        for (String g : groups) stockByGroup.put(g, 0);
        for (Object[] row : stockSummary) {
            String group = (String) row[0];
            Number units = (Number) row[1];
            if (group != null) stockByGroup.put(group, units.intValue());
        }
        stats.put("stockByGroup", stockByGroup);

        long totalRequests = bloodRequestRepository.count();
        long pendingRequests = bloodRequestRepository.countByStatus("PENDING");
        long acceptedRequests = bloodRequestRepository.countByStatus("ACCEPTED");
        long completedRequests = bloodRequestRepository.countByStatus("COMPLETED");
        stats.put("totalRequests", totalRequests);
        stats.put("pendingRequests", pendingRequests);
        stats.put("acceptedRequests", acceptedRequests);
        stats.put("completedRequests", completedRequests);

        Long totalDonations = donorRepository.totalDonations();
        stats.put("totalDonations", totalDonations != null ? totalDonations : 0L);

        stats.put("pendingCamps", campService.getAllCamps().stream().filter(c -> "PENDING".equals(c.getStatus())).count());
        stats.put("approvedCamps", campService.getAllCamps().stream().filter(c -> "APPROVED".equals(c.getStatus())).count());

        return stats;
    }

    @PostMapping("/bloodbanks")
    public ResponseEntity<?> addBloodBank(@RequestBody Map<String, Object> body) {
        String name = body.get("name") != null ? body.get("name").toString().trim() : null;
        String email = body.get("email") != null ? body.get("email").toString().trim() : null;
        String licenseId = body.get("licenseId") != null ? body.get("licenseId").toString().trim() : null;
        String password = body.get("password") != null ? body.get("password").toString() : null;

        if (name == null || name.isBlank() ||
                email == null || email.isBlank() ||
                licenseId == null || licenseId.isBlank()) {
            return ResponseEntity.badRequest().body("Name, email and license ID are required.");
        }
        if (userRepository.findByEmail(email).isPresent()) {
            return ResponseEntity.badRequest().body("Email already in use.");
        }

        BloodBank bank = new BloodBank();
        bank.setName(name);
        bank.setEmail(email);
        bank.setLicenseId(licenseId);
        bank.setPhone(body.get("phone") != null ? body.get("phone").toString() : null);
        bank.setAddress(body.get("address") != null ? body.get("address").toString() : null);
        bank.setCity(body.get("city") != null ? body.get("city").toString() : null);
        bank.setPincode(body.get("pincode") != null ? body.get("pincode").toString() : null);
        if (body.get("latitude") != null && !body.get("latitude").toString().isBlank()) {
            bank.setLatitude(Double.valueOf(body.get("latitude").toString()));
        }
        if (body.get("longitude") != null && !body.get("longitude").toString().isBlank()) {
            bank.setLongitude(Double.valueOf(body.get("longitude").toString()));
        }
        bank.setVerified(true);

        BloodBank saved = bloodBankRepository.save(bank);

        if (password != null && !password.isBlank()) {
            User user = new User();
            user.setEmail(email);
            user.setPassword(passwordEncoder.encode(password));
            user.setRole("BLOODBANK");
            user.setLinkedId(saved.getBankId());
            user.setProvider("LOCAL");
            userRepository.save(user);
        }

        return ResponseEntity.ok(saved);
    }

    @GetMapping("/camps/pending")
    public List<DonationCamp> getPendingCamps() {
        return campService.getAllCamps().stream()
                .filter(c -> "PENDING".equals(c.getStatus()))
                .toList();
    }

    @PatchMapping("/camps/{campId}/approve")
    public ResponseEntity<?> approveCamp(@PathVariable Long campId, @RequestBody Map<String, Long> body) {
        Long adminId = body.get("adminId");
        if (adminId == null) return ResponseEntity.badRequest().body("adminId required");
        DonationCamp camp = campService.approveCamp(campId, adminId);
        if (camp == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(camp);
    }

    @PatchMapping("/camps/{campId}/reject")
    public ResponseEntity<?> rejectCamp(@PathVariable Long campId) {
        DonationCamp camp = campService.rejectCamp(campId);
        if (camp == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(camp);
    }

    @GetMapping("/camps")
    public List<DonationCamp> getAllCamps() {
        return campService.getAllCamps();
    }
}
