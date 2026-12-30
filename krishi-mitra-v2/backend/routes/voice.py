import json
from flask import Blueprint, jsonify, request
from services.intent_engine import process_voice_turn
from services.speech_to_text import transcribe_audio
from services.text_to_speech import synthesize_speech

voice_bp = Blueprint("voice", __name__)


@voice_bp.route("/api/voice/transcribe", methods=["POST"])
def voice_transcribe():
    language = request.form.get("language", "te-IN")
    fallback_text = request.form.get("fallback_text", "")
    audio_file = request.files.get("audio")
    result = transcribe_audio(audio_file.read() if audio_file else None, language=language, fallback_text=fallback_text)
    return jsonify(result), 200 if result.get("ok") else 400


@voice_bp.route("/api/voice/ask", methods=["POST"])
def voice_ask():
    data = request.get_json(silent=True) or {}
    utterance = (data.get("text") or data.get("utterance") or "").strip()
    if not utterance:
        return jsonify({"ok": False, "error": "Missing 'text'."}), 400
    return jsonify(process_voice_turn(utterance, data.get("context") or {})), 200


@voice_bp.route("/api/voice/speak", methods=["POST"])
def voice_speak():
    data = request.get_json(silent=True) or {}
    result = synthesize_speech((data.get("text") or "").strip(), language=data.get("language", "te-IN"))
    return jsonify(result), 200 if result.get("ok") else 400


@voice_bp.route("/api/voice/speech-to-speech", methods=["POST"])
def voice_speech_to_speech():
    """
    Single-hop Speech-to-Speech loop:
    record audio -> Sarvam Saarika STT -> brief-questioning intent engine -> Sarvam Bulbul v3 TTS.
    """
    language = request.form.get("language", "te-IN")
    lang_short = "te" if language.startswith("te") else "en"
    raw_ctx = request.form.get("context", "{}")
    try:
        context = json.loads(raw_ctx) if raw_ctx else {}
    except Exception:
        context = {}
    context.setdefault("language", lang_short)

    audio_file = request.files.get("audio")
    fallback_text = request.form.get("fallback_text", "").strip()
    audio_bytes = audio_file.read() if audio_file else None

    if audio_bytes:
        stt = transcribe_audio(audio_bytes, language=language, fallback_text=fallback_text)
        transcript = (stt.get("transcript") or "").strip()
        stt_provider = stt.get("provider")
    else:
        transcript = fallback_text
        stt_provider = "text_fallback"

    if not transcript:
        return jsonify({
            "ok": False,
            "stt_provider": stt_provider,
            "error": "Could not transcribe speech. Please speak clearly or type your message.",
        }), 400

    turn = process_voice_turn(transcript, context)
    reply_lang_bcp47 = "te-IN" if turn["context"].get("language", lang_short) == "te" else "en-IN"
    tts = synthesize_speech(turn["reply"], language=reply_lang_bcp47)

    return jsonify({
        "ok": True,
        "transcript": transcript,
        "stt_provider": stt_provider,
        "reply": turn["reply"],
        "intent": turn["intent"],
        "action": turn.get("action"),
        "ready_for_photo": turn.get("ready_for_photo", False),
        "context": turn["context"],
        "tts_provider": tts.get("provider"),
        "audio_base64": tts.get("audio_base64"),
    }), 200
