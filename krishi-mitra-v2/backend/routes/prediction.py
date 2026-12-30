import os
from flask import Blueprint, jsonify, request, send_from_directory
from services.disease_model import analyze_leaf_image

prediction_bp = Blueprint("prediction", __name__)
DEMO_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "demo_images")


@prediction_bp.route("/api/predict", methods=["POST"])
def predict():
    if "image" not in request.files and "file" not in request.files:
        return jsonify({"ok": False, "error": "No image file provided."}), 400
    file = request.files.get("image") or request.files.get("file")
    if not file or file.filename == "":
        return jsonify({"ok": False, "error": "Empty filename."}), 400

    crop_hint = request.form.get("crop_hint", "")
    result = analyze_leaf_image(file.read(), crop_hint=crop_hint)
    return jsonify(result), 200 if result.get("ok") else 400


@prediction_bp.route("/api/demo-images", methods=["GET"])
def list_demo_images():
    if not os.path.isdir(DEMO_DIR):
        return jsonify({"ok": True, "images": []}), 200
    files = sorted(f for f in os.listdir(DEMO_DIR) if f.lower().endswith((".jpg", ".jpeg", ".png")))
    return jsonify({"ok": True, "images": files}), 200


@prediction_bp.route("/api/demo-images/<path:filename>", methods=["GET"])
def get_demo_image(filename: str):
    return send_from_directory(DEMO_DIR, filename)
