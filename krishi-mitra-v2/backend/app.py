import os
from datetime import datetime, timezone
from flask import Flask, jsonify, request

from routes.advisory import advisory_bp
from routes.call import call_bp
from routes.prediction import prediction_bp
from routes.voice import voice_bp


def _load_dotenv(path: str) -> None:
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())


_load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024
LOCAL_DEMO_HISTORY = []


@app.after_request
def add_cors_headers(response):
    origin = request.headers.get("Origin", "*")
    response.headers["Access-Control-Allow-Origin"] = origin or "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response


app.register_blueprint(prediction_bp)
app.register_blueprint(voice_bp)
app.register_blueprint(call_bp)
app.register_blueprint(advisory_bp)


@app.route("/api/health", methods=["GET"])
def health():
    model_rel = os.getenv("MODEL_PATH", "models/plant_disease_model.h5")
    model_exists = os.path.exists(os.path.join(os.path.dirname(__file__), model_rel))
    return jsonify({
        "ok": True,
        "service": "krishi-mitra-v2-unified",
        "model_file_present": model_exists,
        "sarvam_configured": bool(os.getenv("SARVAM_API_KEY", "").strip()),
        "gemini_vision_configured": bool(os.getenv("GOOGLE_API_KEY", "").strip()),
        "nvidia_nim_configured": bool(os.getenv("NVIDIA_API_KEY", "").strip()),
        "confidence_threshold": float(os.getenv("CONFIDENCE_THRESHOLD", "0.60")),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }), 200


@app.route("/api/history", methods=["GET", "POST"])
def history():
    if request.method == "POST":
        item = request.get_json(silent=True) or {}
        item.setdefault("saved_at", datetime.now(timezone.utc).isoformat())
        LOCAL_DEMO_HISTORY.insert(0, item)
        del LOCAL_DEMO_HISTORY[30:]
        return jsonify({"ok": True, "demo_local_only": True}), 201
    return jsonify({"ok": True, "demo_local_only": True, "items": LOCAL_DEMO_HISTORY}), 200


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5001"))
    app.run(host="0.0.0.0", port=port, debug=True)
