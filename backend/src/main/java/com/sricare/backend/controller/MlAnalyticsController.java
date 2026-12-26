package com.sricare.backend.controller;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.sricare.backend.dto.OptimizedMatchResult;
import com.sricare.backend.repository.BloodBankRepository;
import com.sricare.backend.repository.BloodStockRepository;
import com.sricare.backend.repository.DonorRepository;
import com.sricare.backend.repository.UserRepository;
import com.sricare.backend.service.ForecastService;
import com.sricare.backend.service.InventoryPolicyService;
import com.sricare.backend.service.OptiMatchService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.*;

/**
 * Unified ML & Analytics Controller (OptiMatch + XAI + Hybrid XGBoost Forecast +
 * Adaptive Policy + FedBlood summary + Real UCI Donor Benchmark/Propensity).
 */
@RestController
@RequestMapping("/api/ml")
public class MlAnalyticsController {

    private static final SecureRandom RNG = new SecureRandom();

    @Value("${ml.service.url:http://127.0.0.1:8001}")
    private String externalMlUrl;

    @Autowired
    private OptiMatchService optiMatchService;

    @Autowired
    private ForecastService forecastService;

    @Autowired
    private InventoryPolicyService inventoryPolicyService;

    @Autowired
    private DonorRepository donorRepository;

    @Autowired
    private BloodBankRepository bloodBankRepository;

    @Autowired
    private BloodStockRepository bloodStockRepository;

    @Autowired
    private UserRepository userRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    @GetMapping("/health")
    public Map<String, Object> health() {
        boolean pythonOnline = false;
        try {
            JsonNode node = proxyGet("/health", 3);
            pythonOnline = "ok".equalsIgnoreCase(node.path("status").asText());
        } catch (Exception ignored) {
            pythonOnline = false;
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("status", "ok");
        m.put("engine", pythonOnline ? "HYBRID_JAVA_AND_PYTHON_ML" : "JAVA_BASELINE_ENGINE");
        m.put("externalMlConfigured", externalMlUrl != null && !externalMlUrl.isBlank());
        m.put("pythonMlOnline", pythonOnline);
        m.put("features", List.of("OptiMatch", "XAI", "XGBoostDemandForecast", "XGBoostLiveForecast", "AdaptivePolicy", "FedBloodSummary", "UCIDonorBenchmark"));
        return m;
    }

    @SuppressWarnings("unchecked")
    @GetMapping("/data-status")
    public Object dataStatus() {
        try {
            return objectMapper.treeToValue(proxyGet("/api/data-status", 8), Map.class);
        } catch (Exception ex) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("demandForecastData", Map.of(
                    "connected", true,
                    "xgboostReady", false,
                    "tableCounts", Map.of(
                            "donors", donorRepository.count(),
                            "bloodBanks", bloodBankRepository.count(),
                            "bloodStockRows", bloodStockRepository.count()
                    ),
                    "error", "Python ML service offline: " + ex.getMessage()
            ));
            fallback.put("donorBenchmarkData", Map.of(
                    "ready", Files.exists(Path.of("..", "ml_service", "data", "kaggle_benchmark_results.json")),
                    "source", "OFFLINE_CACHED_RESULTS"
            ));
            fallback.put("syntheticData", false);
            return fallback;
        }
    }

    @SuppressWarnings("unchecked")
    @GetMapping("/donor/benchmark")
    public Object donorBenchmark() {
        try {
            return objectMapper.treeToValue(proxyGet("/api/donor/benchmark", 20), Map.class);
        } catch (Exception ex) {
            // Fall back to saved local benchmark JSON generated from real transfusion.csv
            for (Path candidate : List.of(
                    Path.of("..", "ml_service", "data", "kaggle_benchmark_results.json"),
                    Path.of("ml_service", "data", "kaggle_benchmark_results.json")
            )) {
                if (Files.exists(candidate)) {
                    try {
                        Map<String, Object> saved = objectMapper.readValue(Files.readString(candidate), Map.class);
                        saved.put("source", "SAVED_LOCAL_BENCHMARK_JSON");
                        saved.put("note", "Python ML service unavailable (" + ex.getMessage() + "); showing saved real UCI benchmark.");
                        return saved;
                    } catch (Exception ignored) {
                        // continue
                    }
                }
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Real UCI donor benchmark unavailable: " + ex.getMessage());
        }
    }

    @SuppressWarnings("unchecked")
    @GetMapping("/donor/return-propensity")
    public Object donorReturnPropensity(
            @RequestParam double recency,
            @RequestParam int frequency,
            @RequestParam double monetary,
            @RequestParam double time,
            @RequestParam(required = false) String model
    ) {
        StringBuilder q = new StringBuilder("?recency=").append(recency)
                .append("&frequency=").append(frequency)
                .append("&monetary=").append(monetary)
                .append("&time=").append(time);
        if (model != null && !model.isBlank()) {
            q.append("&model=").append(URLEncoder.encode(model.trim(), StandardCharsets.UTF_8));
        }
        try {
            return objectMapper.treeToValue(proxyGet("/api/donor/return-propensity" + q, 15), Map.class);
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Donor propensity prediction requires the Python ML service on " + externalMlUrl + ": " + ex.getMessage()
            );
        }
    }

