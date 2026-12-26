"""Medical report OCR & structured AI Q&A analyzer (RapidOCR + clinical reference ranges).

Works 100% locally with zero external API keys required (and supports optional
OpenAI-compatible Vision LLM when SRICARE_AI_API_KEY + SRICARE_AI_API_URL are set).
Supports CBC, blood group, blood sugar, lipid, kidney, liver, thyroid, and prescription reports.
"""
from __future__ import annotations

import base64
import io
import os
import re
from typing import Any

import numpy as np
from PIL import Image

try:
    from rapidocr_onnxruntime import RapidOCR
    _OCR_ENGINE = RapidOCR()
except Exception:
    _OCR_ENGINE = None

# Standard adult reference ranges (educational decision support only; not a diagnosis)
REFERENCE_RANGES: list[dict[str, Any]] = [
    {
        "key": "hemoglobin",
        "label": "Hemoglobin (Hb)",
        "patterns": [r"ha?emoglobin", r"\bhgb\b", r"\bhb\b"],
        "min": 12.0, "max": 17.5, "unit": "g/dL",
        "low_meaning": "Low hemoglobin can indicate anemia, iron deficiency, or blood loss. It may cause fatigue and can temporarily defer blood donation (<12.5 g/dL).",
        "high_meaning": "High hemoglobin can be linked to dehydration, smoking, high altitude, or red-cell overproduction.",
    },
    {
        "key": "wbc",
        "label": "White Blood Cells (WBC / TLC)",
        "patterns": [r"wbc", r"white blood", r"total leucocyte", r"total leukocyte", r"\btlc\b"],
        "min": 4000, "max": 11000, "unit": "/µL", "alt_scale": (2.0, 40.0, 1000.0, "10^3/µL"),
        "low_meaning": "Low WBC (leukopenia) can occur with viral infections, certain medications, or bone marrow suppression.",
        "high_meaning": "Elevated WBC (leukocytosis) commonly indicates infection, inflammation, stress, or immune response.",
    },
    {
        "key": "rbc",
        "label": "Red Blood Cells (RBC)",
        "patterns": [r"\brbc\b", r"red blood cell"],
        "min": 4.2, "max": 5.9, "unit": "million/µL",
        "low_meaning": "Low RBC count is often associated with anemia, nutritional deficiencies, or chronic illness.",
        "high_meaning": "High RBC count may be seen with dehydration or elevated oxygen demand.",
    },
    {
        "key": "platelets",
        "label": "Platelets (PLT)",
        "patterns": [r"platelet", r"\bplt\b"],
        "min": 150000, "max": 450000, "unit": "/µL", "alt_scale": (20.0, 1000.0, 1000.0, "10^3/µL"),
        "low_meaning": "Low platelets (thrombocytopenia) increases bleeding risk and is closely monitored in dengue or viral fevers.",
        "high_meaning": "High platelets (thrombocytosis) can reflect inflammation, iron deficiency, or recovery after infection.",
    },
    {
        "key": "hematocrit",
        "label": "Hematocrit (PCV / HCT)",
        "patterns": [r"hematocrit", r"haematocrit", r"\bpcv\b", r"\bhct\b"],
        "min": 36.0, "max": 50.0, "unit": "%",
        "low_meaning": "Low PCV/HCT parallels anemia or fluid dilution.",
        "high_meaning": "High PCV/HCT can occur with dehydration or elevated red cell mass.",
    },
    {
        "key": "glucose_fasting",
        "label": "Blood Glucose (Fasting)",
        "patterns": [r"fasting.*glucose", r"fasting.*sugar", r"\bfbs\b", r"glucose\s*\(?f\)?"],
        "min": 70.0, "max": 99.0, "unit": "mg/dL",
        "low_meaning": "Low fasting blood sugar (hypoglycemia) can cause dizziness, sweating, or weakness.",
        "high_meaning": "Elevated fasting glucose (100–125 mg/dL prediabetes; ≥126 mg/dL diabetes range) warrants physician review.",
    },
    {
        "key": "glucose_random",
        "label": "Blood Glucose (Random / PP)",
        "patterns": [r"random.*glucose", r"random.*sugar", r"\brbs\b", r"ppbs", r"post.?prandial.*glucose", r"blood sugar"],
        "min": 70.0, "max": 140.0, "unit": "mg/dL",
        "low_meaning": "Low blood sugar may cause shakiness or faintness and needs prompt attention if symptomatic.",
        "high_meaning": "High random/post-meal glucose can suggest impaired glucose tolerance or diabetes.",
    },
    {
        "key": "hba1c",
        "label": "HbA1c",
        "patterns": [r"hba1c", r"glycated h"],
        "min": 4.0, "max": 5.6, "unit": "%",
        "low_meaning": "Very low HbA1c is uncommon and can occur with hemolytic conditions or recent transfusion.",
        "high_meaning": "HbA1c 5.7–6.4% suggests prediabetes; ≥6.5% falls in the diabetes range over the past ~3 months.",
    },
    {
        "key": "creatinine",
        "label": "Serum Creatinine",
        "patterns": [r"creatinine"],
        "min": 0.6, "max": 1.3, "unit": "mg/dL",
        "low_meaning": "Low creatinine usually reflects lower muscle mass and is rarely a concern on its own.",
        "high_meaning": "Elevated creatinine can indicate reduced kidney filtration or dehydration.",
    },
    {
        "key": "urea",
        "label": "Blood Urea / BUN",
        "patterns": [r"blood urea", r"\burea\b", r"\bbun\b"],
        "min": 15.0, "max": 45.0, "unit": "mg/dL",
        "low_meaning": "Low urea can be seen with low protein intake or liver conditions.",
        "high_meaning": "Elevated urea can occur with dehydration, high protein intake, or kidney strain.",
    },
    {
        "key": "cholesterol",
        "label": "Total Cholesterol",
        "patterns": [r"total cholesterol", r"cholesterol"],
        "min": 120.0, "max": 200.0, "unit": "mg/dL",
        "low_meaning": "Very low cholesterol is uncommon and usually benign unless paired with other symptoms.",
        "high_meaning": "Total cholesterol ≥200 mg/dL increases long-term cardiovascular risk; review LDL/HDL ratio.",
    },
    {
        "key": "tsh",
        "label": "TSH (Thyroid)",
        "patterns": [r"\btsh\b", r"thyroid stimulating"],
        "min": 0.4, "max": 4.0, "unit": "mIU/L",
        "low_meaning": "Low TSH can indicate hyperthyroidism (overactive thyroid).",
        "high_meaning": "High TSH can indicate hypothyroidism (underactive thyroid).",
    },
    {
        "key": "bilirubin",
        "label": "Total Bilirubin",
        "patterns": [r"total bilirubin", r"bilirubin"],
        "min": 0.2, "max": 1.2, "unit": "mg/dL",
        "low_meaning": "Low bilirubin is generally normal.",
        "high_meaning": "Elevated bilirubin may relate to liver inflammation, bile flow obstruction, or hemolysis.",
    },
    {
        "key": "sgpt",
        "label": "SGPT / ALT",
        "patterns": [r"\bsgpt\b", r"\balt\b"],
        "min": 7.0, "max": 56.0, "unit": "U/L",
        "low_meaning": "Low ALT is usually normal.",
        "high_meaning": "Elevated ALT/SGPT can indicate liver irritation, fatty liver, infection, or medication effects.",
    },
]

