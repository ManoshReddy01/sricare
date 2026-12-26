package com.sricare.backend.controller;

import com.sricare.backend.model.Donor;
import com.sricare.backend.repository.DonorRepository;
import com.sricare.backend.service.RankService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/donors")
public class DonorController {

    @Autowired
    private DonorRepository donorRepository;

    @Autowired
    private RankService rankService;

    @GetMapping
    public List<Donor> getAllDonors() {
        return donorRepository.findAll();
    }

    @PostMapping
    public Donor createDonor(@RequestBody Donor donor) {
        return donorRepository.save(donor);
    }

    @GetMapping("/{donorId}")
    public Map<String, Object> getDonorWithRank(@PathVariable Long donorId) {
        Donor donor = donorRepository.findById(donorId)
                .orElseThrow(() -> new RuntimeException("Donor not found"));
        Map<String, Object> result = new HashMap<>();
        result.put("donor", donor);
        result.put("rank", rankService.getRank(donor.getDonationCount()));
        return result;
    }

    @PatchMapping("/{donorId}/record-donation")
    public Map<String, Object> recordDonation(@PathVariable Long donorId) {
        Donor donor = donorRepository.findById(donorId)
                .orElseThrow(() -> new RuntimeException("Donor not found"));
        int current = donor.getDonationCount() != null ? donor.getDonationCount() : 0;
        donor.setDonationCount(current + 1);
        donor.setLastDonationDate(LocalDate.now());
        donorRepository.save(donor);

        Map<String, Object> result = new HashMap<>();
        result.put("donor", donor);
        result.put("rank", rankService.getRank(donor.getDonationCount()));
        return result;
    }
}
