package com.sricare.backend.service;

import com.sricare.backend.dto.ChatRequest;
import com.sricare.backend.dto.ChatResponse;
import com.sricare.backend.dto.MatchResult;
import com.sricare.backend.model.BloodBank;
import com.sricare.backend.model.BloodStock;
import com.sricare.backend.repository.BloodBankRepository;
import com.sricare.backend.repository.BloodStockRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ChatService {

    private static final Pattern BLOOD_GROUP = Pattern.compile(
            "(?<![a-zA-Z])(ab|a|b|o)\\s*(positive|negative|pos|neg|\\+|-)(?![a-zA-Z])",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern GREETING = Pattern.compile("\\b(hi|hello|hey|help|namaste)\\b");

    private static final List<String> ORDER = List.of("O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+");

    private static final Map<String, List<String>> CAN_RECEIVE_FROM = Map.of(
            "O-", List.of("O-"),
            "O+", List.of("O+", "O-"),
            "A-", List.of("A-", "O-"),
            "A+", List.of("A+", "A-", "O+", "O-"),
            "B-", List.of("B-", "O-"),
            "B+", List.of("B+", "B-", "O+", "O-"),
            "AB-", List.of("AB-", "A-", "B-", "O-"),
            "AB+", List.of("AB+", "AB-", "A+", "A-", "B+", "B-", "O+", "O-"));

    @Autowired
    private MatchingService matchingService;

    @Autowired
    private BloodStockRepository bloodStockRepository;

    @Autowired
    private BloodBankRepository bloodBankRepository;

    public ChatResponse reply(ChatRequest req) {
        String text = req.getMessage() == null ? "" : req.getMessage().trim();
        if (text.isEmpty()) return welcome();

        String lower = text.toLowerCase(Locale.ROOT);
        String lang = detectLanguage(text);
        List<String> groups = detectGroups(text);
        String group = groups.isEmpty() ? null : groups.get(0);

        if (has(lower, "compatib", "can receive", "receive from", "donate to", "who can donate to",
                "अनुकूल", "दान कर सकता", "అనుకూల", "దానం చేయవచ్చు", "ఎవరు దానం")) {
            if (groups.size() >= 2) {
                boolean recipientFirst = lower.contains("receive");
                String donor = recipientFirst ? groups.get(1) : groups.get(0);
                String recipient = recipientFirst ? groups.get(0) : groups.get(1);
                return compatibilityPair(donor, recipient);
            }
            return compatibility(group, lang);
        }
        if (has(lower, "eligib", "can i donate", "am i able", "allowed to donate", "how often", "gap between",
                "पात्र", "योग्य", "అర్హ", "దానం చేయగలనా")) {
            return eligibility(lang);
        }
        if (has(lower, "rank", "bronze", "silver", "gold", "badge", "medal",
                "रैंक", "बैज", "ర్యాంక్", "బ్యాడ్జ్")) {
            return ranks(lang);
        }
        if (has(lower, "record", "prescription", "report", "bill", "invoice",
                "रिकॉर्ड", "रिपोर्ट", "बिल", "రికార్డు", "రిపోర్టు", "బిల్లు")) {
            return records();
        }
        if (has(lower, "update stock", "add stock", "remove stock", "inventory", "stale", "alert",
                "स्टॉक", "స్టాక్")) {
            return bankHelp();
        }
        if (has(lower, "become a donor", "register", "sign up", "signup", "how do i donate", "want to donate", "donate blood",
                "दाता कैसे", "पंजीकरण", "దాతగా", "నమోదు")) {
            return becomeDonor(lang);
        }
        if (group != null || has(lower, "need blood", "blood bank", "nearest", "urgent", "emergency", "find blood", "available",
                "रक्त", "खून", "ब्लड", "ढूंढ", "రక్తం", "కనుగొనండి")) {
            if (group == null) {
                return new ChatResponse(
                        "Which blood group do you need? For example: \"I need O negative\" or \"Is B+ available?\"",
                        suggestions(lang));
            }
            return searchBlood(group, req.getLatitude(), req.getLongitude(), lang);
        }
        if (GREETING.matcher(lower).find() || has(lower, "नमस्ते", "నమస్తే")) return welcome(lang);

        return new ChatResponse(
                "hi".equals(lang)
                        ? "मुझे समझ नहीं आया। मैं नजदीकी ब्लड बैंक खोज सकता हूँ, रक्त अनुकूलता समझा सकता हूँ, और दान व रैंक के बारे में बता सकता हूँ।"
                        : "te".equals(lang)
                        ? "నాకు అర్థం కాలేదు. నేను సమీపంలోని రక్త బ్యాంకులను కనుగొనగలను, రక్త అనుకూలతను వివరించగలను, మరియు రక్తదానం, ర్యాంకుల గురించి చెప్పగలను."
                        : "I am not sure I understood that. I can find blood, explain who can donate to whom, "
                        + "and answer questions about donating, ranks and records.",
                suggestions(lang));
    }

    private ChatResponse welcome() {
        return welcome("en");
    }

    private ChatResponse welcome(String lang) {
        String msg = switch (lang) {
            case "hi" -> "नमस्ते, मैं श्रीकेयर सहायक हूँ। मैं नजदीकी ब्लड बैंक व दाता ढूंढ सकता हूँ, रक्त अनुकूलता समझा सकता हूँ, और दान, रैंक व रिकॉर्ड के सवालों के जवाब दे सकता हूँ।";
            case "te" -> "నమస్తే, నేను శ్రీకేయర్ సహాయకుడిని. నేను సమీపంలోని రక్త బ్యాంకులు, దాతలను కనుగొనవచ్చు, రక్త అనుకూలతను వివరించవచ్చు, మరియు రక్తదానం, ర్యాంకులు, రికార్డుల గురించి సమాధానం ఇవ్వవచ్చు.";
            default -> "Hi, I am the SriCare assistant. I can find blood banks and donors for a blood group, "
                    + "explain who can donate to whom, and answer questions about donating, ranks and records.";
        };
        return new ChatResponse(msg, suggestions(lang));
    }

    private ChatResponse searchBlood(String group, Double lat, Double lng, String lang) {
        StringBuilder sb = new StringBuilder();

        if (lat != null && lng != null) {
            List<MatchResult> results = matchingService.findMatches(group, lat, lng);
            List<MatchResult> banks = results.stream()
                    .filter(r -> "BLOOD_BANK".equals(r.getType()))
                    .limit(3)
                    .toList();
            List<MatchResult> donors = results.stream()
                    .filter(r -> "DONOR".equals(r.getType()))
                    .toList();

            if (banks.isEmpty() && donors.isEmpty()) {
                sb.append("I could not find any ").append(group)
                        .append(" stock or eligible donors near you right now.\n")
                        .append("Ask me \"Who can donate to ").append(group)
                        .append("?\" to see compatible groups you could try.");
            } else {
                sb.append("Nearest options for ").append(group).append(":\n");
                if (!banks.isEmpty()) {
                    sb.append("\nBlood banks with stock\n");
                    int i = 1;
                    for (MatchResult b : banks) {
                        sb.append(i++).append(". ").append(b.getName()).append(" - ")
                                .append(b.getDistanceKm()).append(" km, ")
                                .append(b.getUnitsAvailable()).append(" units\n");
                    }
                }
                if (!donors.isEmpty()) {
                    sb.append("\nEligible donors: ").append(donors.size()).append(" nearby, nearest ")
                            .append(donors.get(0).getDistanceKm()).append(" km away\n");
                }
                sb.append("\nOpen Request Blood to see them on the map and contact them.");
            }
        } else {
            Map<Long, Integer> unitsByBank = new LinkedHashMap<>();
            for (BloodStock s : bloodStockRepository.findByBloodGroup(group)) {
                if (s.getUnitsAvailable() != null && s.getUnitsAvailable() > 0) {
                    unitsByBank.merge(s.getBankId(), s.getUnitsAvailable(), Integer::sum);
                }
            }

            if (unitsByBank.isEmpty()) {
                sb.append("No blood bank currently lists ").append(group).append(" in stock.\n")
                        .append("Ask me \"Who can donate to ").append(group).append("?\" to see compatible groups.");
            } else {
                sb.append(group).append(" is in stock at:\n");
                List<Map.Entry<Long, Integer>> sorted = new ArrayList<>(unitsByBank.entrySet());
                sorted.sort((a, b) -> b.getValue() - a.getValue());
                int shown = 0;
                for (Map.Entry<Long, Integer> e : sorted) {
                    if (shown == 5) break;
                    Optional<BloodBank> bank = bloodBankRepository.findById(e.getKey());
                    String name = bank.map(BloodBank::getName).orElse("Blood bank #" + e.getKey());
                    sb.append("- ").append(name).append(": ").append(e.getValue()).append(" units\n");
                    shown++;
                }
                sb.append("\nTurn on \"Use my location\" in this chat and ask again to see the nearest ones.");
            }
        }

        return new ChatResponse(sb.toString().trim(), suggestions(lang));
    }

    private ChatResponse compatibility(String group, String lang) {
        if (group == null) {
            return new ChatResponse(
                    "Tell me a blood group and I will explain, for example: \"Who can donate to O+?\"",
                    List.of("Who can donate to O+?", "Who can donate to AB-?", "Who can donate to A+?"));
        }

        List<String> receiveFrom = CAN_RECEIVE_FROM.get(group);
        List<String> donateTo = new ArrayList<>();
        for (String g : ORDER) {
            if (CAN_RECEIVE_FROM.get(g).contains(group)) donateTo.add(g);
        }

        String reply = switch (lang) {
            case "hi" -> group + " रक्त समूह वाला रोगी इनसे रक्त ले सकता है: " + String.join(", ", receiveFrom) + ".\n"
                    + group + " दाता इन्हें रक्त दे सकता है: " + String.join(", ", donateTo) + ".\n\n"
                    + "अस्पताल हमेशा क्रॉस-मैच से पुष्टि करता है।";
            case "te" -> group + " రక్త వర్గం గల రోగి వీరి నుండి రక్తం పొందవచ్చు: " + String.join(", ", receiveFrom) + ".\n"
                    + group + " దాత వీరికి దానం చేయవచ్చు: " + String.join(", ", donateTo) + ".\n\n"
                    + "ఆసుపత్రి ఎల్లప్పుడూ క్రాస్-మ్యాచ్‌తో నిర్ధారిస్తుంది.";
            default -> "A patient with " + group + " can receive red blood cells from: "
                    + String.join(", ", receiveFrom) + ".\n"
                    + "A donor with " + group + " can give to: " + String.join(", ", donateTo) + ".\n\n"
                    + "This is the standard ABO and Rh rule. The hospital always confirms with a cross-match.";
        };
        return new ChatResponse(reply, suggestions(lang));
    }

    private ChatResponse compatibilityPair(String donor, String recipient) {
        boolean ok = CAN_RECEIVE_FROM.get(recipient).contains(donor);
        String reply = (ok ? "Yes. " : "No. ")
                + "A donor with " + donor + (ok ? " can" : " cannot") + " give red blood cells to a patient with " + recipient + ".\n"
                + "A patient with " + recipient + " can receive from: " + String.join(", ", CAN_RECEIVE_FROM.get(recipient)) + ".\n\n"
                + "This is the standard ABO and Rh rule. The hospital always confirms with a cross-match.";
        return new ChatResponse(reply, List.of("Find " + recipient + " blood", "What are donor ranks?"));
    }

    private ChatResponse eligibility(String lang) {
        String msg = switch (lang) {
            case "hi" -> "श्रीकेयर में दाता तभी दिखते हैं जब वे उपलब्ध हों, कोई पुरानी बीमारी न हो और पिछला दान 3 महीने से पहले हुआ हो। अंतिम चिकित्सीय निर्णय डॉक्टर लेते हैं।";
            case "te" -> "శ్రీకేయర్‌లో దాత అందుబాటులో ఉన్నప్పుడే, దీర్ఘకాలిక వ్యాధి లేనప్పుడు, చివరి దానం 3 నెలల క్రితం అయినప్పుడు మాత్రమే శోధనలో కనిపిస్తారు. తుది నిర్ణయం వైద్యులు తీసుకుంటారు.";
            default -> "In SriCare a donor appears in search results when they are marked available, "
                    + "have not flagged a chronic condition, and last donated more than 3 months ago.\n\n"
                    + "This is only the app's matching rule. A doctor or blood bank makes the real medical decision.";
        };
        return new ChatResponse(msg, suggestions(lang));
    }

    private ChatResponse ranks(String lang) {
        String msg = switch (lang) {
            case "hi" -> "दाता को दर्ज दान के आधार पर रैंक मिलती है:\n- ब्रॉन्ज़: 2 दान\n- सिल्वर: 3 दान\n- गोल्ड: 4 या अधिक दान";
            case "te" -> "నమోదైన దానాల ఆధారంగా ర్యాంకులు:\n- బ్రాంజ్: 2 దానాలు\n- సిల్వర్: 3 దానాలు\n- గోల్డ్: 4 లేదా అంతకంటే ఎక్కువ";
            default -> "Donors earn a rank from the donations recorded for them:\n"
                    + "- Bronze: 2 donations\n- Silver: 3 donations\n- Gold: 4 or more\n\n"
                    + "Your rank is shown on your donor page, and patients see a small badge next to your name in search results.";
        };
        return new ChatResponse(msg, suggestions(lang));
    }

    private ChatResponse records() {
        return new ChatResponse(
                "Hospital staff can add prescriptions, medical reports and bills for a patient, with an image if needed. "
                        + "Patients see them under My records, newest first. Hospitals can search a patient by name or village.",
                suggestions());
    }

    private ChatResponse bankHelp() {
        return new ChatResponse(
                "Blood banks open the Inventory dashboard and choose Add units or Remove units for a blood group.\n"
                        + "- A group with fewer than 5 units is outlined in red.\n"
                        + "- A group not updated for 10 hours shows an alert message and plays a sound.",
                suggestions());
    }

    private ChatResponse becomeDonor(String lang) {
        String msg = switch (lang) {
            case "hi" -> "दाता बनने के लिए: Register → Donor चुनें, अपना विवरण भरें और लोकेशन सक्षम करें। इसके बाद आप अपने डैशबोर्ड से अनुरोध स्वीकार या अस्वीकार कर सकते हैं।";
            case "te" -> "దాత కావడానికి: Register → Donor ఎంచుకోండి, మీ వివరాలు నింపి లొకేషన్ అనుమతించండి. తర్వాత మీ డ్యాష్‌బోర్డ్ నుండి అభ్యర్థనలను అంగీకరించవచ్చు.";
            default -> "To become a donor: choose Register, then Donor, fill in your details, and press \"Use my current location\" "
                    + "so patients nearby can find you. After signing up you can accept or decline requests from your donor page.";
        };
        return new ChatResponse(msg, suggestions(lang));
    }

    private List<String> suggestions() {
        return suggestions("en");
    }

    private List<String> suggestions(String lang) {
        return switch (lang) {
            case "hi" -> List.of("मेरे पास O- रक्त ढूंढें", "A+ को कौन दान कर सकता है?", "मैं दाता कैसे बनूं?", "दाता रैंक क्या हैं?");
            case "te" -> List.of("నా దగ్గర O- రక్తం కనుగొనండి", "A+ కు ఎవరు దానం చేయవచ్చు?", "నేను దాతగా ఎలా నమోదు కావాలి?", "దాత ర్యాంకులు ఏమిటి?");
            default -> List.of("Find O- blood near me", "Who can donate to A+?", "How do I become a donor?", "What are donor ranks?");
        };
    }

    private String detectLanguage(String text) {
        if (text == null) return "en";
        if (text.matches(".*[\\u0C00-\\u0C7F].*")) return "te";
        if (text.matches(".*[\\u0900-\\u097F].*")) return "hi";
        return "en";
    }

    private List<String> detectGroups(String text) {
        List<String> found = new ArrayList<>();
        String lowerText = text.toLowerCase(Locale.ROOT);
        Matcher m = BLOOD_GROUP.matcher(text);
        while (m.find()) {
            String letters = m.group(1).toUpperCase(Locale.ROOT);
            String sign = m.group(2).toLowerCase(Locale.ROOT);

            boolean signIsWord = !sign.equals("+") && !sign.equals("-");
            if (signIsWord && m.group(1).equals("a")
                    && !lowerText.contains("blood") && !lowerText.contains("group") && !lowerText.contains("type")) {
                continue;
            }
            boolean positive = sign.equals("+") || sign.startsWith("pos");
            String g = letters + (positive ? "+" : "-");
            if (!found.contains(g)) found.add(g);
        }
        return found;
    }

    private boolean has(String lower, String... stems) {
        for (String s : stems) {
            if (lower.contains(s)) return true;
        }
        return false;
    }
}