NUMBER_RE = re.compile(r"(?<![A-Za-z0-9.])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?![A-Za-z0-9])")
BLOOD_GROUP_RE = re.compile(r"(?:blood\s*group|abo\s*/?\s*rh|group)\s*[:\-]?\s*(AB|A|B|O)\s*(\+|\-|positive|negative|pos|neg)(?=\s|$|[,.;)/])", re.IGNORECASE)


def extract_text_from_image(image_bytes: bytes) -> list[str]:
    if _OCR_ENGINE is None:
        raise RuntimeError("RapidOCR engine is not installed. Run: pip install rapidocr-onnxruntime")
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    # Upscale very small screenshots/photos for sharper OCR
    w, h = img.size
    if max(w, h) < 1200:
        scale = min(2.0, 1200 / max(w, h))
        img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
    arr = np.array(img)
    result, _ = _OCR_ENGINE(arr)
    if not result:
        return []
    # Sort top-to-bottom then left-to-right and cluster tokens into lines
    items = []
    for box, text, conf in result:
        xs = [p[0] for p in box]
        ys = [p[1] for p in box]
        cy = (min(ys) + max(ys)) / 2.0
        lx = min(xs)
        bh = max(8.0, max(ys) - min(ys))
        items.append((cy, lx, bh, str(text).strip(), float(conf)))
    items.sort(key=lambda t: (t[0], t[1]))

    lines: list[list[tuple[float, float, float, str, float]]] = []
    for it in items:
        if not lines:
            lines.append([it])
            continue
        last_cy = np.mean([x[0] for x in lines[-1]])
        tol = max(12.0, lines[-1][0][2] * 0.7)
        if abs(it[0] - last_cy) <= tol:
            lines[-1].append(it)
        else:
            lines.append([it])

    joined = []
    for ln in lines:
        ln.sort(key=lambda t: t[1])
        joined.append(" ".join(x[3] for x in ln if x[3]))
    return joined


