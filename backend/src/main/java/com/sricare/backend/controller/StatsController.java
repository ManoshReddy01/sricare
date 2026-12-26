package com.sricare.backend.controller;

import com.sricare.backend.repository.BloodBankRepository;
import com.sricare.backend.repository.DonorRepository;
import com.sricare.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/stats")
public class StatsController {

    @Autowired
    private DonorRepository donorRepository;

    @Autowired
    private BloodBankRepository bloodBankRepository;

    @Autowired
    private UserRepository userRepository;

    // Real counts shown on the landing page
    @GetMapping
    public Map<String, Object> getStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("donors", donorRepository.count());
        stats.put("bloodBanks", bloodBankRepository.count());
        stats.put("hospitals", userRepository.countByRole("HOSPITAL"));
        stats.put("donations", donorRepository.totalDonations());
        return stats;
    }
}
