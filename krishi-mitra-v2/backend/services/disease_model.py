import base64
import io
import json
import os
import urllib.request
from typing import Any, Dict, Optional, Tuple
from PIL import Image, ImageFilter, ImageStat

from services.advisory_kb import get_disease_advisory

MAX_IMAGE_BYTES = 10 * 1024 * 1024
ALLOWED_FORMATS = {"JPEG", "PNG"}
MIN_DIMENSION = 160
MIN_BRIGHTNESS = 42.0
MAX_BRIGHTNESS = 228.0
MIN_SHARPNESS = 10.0

# 15-class MobileNetV2 label order for plant_disease_model.h5
CLASS_KEYS_15 = [
    "Pepper,_bell___Bacterial_spot",
    "Pepper,_bell___healthy",
    "Potato___Early_blight",
    "Potato___Late_blight",
    "Potato___healthy",
    "Tomato___Bacterial_spot",
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Septoria_leaf_spot",
    "Tomato___Spider_mites Two-spotted_spider_mite",
    "Tomato___Target_Spot",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___Tomato_mosaic_virus",
    "Tomato___healthy",
]

_CACHED_MODEL = None


def _validate_image_bytes(raw_bytes: bytes) -> Tuple[Optional[Image.Image], Optional[str]]:
    if not raw_bytes:
        return None, "Empty file uploaded."
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        return None, f"Image exceeds 10 MB limit ({len(raw_bytes) / (1024 * 1024):.1f} MB)."
    try:
        img = Image.open(io.BytesIO(raw_bytes))
        img.verify()
        img = Image.open(io.BytesIO(raw_bytes))
        if img.format not in ALLOWED_FORMATS:
            return None, f"Unsupported format '{img.format}'. Upload JPG or PNG."
        return img.convert("RGB"), None
    except Exception:
        return None, "Invalid or corrupted image file. Please upload a valid JPG or PNG."


def _check_gate1_quality(img: Image.Image) -> Dict[str, Any]:
    width, height = img.size
    gray = img.convert("L")
    brightness = float(ImageStat.Stat(gray).mean[0])
    sharpness = float(ImageStat.Stat(gray.filter(ImageFilter.FIND_EDGES)).stddev[0])

    small = img.resize((112, 112))
    pixels = list(small.getdata())
    total = len(pixels)
    green_px = sum(1 for r, g, b in pixels if g > r + 15 and g > b + 15)
    yellow_px = sum(1 for r, g, b in pixels if r > 140 and g > 120 and b < 100)
    brown_px = sum(1 for r, g, b in pixels if r > 80 and g < r * 0.85 and b < 80)

    issues = []
    if width < MIN_DIMENSION or height < MIN_DIMENSION:
        issues.append("resolution_too_low")
    if brightness < MIN_BRIGHTNESS:
        issues.append("too_dark")
    elif brightness > MAX_BRIGHTNESS:
        issues.append("overexposed")
    if sharpness < MIN_SHARPNESS:
        issues.append("too_blurry")

    passed = len(issues) == 0
    return {
        "passed": passed,
        "issues": issues,
        "metrics": {
            "width": width,
            "height": height,
            "brightness": round(brightness, 1),
            "sharpness": round(sharpness, 1),
            "color_profile": {
                "green_pct": round(green_px * 100 / total, 1),
                "yellow_pct": round(yellow_px * 100 / total, 1),
                "brown_pct": round(brown_px * 100 / total, 1),
            },
        },
        "message": {
            "en": "Photo quality is clear." if passed else "Photo is too dark, blurry, or small. Retake in daylight with one leaf filling the frame.",
            "te": "ఫోటో నాణ్యత స్పష్టంగా ఉంది." if passed else "ఫోటో చీకటిగా లేదా మసకగా ఉంది. పగటి వెలుతురులో ఒక ఆకు ఫ్రేమ్ నిండా కనిపించేలా మళ్ళీ తీయండి.",
        },
    }