def parse_findings(lines: list[str]) -> tuple[list[dict[str, Any]], str | None]:
    findings: list[dict[str, Any]] = []
    seen: set[str] = set()
    full_text = "\n".join(lines)

    blood_group = None
    bg_match = BLOOD_GROUP_RE.search(full_text)
    if bg_match:
        abo = bg_match.group(1).upper()
        rh_raw = bg_match.group(2).lower()
        rh = "+" if rh_raw in ("+", "positive", "pos") else "-"
        blood_group = f"{abo}{rh}"

    for idx, line in enumerate(lines):
        low_line = line.lower()
        # Look at current line (and next line only if no number is present on current line)
        for spec in REFERENCE_RANGES:
            if spec["key"] in seen:
                continue
            if any(re.search(p, low_line) for p in spec["patterns"]):
                # Strip the matched keyword before grabbing the numeric measurement
                search_target = line
                nums = NUMBER_RE.findall(search_target)
                if not nums and idx + 1 < len(lines):
                    nums = NUMBER_RE.findall(lines[idx + 1])
                if not nums:
                    continue
                try:
                    raw_num = float(nums[0].replace(",", ""))
                except ValueError:
                    continue

                unit = spec["unit"]
                val = raw_num
                if "alt_scale" in spec:
                    lo, hi, mult, _ = spec["alt_scale"]
                    if lo <= val <= hi:
                        val = val * mult
                if val < spec["min"]:
                    status = "LOW"
                    meaning = spec["low_meaning"]
                elif val > spec["max"]:
                    status = "HIGH"
                    meaning = spec["high_meaning"]
                else:
                    status = "NORMAL"
                    meaning = f"Within the typical adult reference range ({spec['min']}–{spec['max']} {unit})."

                seen.add(spec["key"])
                findings.append({
                    "key": spec["key"],
                    "label": spec["label"],
                    "value": round(val, 2) if val % 1 else int(val),
                    "rawValue": raw_num,
                    "unit": unit,
                    "referenceRange": f"{spec['min']}–{spec['max']} {unit}",
                    "status": status,
                    "explanation": meaning,
                    "sourceLine": line,
                })
    return findings, blood_group


def _lang_from_question(question: str, preferred: str | None) -> str:
    if preferred in ("en", "hi", "te"):
        return preferred
    if re.search(r"[\u0C00-\u0C7F]", question):
        return "te"
    if re.search(r"[\u0900-\u097F]", question):
        return "hi"
    return "en"


