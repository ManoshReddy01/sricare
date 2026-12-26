package com.sricare.backend.controller;

import com.sricare.backend.dto.MatchResult;
import com.sricare.backend.service.MatchingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/match")
public class MatchController {

    @Autowired
    private MatchingService matchingService;

    @GetMapping
    public List<MatchResult> findMatches(
            @RequestParam String bloodGroup,
            @RequestParam double latitude,
            @RequestParam double longitude
    ) {
        return matchingService.findMatches(bloodGroup, latitude, longitude);
    }
}
