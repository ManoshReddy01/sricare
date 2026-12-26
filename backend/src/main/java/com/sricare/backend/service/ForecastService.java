package com.sricare.backend.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.sricare.backend.repository.BloodRequestRepository;
import com.sricare.backend.repository.BloodStockRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Hybrid Blood Demand Forecaster:
 * 1) Calls the Python real-data XGBoost service (/api/forecast) trained strictly on sricare.blood_requests.
 * 2) When real hospital-request history is insufficient (HTTP 422) or the ML service is offline,
 *    falls back cleanly to a transparent seasonal stock-coverage baseline clearly flagged as
 *    modelSource = "BASELINE_ESTIMATE" (isFallback = true, fallbackReason = ...).
 */
@Service
public class ForecastService {

    private static final Map<String, Double> GROUP_SHARE = Map.of(
            "O+", 0.34,
            "B+", 0.28,
            "A+", 0.21,
            "AB+", 0.06,
            "O-", 0.04,
            "B-", 0.03,
            "A-", 0.025,
            "AB-", 0.015
    );

    private static final Map<String, Double> COMPONENT_SHARE = Map.of(
            "PRBC", 0.48,
            "PLATELETS", 0.24,
            "PLASMA", 0.18,
            "WHOLE_BLOOD", 0.10
    );

    private static final Map<String, String> COMPONENT_LABEL = Map.of(
            "PRBC", "PRBC (Red Blood Cells)",
            "PLATELETS", "Platelets (PLT)",
            "PLASMA", "Plasma (FFP)",
            "WHOLE_BLOOD", "Whole Blood"
    );

    @Autowired
    private BloodStockRepository bloodStockRepository;

    @Autowired
    private BloodRequestRepository bloodRequestRepository;

    @Value("${ml.service.url:http://127.0.0.1:8001}")
    private String mlServiceUrl;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    public Map<String, Object> forecastDemand(String bloodGroup, int horizonDays, String region) {
        return forecastDemand(bloodGroup, horizonDays, region, "ALL");
    }

    public Map<String, Object> forecastDemand(String bloodGroup, int horizonDays, String region, String component) {
        String g = bloodGroup.trim().toUpperCase(Locale.ROOT);
        int horizon = Math.max(1, Math.min(30, horizonDays));
        String safeRegion = (region != null && !region.isBlank()) ? region.trim() : "Hyderabad";
        String comp = normalizeComponent(component);

        int currentStockUnits = bloodStockRepository.findByBloodGroup(g).stream()
                .mapToInt(s -> s.getUnitsAvailable() != null ? s.getUnitsAvailable() : 0)
                .sum();

        String fallbackReason = null;
        if (mlServiceUrl != null && !mlServiceUrl.isBlank()) {
            try {
                JsonNode modelResponse = callPythonForecast(g, horizon, safeRegion, comp);
                if (modelResponse.has("predictions")
                        && modelResponse.path("predictions").isArray()
                        && "REAL_MYSQL".equals(modelResponse.path("dataType").asText())) {
                    return buildRealForecastResponse(g, safeRegion, comp, horizon, currentStockUnits, modelResponse);
                }
                fallbackReason = "Python ML service did not return REAL_MYSQL predictions.";
            } catch (InsufficientHistoryException ex) {
                fallbackReason = ex.getMessage();
            } catch (Exception ex) {
                fallbackReason = "Python ML service unavailable (" + ex.getMessage() + ").";
            }
        } else {
            fallbackReason = "ml.service.url is not configured.";
        }

        return buildBaselineResponse(g, safeRegion, comp, horizon, currentStockUnits, fallbackReason);
    }