def build_chatgpt_style_answer(
    lines: list[str],
    findings: list[dict[str, Any]],
    blood_group: str | None,
    question: str,
    lang: str,
) -> tuple[str, list[str]]:
    q_low = (question or "").lower().strip()
    raw_preview = "\n".join(lines[:25])

    abnormal = [f for f in findings if f["status"] != "NORMAL"]
    normal = [f for f in findings if f["status"] == "NORMAL"]

    # Actionable next-step guidance per parameter key (used when HIGH/LOW or asked "what to do")
    next_steps_map: dict[str, dict[str, str]] = {
        "hemoglobin": {
            "LOW": "Include iron-rich foods (spinach, dates, pomegranate, lentils, jaggery) + vitamin C; consult a doctor for iron/B12 check before donating blood.",
            "HIGH": "Stay well hydrated and review with a physician if persistently elevated.",
        },
        "platelets": {
            "LOW": "Monitor closely for fever, bruising, or bleeding; stay hydrated (ORS/fluids) and consult a doctor promptly if <100,000/µL.",
            "HIGH": "Usually reactive after infection or iron deficiency; follow up with a physician.",
        },
        "wbc": {
            "HIGH": "May point to infection or inflammation; share fever/cough symptoms with your doctor.",
            "LOW": "Avoid crowded/unhygienic exposure if fever develops and consult your physician.",
        },
        "glucose_fasting": {
            "HIGH": "Reduce refined sugars/white rice, walk 30 min daily, and repeat fasting glucose + HbA1c with your doctor.",
            "LOW": "Take a fast-acting carb (glucose/juice) if dizzy and review medication timing with your doctor.",
        },
        "glucose_random": {
            "HIGH": "Limit sugary drinks/snacks and confirm with a Fasting Blood Sugar + HbA1c test.",
            "LOW": "Have a light meal/juice if symptomatic and consult a physician.",
        },
        "hba1c": {
            "HIGH": "Focus on balanced low-GI meals, regular exercise, and schedule a physician review for 3-month sugar control.",
            "LOW": "Discuss with your doctor if unexpected.",
        },
        "creatinine": {
            "HIGH": "Maintain proper hydration, avoid unnecessary NSAID painkillers, and consult a physician/nephrologist.",
            "LOW": "Usually benign; discuss if muscle weakness is present.",
        },
        "cholesterol": {
            "HIGH": "Cut fried/saturated fats, add fiber (oats, vegetables) and daily walking; check full lipid profile.",
            "LOW": "Usually benign.",
        },
        "tsh": {
            "HIGH": "Consult an endocrinologist/physician for thyroid hormone evaluation (Free T4).",
            "LOW": "Consult a physician to evaluate overactive thyroid (Free T3/T4).",
        },
        "bilirubin": {
            "HIGH": "Avoid alcohol/oily foods, stay hydrated, and consult a doctor for liver/jaundice evaluation.",
            "LOW": "Usually normal.",
        },
        "sgpt": {
            "HIGH": "Avoid alcohol and self-medication, eat light home-cooked meals, and consult a doctor.",
            "LOW": "Usually normal.",
        },
    }

    # Check if user asked specifically about blood donation eligibility or next steps
    asked_donate = any(k in q_low for k in ["donat", "eligible", "give blood", "దానం", "రక్తదానం", "दान", "रक्तदान"])
    asked_next = any(k in q_low for k in [
        "what to do", "what should i do", "next step", "remedy", "advice", "diet", "food", "care",
        "em cheyali", "emi cheyali", "ela", "kya kare", "kya karna", "ఉపాయం", "ఏం చేయాలి", "क्या करें", "क्या करना"
    ])
    asked_abnormal = any(k in q_low for k in ["abnormal", "high", "low", "problem", "risk", "wrong", "issue", "worried", "serious", "అసాमान्य", "असामान्य"])
    asked_hb = any(k in q_low for k in ["hemoglobin", "hb", "anemia", "iron", "హిమోగ్లోబిన్", "हीमोग्लोबिन"])
    asked_plt = any(k in q_low for k in ["platelet", "plt", "dengue", "ప్లేట్‌లెట్", "प्लेटलेट"])
    asked_sugar = any(k in q_low for k in ["sugar", "glucose", "diabetes", "hba1c", "fbs", "rbs"])
    asked_text = any(k in q_low for k in ["raw text", "ocr", "transcribe", "read everything", "exact text", "పూర్తి టెక్స్ట్", "पूरा टेक्स्ट"])

    parts: list[str] = []

    if asked_text:
        parts.append("Here is the exact text I read from your uploaded report:")
        parts.append(raw_preview or "(No readable text was detected in the image.)")
    elif not findings and not blood_group:
        if lines:
            if lang == "te":
                parts.append("మీ రిపోర్ట్ నుండి టెక్స్ట్ చదివాను, కానీ స్పష్టమైన ల్యాబ్ సంఖ్యలు ఆటోమేటిక్‌గా గుర్తించబడలేదు.")
                parts.append("**చదివిన టెక్స్ట్:**\n" + raw_preview[:900])
                parts.append("**తర్వాత ఏం చేయాలి:**\n• రిపోర్ట్ ఫొటోను స్పష్టంగా, నేరుగా లైట్‌లో తీసి అప్‌లోడ్ చేయండి (CBC, షుగర్, బ్లడ్ గ్రూప్).\n• లేదా మీ రిపోర్ట్‌లోని విలువను టైప్ చేసి అడగండి (ఉదా: *'Hemoglobin 10.5 ఉంది ఏం చేయాలి?'*).")
            elif lang == "hi":
                parts.append("मैंने आपकी इमेज से टेक्स्ट पढ़ा, लेकिन स्टैंडर्ड लैब वैल्यू अपने-आप पहचान में नहीं आईं।")
                parts.append("**निकाला गया टेक्स्ट:**\n" + raw_preview[:900])
                parts.append("**आगे क्या करें:**\n• रिपोर्ट की साफ़, सीधी फोटो अपलोड करें (CBC, शुगर, ब्लड ग्रुप आदि)।\n• या वैल्यू टाइप करके पूछें (जैसे: *'Hemoglobin 10.5 है, क्या करें?'*)।")
            else:
                parts.append("I read the text from your image, though standard lab numbers weren't matched automatically.")
                parts.append("**Extracted text:**\n" + raw_preview[:900])
                parts.append("**What to do next:**\n• Upload a clear, well-lit, straight-on photo of the lab table (CBC, Sugar, Kidney/Liver, or Blood Group card).\n• Or type any test name and value here (for example: *'My hemoglobin is 10.5, what should I do?'*).")
        else:
            if lang == "te":
                parts.append("ఈ ఫొటోలో టెక్స్ట్ స్పష్టంగా కనిపించలేదు. దయచేసి లైట్‌లో స్పష్టమైన రిపోర్ట్ ఫొటో అప్‌లోడ్ చేయండి.")
            elif lang == "hi":
                parts.append("इस फोटो में टेक्स्ट साफ़ नहीं पढ़ा जा सका। कृपया रोशनी में साफ़ और सीधी फोटो अपलोड करें।")
            else:
                parts.append("I couldn't clearly read text from this image. Please upload a brighter, sharper, straight-on photo of the report.")
    else:
        if asked_next:
            if lang == "te":
                parts.append("**మీ రిపోర్ట్ ఆధారంగా తదుపరి సూచనలు (What to do next):**")
            elif lang == "hi":
                parts.append("**आपकी रिपोर्ट के आधार पर अगले कदम (What to do next):**")
            else:
                parts.append("**Recommended Next Steps Based on Your Report:**")
            if abnormal:
                for f in abnormal:
                    tip = next_steps_map.get(f["key"], {}).get(f["status"], f["explanation"])
                    parts.append(f"• **{f['label']} ({f['value']} {f['unit']} — {f['status']})**: {tip}")
            else:
                parts.append("• All detected parameters are within normal limits. Maintain balanced hydration, nutrition, and save this report in **My Records**.")
            parts.append("• Consult a qualified doctor with the full report before starting or stopping any medicine.")
        elif asked_hb:
            hb = next((f for f in findings if f["key"] == "hemoglobin"), None)
            if hb:
                parts.append(f"**Hemoglobin (Hb): {hb['value']} {hb['unit']} — {hb['status']}**\nTypical range: {hb['referenceRange']}.\n{hb['explanation']}")
                if isinstance(hb["value"], (int, float)):
                    if hb["value"] < 12.5:
                        parts.append("Blood donation note: Because Hb is below 12.5 g/dL, blood banks usually advise deferring donation until levels recover.")
                    else:
                        parts.append("Blood donation note: Your Hb meets the typical ≥12.5 g/dL screening threshold (a doctor still confirms final eligibility).")
        elif asked_plt:
            plt = next((f for f in findings if f["key"] == "platelets"), None)
            if plt:
                parts.append(f"**Platelets (PLT): {plt['value']} {plt['unit']} — {plt['status']}**\nTypical range: {plt['referenceRange']}.\n{plt['explanation']}")
        elif asked_sugar:
            sugars = [f for f in findings if f["key"] in ("glucose_fasting", "glucose_random", "hba1c")]
            for s in sugars:
                parts.append(f"**{s['label']}: {s['value']} {s['unit']} — {s['status']}** (ref: {s['referenceRange']})\n{s['explanation']}")
        elif asked_donate:
            parts.append("**Blood Donation Eligibility Check (from your report):**")
            hb = next((f for f in findings if f["key"] == "hemoglobin"), None)
            if hb:
                if float(hb["value"]) >= 12.5:
                    parts.append(f"• Hemoglobin is {hb['value']} {hb['unit']} (meets typical ≥12.5 g/dL screening).")
                else:
                    parts.append(f"• Hemoglobin is {hb['value']} {hb['unit']} (below the ≥12.5 g/dL guideline — defer donation until advised by a doctor).")
            else:
                parts.append("• Hemoglobin was not detected on this page — a finger-prick Hb check is performed at the blood bank.")
            if blood_group:
                parts.append(f"• Detected Blood Group: **{blood_group}**.")
            if abnormal:
                parts.append("• Because some values are flagged out of range (" + ", ".join(f"{f['label']} ({f['status']})" for f in abnormal) + "), share this report with the blood bank medical officer before donating.")
        elif asked_abnormal:
            if abnormal:
                parts.append(f"I found **{len(abnormal)} value(s) outside the standard reference range**:")
                for f in abnormal:
                    parts.append(f"• **{f['label']}**: {f['value']} {f['unit']} (**{f['status']}**, normal: {f['referenceRange']})\n  {f['explanation']}")
            else:
                parts.append("Good news — all detected parameters on this report appear **within standard reference ranges**!")
        else:
            # Default ChatGPT-style complete structured summary
            header = f"I analyzed your uploaded medical report ({len(findings)} lab parameter(s) extracted"
            if blood_group:
                header += f", Blood Group: **{blood_group}**"
            header += ")."
            parts.append(header)

            if abnormal:
                parts.append(f"\n**Values needing attention ({len(abnormal)}):**")
                for f in abnormal:
                    arrow = "↑" if f["status"] == "HIGH" else "↓"
                    parts.append(f"• {arrow} **{f['label']}: {f['value']} {f['unit']} ({f['status']})** — ref {f['referenceRange']}\n  {f['explanation']}")
            if normal:
                parts.append(f"\n**Normal values ({len(normal)}):**")
                for f in normal:
                    parts.append(f"• ✓ **{f['label']}: {f['value']} {f['unit']}** — normal ({f['referenceRange']})")

            if blood_group:
                parts.append(f"\n**Blood Group Detected:** {blood_group}")

            # Smart summary advice + specific next steps
            if lang == "te":
                parts.append("\n**తర్వాత ఏం చేయాలి (What to do next):**")
            elif lang == "hi":
                parts.append("\n**आगे क्या करें (What to do next):**")
            else:
                parts.append("\n**What to Do Next:**")
            if abnormal:
                for f in abnormal:
                    tip = next_steps_map.get(f["key"], {}).get(f["status"], "")
                    if tip:
                        parts.append(f"• **{f['label']} ({f['status']})**: {tip}")
                parts.append("• Share these flagged results with a qualified doctor for proper clinical correlation.")
            else:
                parts.append("• All extracted markers look within normal limits. Keep a copy in SriCare under **My Records**.")
            parts.append("• Ask me any doubt below — e.g. *'What should I do next?'*, *'Am I eligible to donate blood?'*, or *'Explain my high/low values'*.")

    if lang == "hi":
        parts.append("\n*नोट: यह AI रिपोर्ट सारांश केवल शैक्षणिक सहायता के लिए है — किसी भी चिकित्सा निर्णय के लिए डॉक्टर से परामर्श लें।*")
        suggestions = ["मुझे आगे क्या करना चाहिए?", "क्या मैं रक्तदान कर सकता हूँ?", "कौन सी रिपोर्ट वैल्यू असामान्य हैं?", "रिपोर्ट का पूरा टेक्स्ट दिखाएं"]
    elif lang == "te":
        parts.append("\n*గమనిక: ఈ AI రిపోర్ట్ వివరణ అవగాహన కోసం మాత్రమే — చికిత్స లేదా నిర్ణయాల కోసం డాక్టర్‌ను సంప్రదించండి.*")
        suggestions = ["నేను తర్వాత ఏం చేయాలి?", "నేను రక్తదానం చేయవచ్చా?", "ఏ విలువలు సాధారణ స్థాయిలో లేవు?", "పూర్తి టెక్స్ట్ చూపించు"]
    else:
        parts.append("\n*Disclaimer: This AI summary is for educational guidance only and is not a medical diagnosis. Always confirm results with your doctor.*")
        suggestions = [
            "What should I do next?",
            "Which values need attention?",
            "Am I eligible to donate blood?",
            "Show raw extracted text",
        ]

    return "\n".join(parts), suggestions


