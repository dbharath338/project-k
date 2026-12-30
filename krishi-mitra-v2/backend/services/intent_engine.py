import json
import os
import re
import urllib.request
from typing import Any, Dict, Optional, Tuple
from services.advisory_kb import get_disease_advisory

CROP_KEYWORDS = {
    "tomato": ["tomato", "టమాటా", "టమోటా", "టమాటో", "tamata", "tomata"],
    "potato": ["potato", "బంగాళాదుంప", "ఆలూ", "bangaladumpa"],
    "pepper": ["pepper", "chilli", "mirchi", "మిరప", "mirapa"],
    "paddy": ["paddy", "rice", "వరి", "ధాన్యం", "vari", "dhanyam"],
    "cotton": ["cotton", "పత్తి", "patti"],
    "groundnut": ["groundnut", "peanut", "వేరుశనగ", "verusenaga"],
}

SYMPTOM_KEYWORDS = {
    "yellow spots": ["yellow spot", "yellowing", "pasupu", "పసుపు", "macchalu", "మచ్చలు", "yellow"],
    "brown spots": ["brown spot", "dark spot", "గోధుమ", "నల్ల మచ్చ", "blight", "spots", "black"],
    "leaf curl": ["curl", "curling", "ముడత", "mudatha", "twisting"],
    "wilting": ["wilt", "wilting", "వాడి", "vaadi", "drooping", "drying", "dry"],
    "holes / pests": ["hole", "holes", "worm", "insect", "పురుగు", "రంధ్రాలు", "whitefly", "దోమ", "mite"],
}

PART_KEYWORDS = {
    "lower older leaves": ["lower", "old", "bottom", "క్రింది", "kindha", "paatha"],
    "upper new leaves": ["top", "new", "upper", "పై", "kotha", "meeda"],
    "whole plant / stem": ["whole", "all", "stem", "fruit", "కాండం", "కాయ", "అంతా"],
}

SPREAD_KEYWORDS = {
    "spreading fast": ["fast", "quick", "rapid", "many", "వేగంగా", "ఎక్కువ", "chala", "yes", "అవును"],
    "spreading slowly": ["slow", "few", "one or two", "కొద్దిగా", "నెమ్మదిగా", "konchem", "no", "లేదు"],
}

FIELD_KEYWORDS = {
    "wet / recent rain": ["rain", "wet", "dew", "humid", "water", "వర్షం", "తడి", "మంచు", "నీరు"],
    "dry / hot sun": ["dry", "hot", "heat", "sun", "ఎండ", "పొడి", "వేడి"],
}


def _extract_entities(text: str) -> Dict[str, str]:
    lower = text.lower()
    extracted: Dict[str, str] = {}
    for crop, words in CROP_KEYWORDS.items():
        if any(w in lower for w in words):
            extracted["crop_hint"] = crop
            break

    found_symptoms = [sym for sym, words in SYMPTOM_KEYWORDS.items() if any(w in lower for w in words)]
    if found_symptoms:
        extracted["symptom_text"] = ", ".join(found_symptoms)

    dur_match = re.search(
        r"(\d+|one|two|three|four|five|six|seven|ten|oka|rendu|moodu|nalugu|aidu)\s*(day|days|week|weeks|roju|rojulu|rojula|vaaram|రోజు|రోజులు|రోజులుగా|వారం)?",
        lower,
    )
    if dur_match and dur_match.group(1):
        unit = dur_match.group(2) or "days"
        extracted["duration_text"] = f"{dur_match.group(1)} {unit}".strip()

    for part, words in PART_KEYWORDS.items():
        if any(w in lower for w in words):
            extracted["affected_part"] = part
            break

    for spread, words in SPREAD_KEYWORDS.items():
        if any(w in lower for w in words):
            extracted["spread_rate"] = spread
            break

    for cond, words in FIELD_KEYWORDS.items():
        if any(w in lower for w in words):
            extracted["field_condition"] = cond
            break

    return extracted


