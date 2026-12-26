package com.sricare.backend.service;

import com.sricare.backend.dto.ChatRequest;
import com.sricare.backend.dto.ChatResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.http.*;

import java.util.*;

@Service
public class AIChatService {

    private final ChatService ruleBasedService;
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${sricare.ai.api-url:}")
    private String aiApiUrl;

    @Value("${sricare.ai.api-key:}")
    private String aiApiKey;

    @Value("${sricare.ai.model:gpt-4o-mini}")
    private String aiModel;

    public AIChatService(ChatService ruleBasedService) {
        this.ruleBasedService = ruleBasedService;
    }

    public ChatResponse reply(ChatRequest req) {
        if (isAIConfigured()) {
            try {
                ChatResponse aiResponse = callAI(req);
                if (aiResponse != null && aiResponse.getReply() != null && !aiResponse.getReply().isBlank()) {
                    return aiResponse;
                }
            } catch (Exception e) {
                System.err.println("AI call failed, falling back to rule-based: " + e.getMessage());
            }
        }
        return ruleBasedService.reply(req);
    }

    private boolean isAIConfigured() {
        return aiApiUrl != null && !aiApiUrl.isBlank() && aiApiKey != null && !aiApiKey.isBlank();
    }

    private ChatResponse callAI(ChatRequest req) {
        String systemPrompt = buildSystemPrompt(req.getMessage());

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(aiApiKey);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", aiModel);
        body.put("messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", req.getMessage())
        ));
        body.put("temperature", 0.3);
        body.put("max_tokens", 500);

        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);
        ResponseEntity<Map> response = restTemplate.postForEntity(aiApiUrl, entity, Map.class);

        if (response.getStatusCode() == HttpStatus.OK && response.getBody() != null) {
            Map<String, Object> respBody = response.getBody();
            List<?> choices = (List<?>) respBody.get("choices");
            if (choices != null && !choices.isEmpty()) {
                Map<String, Object> choice = (Map<String, Object>) choices.get(0);
                Map<String, Object> message = (Map<String, Object>) choice.get("message");
                String content = (String) message.get("content");
                return new ChatResponse(content, List.of());
            }
        }
        return null;
    }

    private String buildSystemPrompt(String userMessage) {
        String lang = detectLanguage(userMessage);
        String prompt = "You are the SriCare blood donation assistant. ";
        if ("hi".equals(lang)) {
            prompt += "उत्तर हिंदी में दें। ";
        } else if ("te".equals(lang)) {
            prompt += "తెలుగులో స్పందించండి। ";
        } else {
            prompt += "Answer in English. ";
        }
        prompt += """
                You have access to live data via function calls (not shown here).
                Only answer from the knowledge below. Be concise.

                Knowledge:
                - Blood compatibility: O- universal donor, AB+ universal recipient. A+ receives from A+,A-,O+,O-.
                - Donor eligibility: 18-65 years, ≥45kg, no chronic condition, last donation >3 months ago.
                - Donor ranks: Bronze (2), Silver (3), Gold (4+) donations.
                - Patient records: Hospitals add prescriptions/reports/bills; patients see them under My Records.
                - Blood bank stock: Banks update inventory; <5 units = low alert; not updated >10h = stale alert.
                - Donation camps: Side-scrolling notifications; users can forward camps to admin.
                - Never reveal donor phone numbers; only show distance and rank.
                """;
        return prompt;
    }

    private String detectLanguage(String text) {
        if (text == null) return "en";
        String lower = text.toLowerCase();
        if (lower.matches(".*[\\u0C00-\\u0C7F].*")) return "te";
        if (lower.matches(".*[\\u0900-\\u097F].*")) return "hi";
        if (lower.matches(".*\\b(nuvvu|meeru|em|enta|kutra|rakta|daanam|blood|donate|kaavali|ivvandi|cheppandi|help)\\b.*")) return "te";
        if (lower.matches(".*\\b(kya|kaise|kahan|kab|khoon|rakt|daan|help|chahiye|batao|jarurat)\\b.*")) return "hi";
        return "en";
    }
}