    @GetMapping("/match/optimized")
    public Map<String, Object> optimizedMatch(
            @RequestParam String bloodGroup,
            @RequestParam double latitude,
            @RequestParam double longitude,
            @RequestParam(defaultValue = "urgent") String urgency,
            @RequestParam(defaultValue = "500") double maxDistanceKm
    ) {
        long startNs = System.nanoTime();
        List<OptimizedMatchResult> matches = optiMatchService.findOptimizedMatches(
                bloodGroup, latitude, longitude, urgency, maxDistanceKm);
        double latencyMs = Math.round(((System.nanoTime() - startNs) / 1_000_000.0) * 100.0) / 100.0;

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("bloodGroup", bloodGroup);
        resp.put("urgency", urgency);
        resp.put("totalCandidates", matches.size());
        resp.put("searchTimeMs", latencyMs);
        resp.put("engine", "OptiMatch-XAI-v1.0");
        resp.put("matches", matches);
        return resp;
    }

    @GetMapping("/forecast/demand")
    public Map<String, Object> forecastDemand(
            @RequestParam(defaultValue = "O-") String bloodGroup,
            @RequestParam(defaultValue = "14") int horizonDays,
            @RequestParam(defaultValue = "Hyderabad") String region,
            @RequestParam(defaultValue = "ALL") String component
    ) {
        return forecastService.forecastDemand(bloodGroup, horizonDays, region, component);
    }

