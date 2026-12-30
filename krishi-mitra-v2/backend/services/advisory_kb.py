import json
import os
from typing import Any, Dict

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
KB_PATH = os.path.join(DATA_DIR, "disease_information.json")
SCHEMES_PATH = os.path.join(DATA_DIR, "schemes_and_mandi.json")


def load_kb() -> Dict[str, Any]:
    with open(KB_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def load_schemes_and_mandi() -> Dict[str, Any]:
    with open(SCHEMES_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def get_disease_advisory(class_name: str | None) -> Dict[str, Any]:
    kb = load_kb()
    classes = kb.get("classes", {})
    if class_name and class_name in classes:
        return {"found": True, "class_key": class_name, **classes[class_name]}

    uncertain = classes.get("uncertain", {})
    return {
        "found": False,
        "class_key": "guidance_unavailable",
        "display_name": uncertain.get("display_name", {
            "en": "Guidance Unavailable — Consult Expert",
            "te": "సమాచారం అందుబాటులో లేదు — నిపుణులను సంప్రదించండి",
        }),
        "symptoms": uncertain.get("symptoms", {
            "en": "Reviewed guidance is not available for this case.",
            "te": "ఈ సమస్యకు నిర్ధారిత సమాచారం అందుబాటులో లేదు.",
        }),
        "prevention": uncertain.get("prevention", {
            "en": "Avoid guessing treatments or applying unverified sprays.",
            "te": "నిర్ధారణ లేకుండా ఎటువంటి మందులు పిచికారీ చేయకండి.",
        }),
        "next_steps": uncertain.get("next_steps", {
            "en": "Contact your local Agriculture Officer or Kissan Call Centre (1800-180-1551).",
            "te": "స్థానిక వ్యవసాయ అధికారి లేదా కిసాన్ కాల్ సెంటర్ (1800-180-1551) ను సంప్రదించండి.",
        }),
        "source": "Krishi Mitra Safety Fallback",
    }