def _try_run_mobilenet(img_224: Image.Image) -> Optional[Tuple[str, float, str]]:
    """Run local MobileNetV2 .h5/.keras weights if TensorFlow is installed."""
    global _CACHED_MODEL
    model_rel = os.getenv("MODEL_PATH", "models/plant_disease_model.h5")
    abs_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), model_rel)
    if not os.path.exists(abs_path):
        return None

    try:
        import numpy as np  # type: ignore
        import tensorflow as tf  # type: ignore

        if _CACHED_MODEL is None:
            if abs_path.endswith(".h5"):
                from tensorflow.keras.applications import MobileNetV2  # type: ignore
                from tensorflow.keras.layers import BatchNormalization, Dense, Dropout, GlobalAveragePooling2D  # type: ignore
                from tensorflow.keras.models import Model  # type: ignore

                base = MobileNetV2(weights="imagenet", include_top=False, input_shape=(224, 224, 3))
                x = GlobalAveragePooling2D()(base.output)
                x = Dense(1024, activation="relu")(x)
                x = Dense(512, activation="relu")(x)
                x = BatchNormalization()(x)
                x = Dropout(0.2)(x)
                preds = Dense(15, activation="softmax")(x)
                model = Model(inputs=base.input, outputs=preds)
                model.load_weights(abs_path)
                _CACHED_MODEL = model
            else:
                _CACHED_MODEL = tf.keras.models.load_model(abs_path)

        arr = np.asarray(img_224, dtype="float32") / 255.0
        arr = np.expand_dims(arr, axis=0)
        probs = _CACHED_MODEL.predict(arr, verbose=0)[0]
        idx = int(np.argmax(probs))
        conf = float(probs[idx])
        label = CLASS_KEYS_15[idx] if idx < len(CLASS_KEYS_15) else "uncertain"
        return label, conf, os.path.basename(abs_path)
    except Exception:
        return None


def _normalize_class_key(raw_key: str) -> Optional[str]:
    if raw_key in CLASS_KEYS_15:
        return raw_key
    norm = raw_key.lower().replace("___", "_").replace(",", "").replace(" ", "_")
    for k in CLASS_KEYS_15:
        k_norm = k.lower().replace("___", "_").replace(",", "").replace(" ", "_")
        if norm == k_norm:
            return k
    return None


def _try_run_gemini_vision(raw_bytes: bytes, mime_type: str = "image/jpeg") -> Optional[Dict[str, Any]]:
    """Gemini Vision screening supporting both the 15 PlantVillage classes and any other plant leaf."""
    api_key = os.getenv("GOOGLE_API_KEY", "").strip()
    if not api_key:
        return None

    b64 = base64.b64encode(raw_bytes).decode("ascii")
    prompt = (
        "You are an expert agricultural plant pathologist. Analyze this image.\n"
        "If it is NOT a plant/leaf, set is_plant=false.\n"
        "If it IS a plant/leaf, identify the crop and disease. If it matches one of these exact keys, use it in class_key: "
        + ", ".join(CLASS_KEYS_15)
        + ". Otherwise set class_key='other_plant_disease' and fill crop, disease_en, disease_te, symptoms_en, symptoms_te, prevention_en, prevention_te.\n"
        "SAFETY RULE: NEVER mention any chemical pesticide, fungicide, or dosage.\n"
        'Return JSON only: {"is_plant": true, "class_key": "...", "crop": "...", "disease_en": "...", "disease_te": "...", "symptoms_en": "...", "symptoms_te": "...", "prevention_en": "...", "prevention_te": "...", "confidence": 0.85}'
    )
    payload = json.dumps({
        "contents": [{
            "parts": [
                {"text": prompt},
                {"inline_data": {"mime_type": mime_type, "data": b64}},
            ]
        }],
        "generationConfig": {
            "responseMimeType": "application/json",
            "maxOutputTokens": 450,
            "thinkingConfig": {"thinkingBudget": 0},
        },
    }).encode("utf-8")

    for model_name in ("gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.8-flash"):
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
            req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=25) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                cleaned = text.strip()
                if "```" in cleaned:
                    cleaned = cleaned.split("```")[1]
                    if cleaned.startswith("json"):
                        cleaned = cleaned[4:]
                parsed = json.loads(cleaned.strip())
                if parsed.get("is_plant") is False:
                    return {"not_plant": True, "model_version": f"{model_name}-vision"}
                matched = _normalize_class_key(str(parsed.get("class_key", "")))
                conf = float(parsed.get("confidence", 0.0))
                return {
                    "not_plant": False,
                    "class_key": matched or "other_plant_disease",
                    "confidence": conf,
                    "model_version": f"{model_name}-vision",
                    "custom": parsed,
                }
        except Exception:
            continue
    return None


