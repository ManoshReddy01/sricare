package com.sricare.backend.service;

import org.springframework.stereotype.Service;

@Service
public class RankService {

    public String getRank(Integer donationCount) {
        if (donationCount == null || donationCount < 2) return "None";
        if (donationCount == 2) return "Bronze";
        if (donationCount == 3) return "Silver";
        return "Gold"; // 4 or more
    }
}
