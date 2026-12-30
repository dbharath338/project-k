import uuid
from datetime import datetime, timezone
from flask import Blueprint, jsonify, request
from services.intent_engine import process_voice_turn

call_bp = Blueprint("call", __name__)
CALL_SESSIONS = {}


@call_bp.route("/api/call/inbound", methods=["POST"])
def call_inbound():
    data = request.get_json(silent=True) or {}
    lang = data.get("language", "te")
    call_id = f"call-{uuid.uuid4().hex[:8]}"
    greeting = (
        "నమస్కారం! కృషి మిత్ర కాల్ సహాయకుడికి స్వాగతం. మీ పంట మరియు ఆకు సమస్యను క్లుప్తంగా చెప్పండి."
        if lang == "te"
        else "Namaskaram! Welcome to Krishi Mitra Call Assistant. Please briefly describe your crop and leaf problem."
    )
    CALL_SESSIONS[call_id] = {
        "call_id": call_id,
        "prototype": True,
        "status": "active",
        "started_at": datetime.now(timezone.utc).isoformat(),
        "context": {"language": lang, "crop_hint": "", "symptom_text": "", "duration_text": "", "affected_part": "", "turn_count": 0, "last_reply": greeting},
        "transcript_log": [{"role": "agent", "text": greeting}],
    }
    return jsonify({"ok": True, "prototype": True, "call_id": call_id, "greeting": greeting, "session": CALL_SESSIONS[call_id]}), 200


@call_bp.route("/api/call/utterance", methods=["POST"])
def call_utterance():
    data = request.get_json(silent=True) or {}
    call_id = data.get("call_id", "")
    text = (data.get("text") or "").strip()
    session = CALL_SESSIONS.get(call_id)
    if not session:
        return jsonify({"ok": False, "error": "Call session not found."}), 404
    if not text:
        return jsonify({"ok": False, "error": "Empty utterance."}), 400

    session["transcript_log"].append({"role": "farmer", "text": text})
    turn = process_voice_turn(text, session["context"])
    session["context"] = turn["context"]
    session["transcript_log"].append({"role": "agent", "text": turn["reply"]})
    return jsonify({
        "ok": True,
        "prototype": True,
        "call_id": call_id,
        "reply": turn["reply"],
        "intent": turn["intent"],
        "action": turn.get("action"),
        "ready_for_photo": turn.get("ready_for_photo", False),
        "context": session["context"],
        "transcript_log": session["transcript_log"],
    }), 200


@call_bp.route("/api/call/photo-link", methods=["POST"])
def call_photo_link():
    data = request.get_json(silent=True) or {}
    session = CALL_SESSIONS.get(data.get("call_id", ""))
    if not session:
        return jsonify({"ok": False, "error": "Call session not found."}), 404
    lang = session["context"].get("language", "te")
    msg = "ఫోటో లింక్ పంపబడింది (ప్రోటోటైప్). ఇప్పుడు స్కాన్ పేజీలో ఆకు ఫోటో అప్‌లోడ్ చేయండి." if lang == "te" else "Photo link triggered (prototype). Upload your leaf photo in Scan."
    session["status"] = "awaiting_photo"
    session["transcript_log"].append({"role": "agent", "text": msg})
    return jsonify({"ok": True, "prototype": True, "message": msg}), 200


@call_bp.route("/api/call/result-ready", methods=["POST"])
def call_result_ready():
    data = request.get_json(silent=True) or {}
    session = CALL_SESSIONS.get(data.get("call_id", ""))
    if not session:
        return jsonify({"ok": False, "error": "Call session not found."}), 404
    pred = data.get("prediction") or {}
    session["context"]["last_prediction"] = pred
    session["status"] = "result_ready"
    lang = session["context"].get("language", "te")
    msg = (pred.get("message") or {}).get(lang) or ("ఫోటో పరిశీలన పూర్తయింది." if lang == "te" else "Leaf screening complete.")
    session["transcript_log"].append({"role": "agent", "text": msg})
    return jsonify({"ok": True, "prototype": True, "message": msg, "session": session}), 200
