package com.sricare.backend.controller;

import com.sricare.backend.dto.StockAdjustRequest;
import com.sricare.backend.model.BloodBank;
import com.sricare.backend.model.BloodRequest;
import com.sricare.backend.model.BloodStock;
import com.sricare.backend.repository.BloodBankRepository;
import com.sricare.backend.repository.BloodRequestRepository;
import com.sricare.backend.repository.BloodStockRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
public class BloodBankController {

    private static final int STALE_HOURS = 10;

    @Autowired
    private BloodBankRepository bloodBankRepository;

    @Autowired
    private BloodStockRepository bloodStockRepository;

    @Autowired
    private BloodRequestRepository bloodRequestRepository;

    @GetMapping("/api/bloodbanks")
    public List<BloodBank> getAllBanks() {
        return bloodBankRepository.findAll();
    }

    @PostMapping("/api/bloodbanks")
    public BloodBank registerBank(@RequestBody BloodBank bank) {
        return bloodBankRepository.save(bank);
    }

    @GetMapping("/api/bloodbanks/{bankId}/stock")
    public List<BloodStock> getStockForBank(@PathVariable Long bankId) {
        return bloodStockRepository.findAll().stream()
                .filter(s -> s.getBankId().equals(bankId))
                .toList();
    }

    @PostMapping("/api/bloodbanks/{bankId}/stock")
    public BloodStock addOrUpdateStock(@PathVariable Long bankId, @RequestBody BloodStock stock) {
        List<BloodStock> existing = bloodStockRepository.findAll().stream()
                .filter(s -> s.getBankId().equals(bankId) && s.getBloodGroup().equals(stock.getBloodGroup()))
                .toList();

        if (!existing.isEmpty()) {
            BloodStock current = existing.get(0);
            int currentUnits = current.getUnitsAvailable() != null ? current.getUnitsAvailable() : 0;
            int addedUnits = stock.getUnitsAvailable() != null ? stock.getUnitsAvailable() : 0;
            current.setUnitsAvailable(currentUnits + addedUnits);
            if (stock.getExpiryDate() != null) {
                current.setExpiryDate(stock.getExpiryDate());
            }
            current.setLastUpdated(LocalDateTime.now());
            return bloodStockRepository.save(current);
        } else {
            stock.setBankId(bankId);
            stock.setLastUpdated(LocalDateTime.now());
            return bloodStockRepository.save(stock);
        }
    }

    @PostMapping("/api/bloodbanks/{bankId}/stock/adjust")
    public ResponseEntity<?> adjustStock(@PathVariable Long bankId, @RequestBody StockAdjustRequest req) {
        if (req.getBloodGroup() == null || req.getBloodGroup().isBlank()
                || req.getUnitsChange() == null || req.getUnitsChange() == 0) {
            return ResponseEntity.badRequest().body("Choose a blood group and enter a number of units above zero.");
        }

        List<BloodStock> existing = bloodStockRepository.findAll().stream()
                .filter(s -> s.getBankId().equals(bankId) && s.getBloodGroup().equals(req.getBloodGroup()))
                .toList();

        int change = req.getUnitsChange();

        if (existing.isEmpty()) {
            if (change < 0) {
                return ResponseEntity.badRequest()
                        .body("No stock is recorded for " + req.getBloodGroup() + ", so there is nothing to remove.");
            }
            BloodStock created = new BloodStock();
            created.setBankId(bankId);
            created.setBloodGroup(req.getBloodGroup());
            created.setUnitsAvailable(change);
            created.setExpiryDate(req.getExpiryDate());
            created.setLastUpdated(LocalDateTime.now());
            return ResponseEntity.ok(bloodStockRepository.save(created));
        }

        BloodStock current = existing.get(0);
        int total = existing.stream()
                .mapToInt(s -> s.getUnitsAvailable() != null ? s.getUnitsAvailable() : 0)
                .sum();

        int newTotal = total + change;
        if (newTotal < 0) {
            return ResponseEntity.badRequest()
                    .body("Cannot remove " + (-change) + " units of " + req.getBloodGroup()
                            + "; only " + total + " in stock.");
        }

        if (existing.size() > 1) {
            bloodStockRepository.deleteAll(existing.subList(1, existing.size()));
        }

        current.setUnitsAvailable(newTotal);
        if (change > 0 && req.getExpiryDate() != null) {
            current.setExpiryDate(req.getExpiryDate());
        }
        current.setLastUpdated(LocalDateTime.now());
        return ResponseEntity.ok(bloodStockRepository.save(current));
    }

    @GetMapping("/api/bloodbanks/{bankId}/stock-alerts")
    public List<BloodStock> getStaleStock(@PathVariable Long bankId) {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(STALE_HOURS);
        return bloodStockRepository.findAll().stream()
                .filter(s -> s.getBankId().equals(bankId))
                .filter(s -> s.getLastUpdated() == null || s.getLastUpdated().isBefore(cutoff))
                .toList();
    }

    @GetMapping("/api/bloodbanks/{bankId}/incoming-alerts")
    public List<BloodRequest> getRecentRequests(@PathVariable Long bankId) {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(1);
        return bloodRequestRepository.findAll().stream()
                .filter(r -> "PENDING".equals(r.getStatus()))
                .filter(r -> r.getCreatedAt() != null && r.getCreatedAt().isAfter(cutoff))
                .toList();
    }
}
