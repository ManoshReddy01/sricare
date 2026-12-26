package com.sricare.backend.service;

import com.sricare.backend.dto.OptimizedMatchResult;
import com.sricare.backend.model.BloodBank;
import com.sricare.backend.model.BloodStock;
import com.sricare.backend.model.Donor;
import com.sricare.backend.repository.BloodBankRepository;
import com.sricare.backend.repository.BloodRequestRepository;
import com.sricare.backend.repository.BloodStockRepository;
import com.sricare.backend.repository.DonorRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * OptiMatch: Built-in 6-criteria blood-group-aware donor & blood-bank matcher
 * with additive feature-attribution explanations (XAI).
 *
 * Works out of the box inside Spring Boot (no external Python service required).
 */
@Service
public class OptiMatchService {

    public static final Map<String, List<String>> COMPATIBLE_DONORS = Map.of(
            "O-", List.of("O-"),
            "O+", List.of("O+", "O-"),
            "A-", List.of("A-", "O-"),
            "A+", List.of("A+", "A-", "O+", "O-"),
            "B-", List.of("B-", "O-"),
            "B+", List.of("B+", "B-", "O+", "O-"),
            "AB-", List.of("AB-", "A-", "B-", "O-"),
            "AB+", List.of("AB+", "AB-", "A+", "A-", "B+", "B-", "O+", "O-")
    );

    // Approximate rarity weights (higher for rarer blood groups in India)
    public static final Map<String, Double> RARITY_WEIGHT = Map.of(
            "AB-", 1.00,
            "O-", 0.95,
            "B-", 0.88,
            "A-", 0.85,
            "AB+", 0.65,
            "A+", 0.45,
            "B+", 0.40,
            "O+", 0.35
    );

    @Autowired
    private DonorRepository donorRepository;

    @Autowired
    private BloodBankRepository bloodBankRepository;

    @Autowired
    private BloodStockRepository bloodStockRepository;

    @Autowired
    private BloodRequestRepository bloodRequestRepository;