    private JsonNode callPythonForecast(String group, int days, String region, String component) throws Exception {
        String base = mlServiceUrl.endsWith("/") ? mlServiceUrl.substring(0, mlServiceUrl.length() - 1) : mlServiceUrl;
        String query = "?bloodGroup=" + URLEncoder.encode(group, StandardCharsets.UTF_8)
                + "&days=" + days
                + "&region=" + URLEncoder.encode(region, StandardCharsets.UTF_8)
                + "&component=" + URLEncoder.encode(component, StandardCharsets.UTF_8);
        HttpRequest req = HttpRequest.newBuilder(URI.create(base + "/api/forecast" + query))
                .timeout(Duration.ofSeconds(15))
                .GET()
                .build();
        HttpResponse<String> response = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() == 422) {
            String detail = response.body();
            try {
                JsonNode errNode = objectMapper.readTree(response.body());
                if (errNode.has("detail")) {
                    detail = errNode.path("detail").asText();
                }
            } catch (Exception ignored) {
                // Keep raw body
            }
            throw new InsufficientHistoryException(detail);
        }
        if (response.statusCode() != 200) {
            throw new RuntimeException("HTTP " + response.statusCode());
        }
        return objectMapper.readTree(response.body());
    }

    private Map<String, Object> buildRealForecastResponse(
            String g, String region, String component, int horizon, int stock, JsonNode modelResponse
    ) {
        List<Map<String, Object>> points = new ArrayList<>();
        double total = 0.0;
        for (JsonNode p : modelResponse.path("predictions")) {
            double demand = Math.max(0.0, p.path("predictedDemand").asDouble(0.0));
            total += demand;
            Map<String, Object> pt = new LinkedHashMap<>();
            pt.put("date", p.path("date").asText());
            pt.put("predictedDemand", round(demand, 2));
            pt.put("lowerBound", p.path("lowerBound").isNumber() ? p.path("lowerBound").asDouble() : null);
            pt.put("upperBound", p.path("upperBound").isNumber() ? p.path("upperBound").asDouble() : null);
            points.add(pt);
        }

        double avg = horizon == 0 ? 0.0 : total / horizon;
        double coverage = avg > 0 ? round(stock / avg, 1) : 99.0;
        int shortage = Math.max(0, (int) Math.ceil(total - stock));
        String risk = computeRisk(coverage);
        String recommendation = computeRecommendation(g, horizon, risk, shortage);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("bloodGroup", g);
        out.put("region", region);
        out.put("component", component);
        out.put("horizonDays", horizon);
        out.put("currentStockUnits", stock);
        out.put("totalForecastedDemand", round(total, 1));
        out.put("componentBreakdown", "ALL".equals(component) ? buildComponentBreakdown(total) : List.of());
        out.put("daysOfCoverage", coverage);
        out.put("projectedShortageUnits", shortage);
        out.put("riskLevel", risk);
        out.put("recommendation", recommendation);
        out.put("predictions", points);
        out.put("modelVersion", modelResponse.path("modelVersion").asText("sricare-xgboost-real-mysql-v2"));
        out.put("modelSource", "XGBOOST_REAL_MYSQL");
        out.put("isFallback", false);
        out.put("fallbackReason", null);
        out.put("syntheticData", false);
        out.put("trainingRecords", modelResponse.path("trainingRecords").asInt(0));
        out.put("trainingDays", modelResponse.path("trainingDays").asInt(0));
        out.put("nonZeroDemandDays", modelResponse.path("nonZeroDemandDays").asInt(0));
        if (modelResponse.has("validation") && modelResponse.path("validation").isObject()) {
            out.put("validation", objectMapper.convertValue(modelResponse.path("validation"), Map.class));
        }
        if (modelResponse.has("featureImportance") && modelResponse.path("featureImportance").isArray()) {
            out.put("featureImportance", objectMapper.convertValue(modelResponse.path("featureImportance"), List.class));
        }
        out.put("generatedAt", LocalDateTime.now().toString());
        return out;
    }

    private Map<String, Object> buildBaselineResponse(
            String g, String region, String component, int horizon, int currentStockUnits, String fallbackReason
    ) {
        long activeDirectRequests = bloodRequestRepository.findAll().stream()
                .filter(r -> g.equalsIgnoreCase(r.getBloodGroup()))
                .count();

        double share = GROUP_SHARE.getOrDefault(g, 0.12);
        double compFactor = "ALL".equals(component) ? 1.0 : COMPONENT_SHARE.getOrDefault(component, 0.25);
        double baseDaily = Math.max(0.25, (12.0 * share + Math.min(activeDirectRequests, 15) * 0.25) * compFactor);

        List<Map<String, Object>> points = new ArrayList<>();
        double cumulative = 0.0;
        LocalDate start = LocalDate.now().plusDays(1);

        for (int i = 0; i < horizon; i++) {
            LocalDate day = start.plusDays(i);
            DayOfWeek dow = day.getDayOfWeek();
            double dowFactor = (dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY) ? 1.18
                    : (dow == DayOfWeek.MONDAY ? 1.08 : 0.96);

            int month = day.getMonthValue();
            double seasonalFactor = (month >= 7 && month <= 9) ? 1.20
                    : (month == 4 || month == 5) ? 1.10 : 1.00;

            double trendFactor = 1.0 + 0.004 * i;
            double predicted = round(baseDaily * dowFactor * seasonalFactor * trendFactor, 2);
            double halfWidth = round((0.28 + 0.025 * Math.sqrt(i + 1)) * predicted, 2);

            cumulative += predicted;

            Map<String, Object> pt = new LinkedHashMap<>();
            pt.put("date", day.toString());
            pt.put("predictedDemand", predicted);
            pt.put("lowerBound", Math.max(0.0, round(predicted - halfWidth, 2)));
            pt.put("upperBound", round(predicted + halfWidth, 2));
            points.add(pt);
        }

        double avgDaily = cumulative / horizon;
        double daysOfCoverage = avgDaily > 0 ? round(currentStockUnits / avgDaily, 1) : 99.0;
        int shortageUnits = Math.max(0, (int) Math.ceil(cumulative - currentStockUnits));
        String riskLevel = computeRisk(daysOfCoverage);
        String recommendation = computeRecommendation(g, horizon, riskLevel, shortageUnits);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("bloodGroup", g);
        out.put("region", region);
        out.put("component", component);
        out.put("horizonDays", horizon);
        out.put("currentStockUnits", currentStockUnits);
        out.put("totalForecastedDemand", round(cumulative, 1));
        out.put("componentBreakdown", "ALL".equals(component) ? buildComponentBreakdown(cumulative) : List.of());
        out.put("daysOfCoverage", daysOfCoverage);
        out.put("projectedShortageUnits", shortageUnits);
        out.put("riskLevel", riskLevel);
        out.put("recommendation", recommendation);
        out.put("predictions", points);
        out.put("modelVersion", "sricare-seasonal-baseline-v1.1");
        out.put("modelSource", "BASELINE_ESTIMATE");
        out.put("isFallback", true);
        out.put("fallbackReason", fallbackReason);
        out.put("syntheticData", false);
        out.put("trainingRecords", (int) activeDirectRequests);
        out.put("generatedAt", LocalDateTime.now().toString());
        return out;
    }

    private String computeRisk(double daysOfCoverage) {
        if (daysOfCoverage < 3.0) return "CRITICAL";
        if (daysOfCoverage < 7.0) return "HIGH";
        if (daysOfCoverage < 14.0) return "MODERATE";
        return "LOW";
    }

    private String computeRecommendation(String g, int horizon, String risk, int shortageUnits) {
        return switch (risk) {
            case "CRITICAL" -> "Trigger emergency donor mobilization immediately (+ " + Math.max(shortageUnits, 4) + " units needed).";
            case "HIGH" -> "Schedule proactive donor outreach for " + g + " this week (" + shortageUnits + " unit gap over " + horizon + "d).";
            case "MODERATE" -> "Monitor stock closely and confirm inventory updates within 10 hours.";
            default -> "Supply covers the forecast window comfortably. Maintain routine donor camps.";
        };
    }

    private String normalizeComponent(String component) {
        if (component == null || component.isBlank()) return "ALL";
        String raw = component.trim().toUpperCase(Locale.ROOT).replace("-", "_").replace(" ", "_");
        return switch (raw) {
            case "", "ALL", "ANY" -> "ALL";
            case "PRBC", "RBC", "PACKED_RBC", "RED_BLOOD_CELLS" -> "PRBC";
            case "PLATELETS", "PLATELET", "PLT", "RDP", "SDP" -> "PLATELETS";
            case "PLASMA", "FFP", "FRESH_FROZEN_PLASMA" -> "PLASMA";
            case "WHOLE", "WHOLE_BLOOD", "WB" -> "WHOLE_BLOOD";
            default -> raw;
        };
    }

    private List<Map<String, Object>> buildComponentBreakdown(double totalUnits) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (String code : List.of("PRBC", "PLATELETS", "PLASMA", "WHOLE_BLOOD")) {
            double share = COMPONENT_SHARE.getOrDefault(code, 0.0);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("component", code);
            m.put("label", COMPONENT_LABEL.getOrDefault(code, code));
            m.put("sharePct", (int) Math.round(share * 100));
            m.put("estimatedUnits", round(totalUnits * share, 1));
            items.add(m);
        }
        return items;
    }

    private double round(double v, int p) {
        double s = Math.pow(10, p);
        return Math.round(v * s) / s;
    }

    private static class InsufficientHistoryException extends RuntimeException {
        InsufficientHistoryException(String message) { super(message); }
    }
}