def try_vision_llm(image_bytes: bytes, mime: str, question: str, ocr_text: str, lang: str) -> str | None:
    """Optional OpenAI-compatible Vision API if user sets SRICARE_AI_API_URL + SRICARE_AI_API_KEY."""
    api_url = os.getenv("SRICARE_AI_API_URL", "").strip()
    api_key = os.getenv("SRICARE_AI_API_KEY", "").strip()
    model = os.getenv("SRICARE_AI_MODEL", "gpt-4o-mini").strip()
    if not api_url or not api_key:
        return None
    try:
        import requests
        b64 = base64.b64encode(image_bytes).decode("utf-8")
        lang_hint = "Reply in Telugu." if lang == "te" else "Reply in Hindi." if lang == "hi" else "Reply in clear English."
        user_q = question.strip() or "Read this medical report image completely, list every parameter with status (Normal/High/Low), explain what it means simply, and suggest next steps."
        payload = {
            "model": model,
            "temperature": 0.2,
            "max_tokens": 700,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are SriCare's helpful medical-report assistant (like ChatGPT). "
                        f"{lang_hint} Read lab values accurately, explain them clearly with bullet points, "
                        "mention blood donation eligibility if hemoglobin/blood group is visible, "
                        "and include a brief reminder to consult a physician."
                    ),
                },
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": f"{user_q}\n\nLocal OCR reference text:\n{ocr_text[:2500]}"},
                        {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
                    ],
                },
            ],
        }
        r = requests.post(
            api_url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
            timeout=25,
        )
        if r.status_code == 200:
            return r.json()["choices"][0]["message"]["content"]
    except Exception:
        return None
    return None