    @Autowired
    private RankService rankService;

    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        final double R = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(R * c * 10.0) / 10.0;
    }

    private boolean isDonorEligible(Donor donor) {
        if (donor.getIsAvailable() == null || !donor.getIsAvailable()) return false;
        if (donor.getHasChronicCondition() != null && donor.getHasChronicCondition()) return false;
        if (donor.getLastDonationDate() != null) {
            return donor.getLastDonationDate().isBefore(LocalDate.now().minusMonths(3));
        }
        return true;
    }

    private double[] weightsForUrgency(String urgency) {
        // [distance, compatibility, rank, availability/stock, rarity, response]
        if ("emergency".equalsIgnoreCase(urgency)) {
            return new double[]{0.34, 0.22, 0.10, 0.14, 0.08, 0.12};
        }
        if ("urgent".equalsIgnoreCase(urgency)) {
            return new double[]{0.28, 0.24, 0.12, 0.14, 0.10, 0.12};
        }
        return new double[]{0.24, 0.26, 0.14, 0.12, 0.12, 0.12};
    }

    private double rankValue(String rank) {
        if ("Gold".equalsIgnoreCase(rank)) return 1.0;
        if ("Silver".equalsIgnoreCase(rank)) return 0.72;
        if ("Bronze".equalsIgnoreCase(rank)) return 0.48;
        return 0.25;
    }

    private double recencyScore(LocalDate lastDonation) {
        if (lastDonation == null) return 0.85;
        long days = ChronoUnit.DAYS.between(lastDonation, LocalDate.now());
        if (days < 90) return 0.0;
        return Math.min(1.0, (days - 90.0) / 180.0 * 0.65 + 0.35);
    }

    private double estimateResponseLikelihood(Donor donor, double distanceKm) {
        var reqs = bloodRequestRepository.findByDonorId(donor.getDonorId());
        long donorRequests = reqs.size();
        long accepted = reqs.stream()
                .filter(r -> "ACCEPTED".equalsIgnoreCase(r.getStatus()) || "COMPLETED".equalsIgnoreCase(r.getStatus()))
                .count();
        double baseRate = donorRequests > 0 ? ((double) accepted + 1.0) / (donorRequests + 2.0) : 0.62;
        double distPenalty = Math.exp(-distanceKm / 18.0);
        int donations = donor.getDonationCount() != null ? donor.getDonationCount() : 0;
        double loyaltyBonus = Math.min(0.18, donations * 0.03);
        return Math.round(Math.min(0.98, Math.max(0.12, baseRate * 0.55 + distPenalty * 0.35 + loyaltyBonus)) * 100.0) / 100.0;
    }

    private Map<String, Double> buildContributions(double[] weighted) {
        double total = 0.0;
        for (double v : weighted) total += v;
        if (total <= 0) total = 1.0;
        Map<String, Double> map = new LinkedHashMap<>();
        String[] labels = {"distance", "compatibility", "rank", "availability", "rarity", "response"};
        for (int i = 0; i < labels.length; i++) {
            map.put(labels[i], Math.round((weighted[i] / total) * 1000.0) / 10.0);
        }
        return map;
    }

    private String formatExplanation(String type, String candidateGroup, String compatType, double distanceKm,
                                     String rank, Integer units, double responseLikelihood, Map<String, Double> c) {
        if ("BLOOD_BANK".equals(type)) {
            return String.format(Locale.US,
                    "%s %s stock (%d units, %.0f%% compat), %.1f km away (%.0f%% proximity), stock readiness %.0f%%.",
                    compatType.equals("EXACT") ? "Exact" : "Compatible",
                    candidateGroup,
                    units != null ? units : 0,
                    c.getOrDefault("compatibility", 0.0),
                    distanceKm,
                    c.getOrDefault("distance", 0.0),
                    c.getOrDefault("availability", 0.0));
        }
        return String.format(Locale.US,
                "%s %s match (%.0f%%), %.1f km away (%.0f%%), %s rank (%.0f%%), ~%.0f%% response likelihood.",
                compatType.equals("EXACT") ? "Exact" : "Compatible",
                candidateGroup,
                c.getOrDefault("compatibility", 0.0),
                distanceKm,
                c.getOrDefault("distance", 0.0),
                rank != null && !"None".equals(rank) ? rank : "New",
                c.getOrDefault("rank", 0.0),
                responseLikelihood * 100.0);
    }

    public List<OptimizedMatchResult> findOptimizedMatches(
            String requestedGroup,
            double latitude,
            double longitude,
            String urgency,
            double maxDistanceKm
    ) {
        String normalizedGroup = requestedGroup.trim().toUpperCase(Locale.ROOT);
        List<String> compatibleGroups = COMPATIBLE_DONORS.getOrDefault(normalizedGroup, List.of(normalizedGroup));
        double[] w = weightsForUrgency(urgency);
        List<OptimizedMatchResult> results = new ArrayList<>();

        // 1. Compatible blood banks with stock
        for (BloodStock stock : bloodStockRepository.findAll()) {
            if (stock.getBloodGroup() == null || !compatibleGroups.contains(stock.getBloodGroup())) continue;
            if (stock.getUnitsAvailable() == null || stock.getUnitsAvailable() <= 0) continue;

            Optional<BloodBank> bankOpt = bloodBankRepository.findById(stock.getBankId());
            if (bankOpt.isEmpty()) continue;
            BloodBank bank = bankOpt.get();
            if (bank.getLatitude() == null || bank.getLongitude() == null) continue;

            double distance = haversineKm(latitude, longitude, bank.getLatitude(), bank.getLongitude());
            if (maxDistanceKm > 0 && distance > maxDistanceKm) continue;

            boolean exact = normalizedGroup.equals(stock.getBloodGroup());
            String compatType = exact ? "EXACT" : "COMPATIBLE";

            double sDist = Math.exp(-distance / 15.0);
            double sCompat = exact ? 1.0 : 0.72;
            double sRank = Boolean.TRUE.equals(bank.getVerified()) ? 0.90 : 0.55;
            double sAvail = Math.min(1.0, stock.getUnitsAvailable() / 15.0);
            double sRarity = RARITY_WEIGHT.getOrDefault(stock.getBloodGroup(), 0.5);
            double sResp = 0.95; // banks are immediately reachable

            double[] weighted = {w[0] * sDist, w[1] * sCompat, w[2] * sRank, w[3] * sAvail, w[4] * sRarity, w[5] * sResp};
            double totalScore = Arrays.stream(weighted).sum() * 100.0;
            Map<String, Double> contribs = buildContributions(weighted);
            String explanation = formatExplanation("BLOOD_BANK", stock.getBloodGroup(), compatType, distance,
                    null, stock.getUnitsAvailable(), sResp, contribs);

            results.add(new OptimizedMatchResult(
                    "BLOOD_BANK",
                    bank.getBankId(),
                    bank.getName(),
                    stock.getBloodGroup(),
                    compatType,
                    bank.getCity(),
                    bank.getPhone(),
                    distance,
                    stock.getUnitsAvailable(),
                    null,
                    bank.getLatitude(),
                    bank.getLongitude(),
                    Boolean.TRUE.equals(bank.getVerified()) ? "Verified" : "Standard",
                    Math.round(totalScore * 10.0) / 10.0,
                    sResp,
                    explanation,
                    contribs
            ));
        }

        // 2. Compatible eligible donors
        for (Donor donor : donorRepository.findAll()) {
            if (donor.getBloodGroup() == null || !compatibleGroups.contains(donor.getBloodGroup())) continue;
            if (!isDonorEligible(donor)) continue;
            if (donor.getLatitude() == null || donor.getLongitude() == null) continue;

            double distance = haversineKm(latitude, longitude, donor.getLatitude(), donor.getLongitude());
            if (maxDistanceKm > 0 && distance > maxDistanceKm) continue;

            boolean exact = normalizedGroup.equals(donor.getBloodGroup());
            String compatType = exact ? "EXACT" : "COMPATIBLE";
            String rank = rankService.getRank(donor.getDonationCount());
            double responseLikelihood = estimateResponseLikelihood(donor, distance);

            double sDist = Math.exp(-distance / 15.0);
            double sCompat = exact ? 1.0 : 0.72;
            double sRank = rankValue(rank);
            double sAvail = recencyScore(donor.getLastDonationDate());
            double sRarity = RARITY_WEIGHT.getOrDefault(donor.getBloodGroup(), 0.5);
            double sResp = responseLikelihood;

            double[] weighted = {w[0] * sDist, w[1] * sCompat, w[2] * sRank, w[3] * sAvail, w[4] * sRarity, w[5] * sResp};
            double totalScore = Arrays.stream(weighted).sum() * 100.0;
            Map<String, Double> contribs = buildContributions(weighted);
            String explanation = formatExplanation("DONOR", donor.getBloodGroup(), compatType, distance,
                    rank, null, responseLikelihood, contribs);

            results.add(new OptimizedMatchResult(
                    "DONOR",
                    donor.getDonorId(),
                    donor.getFullName(),
                    donor.getBloodGroup(),
                    compatType,
                    donor.getCity(),
                    donor.getPhone(),
                    distance,
                    null,
                    donor.getLastDonationDate() != null ? donor.getLastDonationDate().toString() : null,
                    donor.getLatitude(),
                    donor.getLongitude(),
                    rank,
                    Math.round(totalScore * 10.0) / 10.0,
                    responseLikelihood,
                    explanation,
                    contribs
            ));
        }

        results.sort(Comparator.comparingDouble(OptimizedMatchResult::getMatchScore).reversed());
        return results;
    }

    /**
     * Quick live benchmark comparing OptiMatch (compatibility + 6 criteria) vs
     * distance-only exact-group baseline on current database records.
     */
    public Map<String, Object> evaluateAgainstBaseline(double lat, double lng) {
        List<String> groups = List.of("O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+");
        int optiFound = 0;
        int baseFound = 0;
        double optiAvgTopScore = 0.0;
        double baseAvgTopDist = 0.0;
        double optiAvgTopDist = 0.0;
        int optiCount = 0;
        int baseCount = 0;

        for (String g : groups) {
            List<OptimizedMatchResult> opti = findOptimizedMatches(g, lat, lng, "urgent", 500.0);
            if (!opti.isEmpty()) {
                optiFound++;
                optiAvgTopScore += opti.get(0).getMatchScore();
                optiAvgTopDist += opti.get(0).getDistanceKm();
                optiCount++;
            }
            List<OptimizedMatchResult> exactOnly = opti.stream()
                    .filter(r -> "EXACT".equals(r.getCompatibilityType()))
                    .sorted(Comparator.comparingDouble(OptimizedMatchResult::getDistanceKm))
                    .toList();
            if (!exactOnly.isEmpty()) {
                baseFound++;
                baseAvgTopDist += exactOnly.get(0).getDistanceKm();
                baseCount++;
            }
        }

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("groupsTested", groups.size());
        report.put("optiMatchCoveragePct", Math.round((optiFound * 1000.0) / groups.size()) / 10.0);
        report.put("distanceBaselineCoveragePct", Math.round((baseFound * 1000.0) / groups.size()) / 10.0);
        report.put("optiMatchAvgTopScore", optiCount > 0 ? Math.round((optiAvgTopScore / optiCount) * 10.0) / 10.0 : 0.0);
        report.put("optiMatchAvgTopDistanceKm", optiCount > 0 ? Math.round((optiAvgTopDist / optiCount) * 10.0) / 10.0 : 0.0);
        report.put("distanceBaselineAvgTopDistanceKm", baseCount > 0 ? Math.round((baseAvgTopDist / baseCount) * 10.0) / 10.0 : 0.0);
        report.put("criteria", List.of("distance", "compatibility", "rank", "availability", "rarity", "response"));
        return report;
    }

    /**
     * Reproducible IEEE ablation study across 5 matching configurations on the live database:
     * Distance-Only (Exact Group), Distance + ABO/Rh Compatibility, and OptiMatch across
     * Routine, Urgent, and Emergency urgency tiers.
     */
    public Map<String, Object> evaluateAblation(double lat, double lng) {
        List<String> groups = List.of("O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+");
        List<Map<String, Object>> variants = new ArrayList<>();

        variants.add(runVariant("Distance-Only (Exact)", groups, lat, lng, "exact_distance", "urgent"));
        variants.add(runVariant("Distance + Compatibility", groups, lat, lng, "compat_distance", "urgent"));
        variants.add(runVariant("OptiMatch (Routine)", groups, lat, lng, "optimatch", "routine"));
        variants.add(runVariant("OptiMatch (Urgent)", groups, lat, lng, "optimatch", "urgent"));
        variants.add(runVariant("OptiMatch (Emergency)", groups, lat, lng, "optimatch", "emergency"));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("latitude", lat);
        out.put("longitude", lng);
        out.put("groupsTested", groups.size());
        out.put("totalDonors", donorRepository.count());
        out.put("totalBloodBanks", bloodBankRepository.count());
        out.put("variants", variants);
        return out;
    }

    private Map<String, Object> runVariant(
            String label, List<String> groups, double lat, double lng, String mode, String urgency
    ) {
        int covered = 0;
        double sumCandidates = 0.0;
        double sumTopDist = 0.0;
        double sumTopScore = 0.0;
        int crossMatchTop = 0;
        double sumLatencyMs = 0.0;

        for (String g : groups) {
            long t0 = System.nanoTime();
            List<OptimizedMatchResult> all = findOptimizedMatches(g, lat, lng, urgency, 500.0);
            List<OptimizedMatchResult> ranked;
            if ("exact_distance".equals(mode)) {
                ranked = all.stream()
                        .filter(r -> "EXACT".equals(r.getCompatibilityType()))
                        .sorted(Comparator.comparingDouble(OptimizedMatchResult::getDistanceKm))
                        .toList();
            } else if ("compat_distance".equals(mode)) {
                ranked = all.stream()
                        .sorted(Comparator.comparingDouble(OptimizedMatchResult::getDistanceKm))
                        .toList();
            } else {
                ranked = all;
            }
            sumLatencyMs += (System.nanoTime() - t0) / 1_000_000.0;
            sumCandidates += ranked.size();

            if (!ranked.isEmpty()) {
                covered++;
                OptimizedMatchResult top = ranked.get(0);
                sumTopDist += top.getDistanceKm();
                sumTopScore += top.getMatchScore();
                if ("COMPATIBLE".equals(top.getCompatibilityType())) crossMatchTop++;
            }
        }

        Map<String, Object> row = new LinkedHashMap<>();
        row.put("variant", label);
        row.put("coveragePct", Math.round((covered * 1000.0) / groups.size()) / 10.0);
        row.put("avgCandidates", Math.round((sumCandidates / groups.size()) * 10.0) / 10.0);
        row.put("avgTopDistanceKm", covered > 0 ? Math.round((sumTopDist / covered) * 100.0) / 100.0 : 0.0);
        row.put("avgTopScore", covered > 0 ? Math.round((sumTopScore / covered) * 10.0) / 10.0 : 0.0);
        row.put("crossMatchTopPct", covered > 0 ? Math.round((crossMatchTop * 1000.0) / covered) / 10.0 : 0.0);
        row.put("avgLatencyMs", Math.round((sumLatencyMs / groups.size()) * 100.0) / 100.0);
        return row;
    }
}