def _try_run_nvidia_vision(raw_bytes: bytes, mime_type: str = "image/jpeg") -> Optional[Tuple[str, float, str]]:
    """NVIDIA NIM Vision backup when NVIDIA_API_KEY is set."""
    api_key = os.getenv("NVIDIA_API_KEY", "").strip()
    if not api_key:
        return None

    b64 = base64.b64encode(raw_bytes).decode("ascii")
    prompt = (
        "You are an expert agricultural plant pathologist. Classify this leaf image into exactly one of: "
        + ", ".join(CLASS_KEYS_15)
        + ', or uncertain. Return JSON only: {"class_key": "...", "confidence": 0.85}'
    )
    for model_name in ("nvidia/nemotron-3.5-super-vl-120b-a12b", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"):
        try:
            payload = json.dumps({
                "model": model_name,
                "messages": [{
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{b64}"}},
                    ],
                }],
                "max_tokens": 150,
                "temperature": 0.1,
            }).encode("utf-8")
            req = urllib.request.Request(
                "https://integrate.api.nvidia.com/v1/chat/completions",
                data=payload,
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                text = data["choices"][0]["message"]["content"]
                cleaned = text.strip()
                if "```" in cleaned:
                    cleaned = cleaned.split("```")[1]
                    if cleaned.startswith("json"):
                        cleaned = cleaned[4:]
                parsed = json.loads(cleaned.strip())
                matched = _normalize_class_key(str(parsed.get("class_key", "uncertain")))
                conf = float(parsed.get("confidence", 0.0))
                if matched:
                    return matched, conf, f"{model_name}"
        except Exception:
            continue
    return None


def analyze_leaf_image(raw_bytes: bytes, crop_hint: str = "") -> Dict[str, Any]:
    threshold = float(os.getenv("CONFIDENCE_THRESHOLD", "0.60"))
    img, err = _validate_image_bytes(raw_bytes)
    if err or img is None:
        return {"ok": False, "error": err or "Invalid image.", "status": "error"}

    gate1 = _check_gate1_quality(img)
    if not gate1["passed"]:
        return {
            "ok": True,
            "crop": crop_hint or "unknown",
            "predicted_class": None,
            "confidence": None,
            "status": "retake",
            "model_version": "gate1-quality-check",
            "gates": {
                "gate1_quality": gate1,
                "gate2_crop_match": {"passed": False, "reason": "Skipped until clear photo is provided."},
                "gate3_confidence": {"passed": False, "threshold": threshold, "reason": "Skipped."},
            },
            "advisory": get_disease_advisory("uncertain"),
            "message": gate1["message"],
        }

    img_224 = img.resize((224, 224))
    mime_type = "image/png" if img.format == "PNG" else "image/jpeg"

    vision_res = _try_run_gemini_vision(raw_bytes, mime_type=mime_type)
    if vision_res is None:
        mob_res = _try_run_mobilenet(img_224)
        if mob_res is not None:
            vision_res = {"not_plant": False, "class_key": mob_res[0], "confidence": mob_res[1], "model_version": mob_res[2], "custom": {}}
        else:
            nv_res = _try_run_nvidia_vision(raw_bytes, mime_type=mime_type)
            if nv_res is not None:
                vision_res = {"not_plant": False, "class_key": nv_res[0], "confidence": nv_res[1], "model_version": nv_res[2], "custom": {}}

    if vision_res is None:
        has_gemini = bool(os.getenv("GOOGLE_API_KEY", "").strip())
        has_nvidia = bool(os.getenv("NVIDIA_API_KEY", "").strip())
        reason = (
            "All configured vision providers timed out or were temporarily unavailable. Please retry in a moment."
            if (has_gemini or has_nvidia)
            else "No TensorFlow runtime (Python 3.11/3.12) and no GOOGLE_API_KEY / NVIDIA_API_KEY configured."
        )
        return {
            "ok": True,
            "crop": crop_hint or "tomato",
            "predicted_class": None,
            "confidence": None,
            "status": "uncertain",
            "model_version": "vision-unavailable",
            "gates": {
                "gate1_quality": gate1,
                "gate2_crop_match": {"passed": True, "crop_hint": crop_hint or "not specified", "reason": reason},
                "gate3_confidence": {"passed": False, "threshold": threshold, "reason": reason},
            },
            "advisory": get_disease_advisory("uncertain"),
            "message": {
                "en": f"Photo quality passed Gate 1! {reason}",
                "te": "ఫోటో నాణ్యత బాగుంది! కానీ ప్రస్తుతం AI సేవ అందుబాటులో లేదు, దయచేసి కొద్దిసేపట్లో మళ్ళీ ప్రయత్నించండి.",
            },
        }

    if vision_res.get("not_plant"):
        return {
            "ok": True,
            "crop": "not_a_plant",
            "predicted_class": None,
            "confidence": 0.0,
            "status": "retake",
            "model_version": vision_res.get("model_version", "vision"),
            "gates": {
                "gate1_quality": gate1,
                "gate2_crop_match": {"passed": False, "reason": "Image does not appear to be a plant leaf."},
                "gate3_confidence": {"passed": False, "threshold": threshold, "reason": "Not a plant leaf."},
            },
            "advisory": get_disease_advisory("uncertain"),
            "message": {
                "en": "This does not look like a plant leaf. Please take a clear daylight photo of one crop leaf.",
                "te": "ఇది మొక్క ఆకులా కనిపించడం లేదు. దయచేసి ఒక పంట ఆకు స్పష్టమైన ఫోటో తీయండి.",
            },
        }

    predicted_class = vision_res["class_key"]
    confidence = float(vision_res["confidence"])
    model_version = vision_res["model_version"]
    custom = vision_res.get("custom") or {}
    if predicted_class == "other_plant_disease":
        predicted_crop = str(custom.get("crop") or crop_hint or "plant").lower()
    else:
        predicted_crop = predicted_class.split("___")[0].split(",")[0].lower()

    normalized_hint = (crop_hint or "").strip().lower()
    crop_match_passed = True
    if normalized_hint and normalized_hint not in {"unknown", "not specified"} and predicted_class != "other_plant_disease":
        crop_match_passed = (normalized_hint == predicted_crop) or (predicted_crop in normalized_hint)

    gate2 = {
        "passed": crop_match_passed,
        "crop_hint": crop_hint or "not specified",
        "predicted_crop": predicted_crop,
        "reason": "Crop matches farmer description." if crop_match_passed else f"Farmer stated '{crop_hint}', model sees '{predicted_crop}'.",
    }

    gate3_passed = confidence >= threshold
    gate3 = {
        "passed": gate3_passed,
        "threshold": threshold,
        "confidence": round(confidence, 4),
        "reason": "Confidence meets threshold." if gate3_passed else f"Confidence {confidence:.2f} below {threshold:.2f}.",
    }

    if not crop_match_passed:
        status = "clarify"
        advisory = get_disease_advisory("uncertain")
        msg = {
            "en": f"You mentioned {crop_hint}, but the leaf looks like {predicted_crop}. Please confirm the crop or retake.",
            "te": f"మీరు {crop_hint} అన్నారు, కానీ ఫోటో {predicted_crop} లా ఉంది. దయచేసి నిర్ధారించండి.",
        }
    elif not gate3_passed:
        status = "uncertain"
        advisory = get_disease_advisory("uncertain")
        msg = {
            "en": "Confidence is too low to safely identify. Please retake in daylight or consult an Agriculture Officer.",
            "te": "నమ్మకం శాతం తక్కువగా ఉంది. పగటి వెలుతురులో మళ్ళీ ఫోటో తీయండి.",
        }
    else:
        status = "prediction"
        if predicted_class == "other_plant_disease":
            advisory = {
                "found": True,
                "class_key": "other_plant_disease",
                "display_name": {
                    "en": f"{predicted_crop.title()} — {custom.get('disease_en', 'Leaf Condition')}",
                    "te": custom.get("disease_te") or f"{predicted_crop.title()} ఆకు సమస్య",
                },
                "symptoms": {
                    "en": custom.get("symptoms_en") or "Visible leaf symptoms detected.",
                    "te": custom.get("symptoms_te") or "ఆకుపై లక్షణాలు గుర్తించబడ్డాయి.",
                },
                "prevention": {
                    "en": custom.get("prevention_en") or "Remove severely affected leaves and water at the root zone.",
                    "te": custom.get("prevention_te") or "దెబ్బతిన్న ఆకులను తొలగించి మొక్క మొదల్లో నీరు పెట్టండి.",
                },
                "next_steps": {
                    "en": "Confirm with your local Agriculture Officer or Kissan Call Centre (1800-180-1551) before any spray.",
                    "te": "ఏదైనా మందు పిచికారీ చేసే ముందు మీ స్థానిక వ్యవసాయ అధికారి లేదా కిసాన్ కాల్ సెంటర్ (1800-180-1551) ని సంప్రదించండి.",
                },
                "source": f"{model_version} (Decision Support Only)",
            }
        else:
            advisory = get_disease_advisory(predicted_class)
        msg = {
            "en": f"Screened as {advisory['display_name']['en']}. Decision support only — confirm with an officer.",
            "te": f"ప్రాథమిక పరిశీలన: {advisory['display_name']['te']}. ఇది సహాయక సమాచారం మాత్రమే.",
        }

    color_prof = (gate1.get("metrics") or {}).get("color_profile") or {}
    lesion_pct = float(color_prof.get("yellow_pct", 0)) + float(color_prof.get("brown_pct", 0))
    if status != "prediction":
        severity = "uncertain"
    elif "healthy" in predicted_class.lower():
        severity = "healthy"
    elif lesion_pct >= 18 or "late_blight" in predicted_class.lower():
        severity = "high"
    elif lesion_pct >= 6:
        severity = "moderate"
    else:
        severity = "low"

    return {
        "ok": True,
        "crop": predicted_crop,
        "predicted_class": predicted_class,
        "confidence": round(confidence, 4),
        "severity": severity,
        "status": status,
        "model_version": model_version,
        "gates": {"gate1_quality": gate1, "gate2_crop_match": gate2, "gate3_confidence": gate3},
        "advisory": advisory,
        "message": msg,
    }