def analyze_report_image(
    image_bytes: bytes,
    filename: str = "report.png",
    content_type: str = "image/png",
    question: str = "",
    language: str = "en",
) -> dict[str, Any]:
    lines = extract_text_from_image(image_bytes)
    findings, blood_group = parse_findings(lines)
    lang = _lang_from_question(question, language)
    ocr_text = "\n".join(lines)

    llm_reply = try_vision_llm(image_bytes, content_type or "image/png", question, ocr_text, lang)
    if llm_reply:
        engine = "VISION_LLM_PLUS_RAPIDOCR"
        reply = llm_reply
        suggestions = ["Which values need attention?", "Am I eligible to donate blood?", "Show raw extracted text"]
    else:
        engine = "LOCAL_RAPIDOCR_CLINICAL_ANALYZER"
        reply, suggestions = build_chatgpt_style_answer(lines, findings, blood_group, question, lang)

    return {
        "filename": filename,
        "engine": engine,
        "ocrLinesCount": len(lines),
        "rawText": ocr_text,
        "bloodGroupDetected": blood_group,
        "findings": findings,
        "abnormalCount": sum(1 for f in findings if f["status"] != "NORMAL"),
        "normalCount": sum(1 for f in findings if f["status"] == "NORMAL"),
        "reply": reply,
        "suggestions": suggestions,
    }