def _try_gemini_extract(utterance: str, ctx: Dict[str, Any]) -> Optional[Dict[str, str]]:
    """Use Gemini 3.1 Flash Lite (when GOOGLE_API_KEY is set) to parse natural Telugu/English farmer answers."""
    api_key = os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        prompt = (
            "Extract farmer crop problem fields from this message (Telugu, English, or transliterated Telugu). "
            f"Current known context: crop={ctx.get('crop_hint','')}, symptom={ctx.get('symptom_text','')}, "
            f"duration={ctx.get('duration_text','')}, part={ctx.get('affected_part','')}, "
            f"spread={ctx.get('spread_rate','')}, field={ctx.get('field_condition','')}.\n"
            f"Farmer said: {utterance!r}\n"
            "Return JSON with only the fields mentioned/clarified (omit empty): "
            '{"crop_hint":"", "symptom_text":"", "duration_text":"", "affected_part":"", "spread_rate":"", "field_condition":""}'
        )
        payload = json.dumps({
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "maxOutputTokens": 150,
                "thinkingConfig": {"thinkingBudget": 0},
            },
        }).encode("utf-8")
        req = urllib.request.Request(
            f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key={api_key}",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(text.strip())
            return {k: str(v).strip() for k, v in parsed.items() if v and str(v).strip()}
    except Exception:
        return None


def _generate_contextual_reply(utterance: str, ctx: Dict[str, Any], next_missing_slot: str, ready_for_photo: bool, lang: str) -> Optional[str]:
    """
    Generate a fresh, non-repetitive, input-specific response & brief follow-up question
    using Gemini 3.1 Flash Lite based on the farmer's exact details + reviewed context.
    Strictly obeys: voice alone never diagnoses; zero pesticide names or dosages.
    """
    api_key = os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        target_lang = "Telugu (తెలుగు script, simple farmer-friendly words)" if lang == "te" else "simple English"
        if ready_for_photo:
            task = (
                "Summarize the captured crop details in 1 short line, confirm with the farmer, and ask them "
                "to take a clear daylight photo of one leaf because voice alone cannot diagnose."
            )
        else:
            task = (
                f"Briefly acknowledge what the farmer just said ({utterance!r}) with 1 relevant observation about "
                f"their crop/symptom, and ask ONE short, specific follow-up question to clarify '{next_missing_slot}'."
            )

        prompt = (
            f"You are Krishi Mitra, a helpful agricultural voice assistant. Respond in {target_lang} (max 35 words).\n"
            f"Known details: crop={ctx.get('crop_hint')}, symptom={ctx.get('symptom_text')}, "
            f"duration={ctx.get('duration_text')}, part={ctx.get('affected_part')}, "
            f"spread={ctx.get('spread_rate')}, field={ctx.get('field_condition')}, turn={ctx.get('turn_count')}.\n"
            f"Task: {task}\n"
            "STRICT RULES: Never diagnose a disease from voice alone. Never mention any chemical pesticide, fungicide, or dosage. Vary your wording naturally."
        )
        payload = json.dumps({
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "maxOutputTokens": 140,
                "temperature": 0.7,
                "thinkingConfig": {"thinkingBudget": 0},
            },
        }).encode("utf-8")
        req = urllib.request.Request(
            f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key={api_key}",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            return text if text else None
    except Exception:
        return None


def _detect_intent(text: str, ctx: Dict[str, Any]) -> str:
    lower = text.lower().strip()
    if any(w in lower for w in ["switch to english", "english please", "ఇంగ్లీష్", "english"]):
        return "switch_language_en"
    if any(w in lower for w in ["telugu", "తెలుగు", "telugu lo"]):
        return "switch_language_te"
    if any(w in lower for w in ["stop", "ఆపు", "cancel", "quiet"]):
        return "stop"
    if any(w in lower for w in ["replay", "repeat", "again", "మళ్ళీ చెప్పు", "malli"]):
        return "replay"
    if any(w in lower for w in ["3d", "how it works", "explorer", "మోడల్ చూపించు"]):
        return "show_3d"
    if any(w in lower for w in ["scheme", "pm-kisan", "insurance", "పథకాలు", "బీమా"]):
        return "show_schemes"
    if any(w in lower for w in ["expert", "officer", "helpline", "kvk", "అధికారి", "doctor"]):
        return "expert_help"
    if any(w in lower for w in ["prevention", "prevent", "what to do", "నయం", "నివారణ"]):
        return "prevention_advice"
    if any(w in lower for w in ["symptom", "symptoms", "లక్షణాలు"]):
        return "explain_symptoms"
    if any(w in lower for w in ["result", "diagnosis", "what disease", "ఫలితం"]):
        return "explain_result"
    if any(w in lower for w in ["scan", "photo", "camera", "upload", "ఫోటో", "తీస్తాను"]):
        return "start_scan"

    # Continue brief repeated questioning if any entity is found OR we are already mid-discovery
    if _extract_entities(text) or ctx.get("awaiting_followup"):
        return "describe_problem"
    if any(w in lower for w in ["problem", "leaf", "leaves", "crop", "plant", "ఆకు", "చెట్టు", "పంట", "సమస్య", "help"]):
        return "describe_problem"
    return "fallback"


def _build_next_brief_question(ctx: Dict[str, Any], lang: str) -> Tuple[str, bool]:
    """
    Brief repeated questioning to get a detailed picture of the farmer's problem:
    1. Crop -> 2. Symptom -> 3. Duration -> 4. Affected Part -> 5. Spread / Field Condition.
    Asks ONE short question at a time.
    """
    crop = ctx.get("crop_hint")
    symptom = ctx.get("symptom_text")
    duration = ctx.get("duration_text")
    part = ctx.get("affected_part")
    spread = ctx.get("spread_rate")
    field = ctx.get("field_condition")

    if not crop:
        return (
            "ఏ పంటలో సమస్య ఉంది? (టమాటా, వరి, మిరప, బంగాళాదుంప?)"
            if lang == "te"
            else "Which crop has the problem? (for example: tomato, paddy, chilli, or potato)",
            False,
        )
    if not symptom:
        return (
            f"{crop.title()} ఆకులపై ఏ మార్పు కనిపిస్తోంది? (పసుపు మచ్చలు, గోధుమ మచ్చలు, ఆకు ముడత, లేదా వాడిపోవడమా?)"
            if lang == "te"
            else f"What do you see on your {crop} leaves? (yellow spots, brown spots, curling, wilting, or holes?)",
            False,
        )
    if not duration:
        return (
            f"{crop.title()} లో {symptom} ఎన్ని రోజులుగా కనిపిస్తోంది?"
            if lang == "te"
            else f"How many days ago did you first notice {symptom} on your {crop}?",
            False,
        )
    if not part:
        return (
            "ఇది క్రింది పాత ఆకులపై ఉందా లేక పై కొత్త ఆకులపై ఉందా?"
            if lang == "te"
            else "Is it mostly on the lower older leaves or the upper new leaves?",
            False,
        )
    if not spread and not field:
        return (
            "ఇది పొలంలో వేగంగా వ్యాపిస్తోందా? ఇటీవల వర్షం లేదా ఎక్కువ తేమ ఉందా?"
            if lang == "te"
            else "Is it spreading fast to nearby plants, and has there been recent rain or heavy dew?",
            False,
        )

    summary_bits = [x for x in [crop.title(), symptom, duration, part, spread or field] if x]
    summary_str = " · ".join(summary_bits)
    if lang == "te":
        return (
            f"సరే, పూర్తి వివరాలు: {summary_str}. సరైనదేనా? మాటతో మాత్రమే వ్యాధిని నిర్ధారించలేము కాబట్టి, ఇప్పుడు ఒక ఆకు స్పష్టమైన ఫోటో తీయండి.",
            True,
        )
    return (
        f"Got the full picture: {summary_str} — correct? Voice alone never diagnoses, so please take a clear daylight photo of one leaf now.",
        True,
    )


def process_voice_turn(utterance: str, session_context: Dict[str, Any]) -> Dict[str, Any]:
    ctx = dict(session_context or {})
    lang = ctx.get("language", "te")
    intent = _detect_intent(utterance, ctx)

    if intent == "switch_language_en":
        ctx["language"] = "en"
        reply = "Switched to English. Tell me which crop has a problem, or tap Scan Leaf."
        ctx["last_intent"], ctx["last_reply"] = intent, reply
        return {"ok": True, "intent": intent, "reply": reply, "context": ctx, "action": None}

    if intent == "switch_language_te":
        ctx["language"] = "te"
        reply = "తెలుగులోకి మార్చబడింది. మీ పంట సమస్యను చెప్పండి లేదా ఆకు ఫోటో తీయండి."
        ctx["last_intent"], ctx["last_reply"] = intent, reply
        return {"ok": True, "intent": intent, "reply": reply, "context": ctx, "action": None}

    if intent == "stop":
        reply = "సరే, ఆపాను." if lang == "te" else "Okay, stopped."
        ctx["last_intent"], ctx["last_reply"] = intent, reply
        return {"ok": True, "intent": intent, "reply": reply, "context": ctx, "action": "stop_tts"}

    if intent == "replay":
        reply = ctx.get("last_reply") or ("మీ పంట సమస్యను చెప్పండి." if lang == "te" else "Please describe your crop problem.")
        ctx["last_intent"] = intent
        return {"ok": True, "intent": intent, "reply": reply, "context": ctx, "action": "replay_tts"}

    if intent == "show_schemes":
        reply = "ప్రభుత్వ పథకాలు మరియు నీటిపారుదల సలహాల పేజీ తెరుస్తున్నాను." if lang == "te" else "Opening Government Schemes & Farm Tools."
        ctx["last_intent"], ctx["last_reply"] = intent, reply
        return {"ok": True, "intent": intent, "reply": reply, "context": ctx, "action": "navigate_tools"}

    if intent == "start_scan":
        ctx["awaiting_followup"] = False
        reply = "పగటి వెలుతురులో ఒక ఆకు ఫ్రేమ్ నిండా కనిపించేలా ఫోటో తీయండి." if lang == "te" else "Please take a clear daylight photo of one leaf."
        ctx["last_intent"], ctx["last_reply"] = intent, reply
        return {"ok": True, "intent": intent, "reply": reply, "context": ctx, "action": "navigate_scan"}

    if intent == "expert_help":
        reply = (
            "నిర్ధారిత సలహా కోసం మీ మండల వ్యవసాయ అధికారి లేదా కిసాన్ కాల్ సెంటర్ (1800-180-1551) ను సంప్రదించండి."
            if lang == "te"
            else "Contact your Mandal Agriculture Officer, KVK, or Kissan Call Centre at 1800-180-1551."
        )
        ctx["last_intent"], ctx["last_reply"] = intent, reply
        return {"ok": True, "intent": intent, "reply": reply, "context": ctx, "action": "show_expert"}

    last_pred = ctx.get("last_prediction")
    if intent in {"explain_result", "explain_symptoms", "prevention_advice"}:
        if not last_pred or not last_pred.get("predicted_class"):
            reply = "ఇంకా ఫోటో ఫలితం లేదు. దయచేసి ముందుగా ఆకు ఫోటో తీయండి." if lang == "te" else "No scan result yet. Please scan a leaf photo first."
            ctx["last_intent"], ctx["last_reply"] = intent, reply
            return {"ok": True, "intent": intent, "reply": reply, "context": ctx, "action": "pulse_scan"}

        adv = get_disease_advisory(last_pred.get("predicted_class"))
        if intent == "explain_symptoms":
            reply = adv["symptoms"].get(lang, adv["symptoms"]["en"])
        elif intent == "prevention_advice":
            reply = adv["prevention"].get(lang, adv["prevention"]["en"])
        else:
            reply = f"{adv['display_name'].get(lang, adv['display_name']['en'])}. {adv['next_steps'].get(lang, adv['next_steps']['en'])}"
        ctx["last_intent"], ctx["last_reply"] = intent, reply
        return {"ok": True, "intent": intent, "reply": reply, "context": ctx, "action": None}

    if intent == "describe_problem":
        entities = _extract_entities(utterance)
        # If regex missed details on a complex sentence, try fast Gemini extraction
        if not entities or len(utterance.split()) >= 4:
            gem_entities = _try_gemini_extract(utterance, ctx)
            if gem_entities:
                for k, v in gem_entities.items():
                    entities.setdefault(k, v)

        for k, v in entities.items():
            if v:
                ctx[k] = v
        ctx["turn_count"] = int(ctx.get("turn_count", 0)) + 1
        static_reply, ready_for_photo = _build_next_brief_question(ctx, lang)
        next_missing = (
            "crop" if not ctx.get("crop_hint")
            else "symptom" if not ctx.get("symptom_text")
            else "duration" if not ctx.get("duration_text")
            else "affected leaf part" if not ctx.get("affected_part")
            else "spread rate or recent weather/watering"
        )
        dynamic_reply = _generate_contextual_reply(utterance, ctx, next_missing, ready_for_photo, lang)
        reply = dynamic_reply or static_reply
        ctx["awaiting_followup"] = not ready_for_photo
        ctx["last_intent"], ctx["last_reply"] = intent, reply
        return {
            "ok": True,
            "intent": intent,
            "reply": reply,
            "context": ctx,
            "action": "pulse_scan" if ready_for_photo else "ask_followup",
            "ready_for_photo": ready_for_photo,
        }

    ctx["awaiting_followup"] = True
    reply = (
        "మీ పంట పేరు మరియు ఆకుపై ఉన్న సమస్యను క్లుప్తంగా చెప్పండి (ఉదా: టమాటా ఆకులపై పసుపు మచ్చలు)."
        if lang == "te"
        else "Please briefly tell me your crop name and what you see on the leaves (e.g., tomato yellow spots)."
    )
    ctx["last_intent"], ctx["last_reply"] = "fallback", reply
    return {"ok": True, "intent": "fallback", "reply": reply, "context": ctx, "action": "ask_followup"}