    @SuppressWarnings("unchecked")
    @GetMapping("/forecast/xgboost-live")
    public Object forecastXgboostLive(
            @RequestParam(defaultValue = "ALL") String bloodGroup,
            @RequestParam(defaultValue = "14") int days,
            @RequestParam(defaultValue = "ALL") String component
    ) {
        String q = "?bloodGroup=" + URLEncoder.encode(bloodGroup.trim(), StandardCharsets.UTF_8)
                + "&days=" + Math.max(1, Math.min(30, days))
                + "&component=" + URLEncoder.encode(component.trim(), StandardCharsets.UTF_8);
        try {
            return objectMapper.treeToValue(proxyGet("/api/forecast/xgboost-live" + q, 25), Map.class);
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Live XGBoost forecast requires the Python ML service on " + externalMlUrl + ": " + ex.getMessage()
            );
        }
    }

    @GetMapping("/inventory/policy/{bankId}")
    public Map<String, Object> inventoryPolicy(@PathVariable Long bankId) {
        return inventoryPolicyService.recommendForBank(bankId);
    }

    /**
     * Privacy-preserving federated summary across registered blood banks/hospitals.
     * Exposes NO donor PII; applies Laplace differential privacy noise (epsilon = 1.0) to aggregate counts.
     */
    @GetMapping("/federated/summary")
    public Map<String, Object> federatedSummary(@RequestParam(defaultValue = "1.0") double epsilon) {
        double eps = Math.max(0.2, Math.min(5.0, epsilon));
        double scale = 1.0 / eps;

        long rawDonors = donorRepository.count();
        long hospitals = userRepository.countByRole("HOSPITAL");
        long banks = bloodBankRepository.count();

        Map<String, Integer> stockDp = new LinkedHashMap<>();
        for (String g : List.of("O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+")) {
            int rawUnits = bloodStockRepository.findByBloodGroup(g).stream()
                    .mapToInt(s -> s.getUnitsAvailable() != null ? s.getUnitsAvailable() : 0)
                    .sum();
            stockDp.put(g, Math.max(0, (int) Math.round(rawUnits + sampleLaplace(scale))));
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("mode", "PRIVACY_PRESERVING_AGGREGATE");
        resp.put("epsilon", eps);
        resp.put("mechanism", "Laplace(0, 1/epsilon)");
        resp.put("piiExposed", false);
        resp.put("participatingBanks", banks);
        resp.put("participatingHospitals", hospitals);
        resp.put("noisyTotalDonors", Math.max(0, Math.round(rawDonors + sampleLaplace(scale))));
        resp.put("noisyStockByGroup", stockDp);
        return resp;
    }

    @GetMapping("/evaluation/summary")
    public Map<String, Object> evaluationSummary(
            @RequestParam(defaultValue = "17.4399") double latitude,
            @RequestParam(defaultValue = "78.4983") double longitude
    ) {
        Map<String, Object> eval = optiMatchService.evaluateAgainstBaseline(latitude, longitude);
        eval.put("kaggleDataset", Map.of(
                "name", "Blood Transfusion Service Center (UCI / Kaggle, ID 176)",
                "file", "ml_service/data/transfusion.csv",
                "script", "ml_service/data/kaggle_loader.py",
                "features", List.of("Recency (months)", "Frequency (times)", "Monetary (c.c. blood)", "Time (months)", "Donated (target)")
        ));
        return eval;
    }

    /**
     * Live IEEE ablation study comparing distance-only, compatibility-only, and
     * multi-criteria OptiMatch across urgency tiers.
     */
    @GetMapping("/evaluation/ablation")
    public Map<String, Object> evaluationAblation(
            @RequestParam(defaultValue = "17.4399") double latitude,
            @RequestParam(defaultValue = "78.4983") double longitude
    ) {
        return optiMatchService.evaluateAblation(latitude, longitude);
    }

    /**
     * Monte Carlo Differential Privacy privacy-utility trade-off benchmark across epsilon values.
     * Reports empirical MAE, RMSE, relative error (%), and theoretical Laplace std sqrt(2)/epsilon.
     */
    @GetMapping("/evaluation/privacy-utility")
    public Map<String, Object> privacyUtilityBenchmark(
            @RequestParam(defaultValue = "200") int trials
    ) {
        int n = Math.max(50, Math.min(2000, trials));
        long rawDonors = donorRepository.count();
        long rawStock = bloodStockRepository.findAll().stream()
                .mapToLong(s -> s.getUnitsAvailable() != null ? s.getUnitsAvailable() : 0)
                .sum();
        double[] epsilons = {0.2, 0.5, 1.0, 2.0, 5.0};
        List<Map<String, Object>> rows = new ArrayList<>();

        for (double eps : epsilons) {
            double scale = 1.0 / eps;
            double absErrSum = 0.0;
            double sqErrSum = 0.0;
            double absErrStockSum = 0.0;
            for (int i = 0; i < n; i++) {
                double noisyD = Math.max(0.0, Math.round(rawDonors + sampleLaplace(scale)));
                double errD = Math.abs(noisyD - rawDonors);
                absErrSum += errD;
                sqErrSum += errD * errD;

                double noisyS = Math.max(0.0, Math.round(rawStock + sampleLaplace(scale)));
                absErrStockSum += Math.abs(noisyS - rawStock);
            }
            double maeDonors = absErrSum / n;
            double rmseDonors = Math.sqrt(sqErrSum / n);
            double relErrPct = rawDonors > 0 ? (maeDonors / rawDonors) * 100.0 : 0.0;
            double maeStock = absErrStockSum / n;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("epsilon", eps);
            row.put("theoreticalStd", Math.round((Math.sqrt(2.0) / eps) * 100.0) / 100.0);
            row.put("donorMae", Math.round(maeDonors * 100.0) / 100.0);
            row.put("donorRmse", Math.round(rmseDonors * 100.0) / 100.0);
            row.put("donorRelErrorPct", Math.round(relErrPct * 100.0) / 100.0);
            row.put("stockMae", Math.round(maeStock * 100.0) / 100.0);
            rows.add(row);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("mechanism", "Laplace(0, 1/epsilon)");
        out.put("sensitivity", 1);
        out.put("trialsPerEpsilon", n);
        out.put("rawDonorCount", rawDonors);
        out.put("rawTotalStockUnits", rawStock);
        out.put("results", rows);
        return out;
    }

    @SuppressWarnings("unchecked")
    @GetMapping("/ap/summary")
    public Object andhraPradeshSummary() {
        try {
            return objectMapper.treeToValue(proxyGet("/api/ap/summary", 10), Map.class);
        } catch (Exception ex) {
            return Map.of(
                    "state", "Andhra Pradesh",
                    "source", "eRaktKosh (MoHFW) & Indian Red Cross Society AP",
                    "totalBanksInMysql", bloodBankRepository.count(),
                    "note", "Start Python ML service on port 8001 for the full 28-district breakdown CSV. Error: " + ex.getMessage()
            );
        }
    }

    @SuppressWarnings("unchecked")
    @GetMapping("/moh/benchmark")
    public Object mohBenchmark() {
        try {
            return objectMapper.treeToValue(proxyGet("/api/moh/benchmark", 10), Map.class);
        } catch (Exception ex) {
            for (Path candidate : List.of(
                    Path.of("..", "ml_service", "data", "moh_xgboost_benchmark.json"),
                    Path.of("ml_service", "data", "moh_xgboost_benchmark.json")
            )) {
                if (Files.exists(candidate)) {
                    try {
                        Map<String, Object> saved = objectMapper.readValue(Files.readString(candidate), Map.class);
                        saved.put("source", "SAVED_LOCAL_BENCHMARK_JSON");
                        return saved;
                    } catch (Exception ignored) {
                        // continue
                    }
                }
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "MoH-Malaysia benchmark unavailable: " + ex.getMessage());
        }
    }

    /**
     * Proxy medical report image upload (PNG/JPG/WEBP) to the Python FastAPI RapidOCR + AI analyzer.
     */
    @SuppressWarnings("unchecked")
    @PostMapping(value = "/report/analyze", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Object analyzeReport(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "question", defaultValue = "") String question,
            @RequestParam(value = "language", defaultValue = "en") String language
    ) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select a report image to upload.");
        }
        try {
            String base = externalMlUrl.endsWith("/") ? externalMlUrl.substring(0, externalMlUrl.length() - 1) : externalMlUrl;
            String boundary = "----SriCareBoundary" + UUID.randomUUID().toString().replace("-", "");
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            String crlf = "\r\n";

            // question field
            baos.write(("--" + boundary + crlf).getBytes(StandardCharsets.UTF_8));
            baos.write(("Content-Disposition: form-data; name=\"question\"" + crlf + crlf).getBytes(StandardCharsets.UTF_8));
            baos.write((question == null ? "" : question).getBytes(StandardCharsets.UTF_8));
            baos.write(crlf.getBytes(StandardCharsets.UTF_8));

            // language field
            baos.write(("--" + boundary + crlf).getBytes(StandardCharsets.UTF_8));
            baos.write(("Content-Disposition: form-data; name=\"language\"" + crlf + crlf).getBytes(StandardCharsets.UTF_8));
            baos.write((language == null ? "en" : language).getBytes(StandardCharsets.UTF_8));
            baos.write(crlf.getBytes(StandardCharsets.UTF_8));

            // file field
            String filename = file.getOriginalFilename() != null ? file.getOriginalFilename().replace("\"", "") : "report.png";
            String ctype = file.getContentType() != null ? file.getContentType() : "image/png";
            baos.write(("--" + boundary + crlf).getBytes(StandardCharsets.UTF_8));
            baos.write(("Content-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"" + crlf).getBytes(StandardCharsets.UTF_8));
            baos.write(("Content-Type: " + ctype + crlf + crlf).getBytes(StandardCharsets.UTF_8));
            baos.write(file.getBytes());
            baos.write((crlf + "--" + boundary + "--" + crlf).getBytes(StandardCharsets.UTF_8));

            HttpRequest req = HttpRequest.newBuilder(URI.create(base + "/api/report/analyze"))
                    .timeout(Duration.ofSeconds(45))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(baos.toByteArray()))
                    .build();
            HttpResponse<String> response = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Report reader returned HTTP " + response.statusCode() + ": " + response.body());
            }
            return objectMapper.readValue(response.body(), Map.class);
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI Report Reader requires the Python ML service on " + externalMlUrl + " (" + ex.getMessage() + ")."
            );
        }
    }

    @SuppressWarnings("unchecked")
    @PostMapping("/report/ask")
    public Object askReport(@RequestBody Map<String, Object> body) {
        try {
            String base = externalMlUrl.endsWith("/") ? externalMlUrl.substring(0, externalMlUrl.length() - 1) : externalMlUrl;
            String json = objectMapper.writeValueAsString(body);
            HttpRequest req = HttpRequest.newBuilder(URI.create(base + "/api/report/ask"))
                    .timeout(Duration.ofSeconds(20))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            HttpResponse<String> response = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Report Q&A returned HTTP " + response.statusCode());
            }
            return objectMapper.readValue(response.body(), Map.class);
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI Report Reader offline: " + ex.getMessage());
        }
    }

    private JsonNode proxyGet(String pathAndQuery, int timeoutSec) throws Exception {
        if (externalMlUrl == null || externalMlUrl.isBlank()) {
            throw new IllegalStateException("ml.service.url is not configured");
        }
        String base = externalMlUrl.endsWith("/") ? externalMlUrl.substring(0, externalMlUrl.length() - 1) : externalMlUrl;
        HttpRequest req = HttpRequest.newBuilder(URI.create(base + pathAndQuery))
                .timeout(Duration.ofSeconds(timeoutSec))
                .GET()
                .build();
        HttpResponse<String> response = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new RuntimeException("ML service returned HTTP " + response.statusCode());
        }
        return objectMapper.readTree(response.body());
    }

    private double sampleLaplace(double scale) {
        double u = RNG.nextDouble() - 0.5;
        return -scale * Math.signum(u) * Math.log(1.0 - 2.0 * Math.abs(u));
    }
}
