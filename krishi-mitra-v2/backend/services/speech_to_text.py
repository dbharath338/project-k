import json
import os
import urllib.request
from typing import Any, Dict


def transcribe_audio(audio_bytes: bytes | None, language: str = "te-IN", fallback_text: str = "") -> Dict[str, Any]:
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    base_url = os.getenv("SARVAM_BASE_URL", "https://api.sarvam.ai").rstrip("/")

    if not api_key:
        return {
            "ok": True,
            "provider": "browser_fallback",
            "language": language,
            "transcript": fallback_text,
            "note": "SARVAM_API_KEY not set; using browser Web Speech API / text input.",
        }
    if not audio_bytes:
        return {"ok": False, "provider": "sarvam", "error": "No audio bytes received."}

    try:
        boundary = "----KrishiMitraBoundary7MA4YWxkTrZu0gW"
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="model"\r\n\r\nsaarika:v2.5\r\n'
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="language_code"\r\n\r\n{language}\r\n'
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="clip.webm"\r\n'
            f"Content-Type: audio/webm\r\n\r\n"
        ).encode("utf-8") + audio_bytes + f"\r\n--{boundary}--\r\n".encode("utf-8")

        req = urllib.request.Request(
            f"{base_url}/speech-to-text",
            data=body,
            headers={"api-subscription-key": api_key, "Content-Type": f"multipart/form-data; boundary={boundary}"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return {"ok": True, "provider": "sarvam", "language": data.get("language_code", language), "transcript": data.get("transcript", "")}
    except Exception as exc:
        return {"ok": True, "provider": "browser_fallback", "language": language, "transcript": fallback_text, "note": str(exc)}
