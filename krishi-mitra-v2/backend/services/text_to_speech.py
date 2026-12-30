import base64
import io
import json
import os
import urllib.request
import wave
from typing import Any, Dict, List


def _merge_wav_base64(audios: List[str]) -> str:
    if len(audios) == 1:
        return audios[0]
    frames = bytearray()
    params = None
    for b64 in audios:
        raw = base64.b64decode(b64)
        with wave.open(io.BytesIO(raw), "rb") as w:
            if params is None:
                params = w.getparams()
            frames.extend(w.readframes(w.getnframes()))
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(params.nchannels)
        w.setsampwidth(params.sampwidth)
        w.setframerate(params.framerate)
        w.writeframes(bytes(frames))
    return base64.b64encode(out.getvalue()).decode("ascii")


def synthesize_speech(text: str, language: str = "te-IN") -> Dict[str, Any]:
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    base_url = os.getenv("SARVAM_BASE_URL", "https://api.sarvam.ai").rstrip("/")

    if not text.strip():
        return {"ok": False, "error": "Empty text cannot be synthesized."}

    if not api_key:
        return {"ok": True, "provider": "browser_fallback", "language": language, "text": text, "audio_base64": None}

    try:
        speaker = "shubh" if language.startswith("te") else "ritu"
        payload = json.dumps({"text": text[:1500], "target_language_code": language, "speaker": speaker, "model": "bulbul:v3"}).encode("utf-8")
        req = urllib.request.Request(
            f"{base_url}/text-to-speech",
            data=payload,
            headers={"api-subscription-key": api_key, "Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            audios = data.get("audios") or []
            return {"ok": True, "provider": "sarvam", "language": language, "text": text, "audio_base64": _merge_wav_base64(audios) if audios else None}
    except Exception as exc:
        return {"ok": True, "provider": "browser_fallback", "language": language, "text": text, "audio_base64": None, "note": str(exc)}
