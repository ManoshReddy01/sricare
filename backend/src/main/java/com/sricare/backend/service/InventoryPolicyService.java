package com.sricare.backend.service;

import com.sricare.backend.model.BloodStock;
import com.sricare.backend.repository.BloodStockRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Adaptive inventory alert & mobilization policy engine.
 * Combines stock level, update staleness, and 7-day forecasted demand to reduce alert fatigue.
 */
@Service
public class InventoryPolicyService {

    private static final List<String> GROUPS = List.of("O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+");

    @Autowired
    private BloodStockRepository bloodStockRepository;

    @Autowired
    private ForecastService forecastService;

    public Map<String, Object> recommendForBank(Long bankId) {
        List<BloodStock> rows = bloodStockRepository.findAll().stream()
                .filter(s -> Objects.equals(s.getBankId(), bankId))
                .toList();

        List<Map<String, Object>> actions = new ArrayList<>();
        int criticalCount = 0;
        int staleCount = 0;
        int normalCount = 0;

        for (String group : GROUPS) {
            List<BloodStock> gRows = rows.stream().filter(r -> group.equals(r.getBloodGroup())).toList();
            if (gRows.isEmpty()) continue;

            int units = gRows.stream().mapToInt(r -> r.getUnitsAvailable() != null ? r.getUnitsAvailable() : 0).sum();
            LocalDateTime newest = gRows.stream()
                    .map(BloodStock::getLastUpdated)
                    .filter(Objects::nonNull)
                    .max(LocalDateTime::compareTo)
                    .orElse(null);

            long hoursSinceUpdate = newest != null ? Duration.between(newest, LocalDateTime.now()).toHours() : 999;
            Map<String, Object> fc = forecastService.forecastDemand(group, 7, "Hyderabad");
            double daysCoverage = ((Number) fc.get("daysOfCoverage")).doubleValue();
            double forecast7d = ((Number) fc.get("totalForecastedDemand")).doubleValue();

            String action;
            String reason;
            int priority;

            if (units <= 2 || (units < 5 && daysCoverage < 3.0)) {
                action = "EMERGENCY_TRANSFER";
                reason = "Only " + units + " units left against " + forecast7d + "u 7-day demand.";
                priority = 1;
                criticalCount++;
            } else if (units < 5 || daysCoverage < 5.0) {
                action = "MOBILIZE_DONORS";
                reason = "Low buffer (" + units + " units, ~" + daysCoverage + "d system coverage).";
                priority = 2;
                criticalCount++;
            } else if (hoursSinceUpdate >= 10) {
                action = "STALE_UPDATE_ALERT";
                reason = "Last updated " + hoursSinceUpdate + "h ago (threshold 10h).";
                priority = 3;
                staleCount++;
            } else {
                action = "NORMAL";
                reason = "Healthy stock (" + units + " units), updated " + hoursSinceUpdate + "h ago.";
                priority = 4;
                normalCount++;
            }

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("bloodGroup", group);
            item.put("unitsAvailable", units);
            item.put("hoursSinceUpdate", hoursSinceUpdate);
            item.put("forecast7DayDemand", forecast7d);
            item.put("action", action);
            item.put("priority", priority);
            item.put("reason", reason);
            actions.add(item);
        }

        actions.sort(Comparator.comparingInt(a -> (Integer) a.get("priority")));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("bankId", bankId);
        result.put("criticalActions", criticalCount);
        result.put("staleActions", staleCount);
        result.put("healthyGroups", normalCount);
        result.put("policyVersion", "sricare-adaptive-policy-v1.0");
        result.put("recommendations", actions);
        return result;
    }
}
