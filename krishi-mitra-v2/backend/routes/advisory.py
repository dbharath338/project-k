from flask import Blueprint, jsonify, request
from services.advisory_kb import load_schemes_and_mandi

advisory_bp = Blueprint("advisory", __name__)


@advisory_bp.route("/api/schemes", methods=["GET"])
def get_schemes_and_mandi():
    data = load_schemes_and_mandi()
    return jsonify({"ok": True, **data}), 200


@advisory_bp.route("/api/irrigation/advise", methods=["POST"])
def irrigation_advise():
    """
    Smart Irrigation Advisor.
    Uses temperature, soil_moisture (%), and humidity/rain_expected to return safe TE+EN guidance.
    """
    data = request.get_json(silent=True) or {}
    temp = float(data.get("temperature", 30))
    moisture = float(data.get("soil_moisture", 45))
    rain_expected = bool(data.get("rain_expected", False))

    if rain_expected:
        status = "skip"
        en = "Rain is expected — skip irrigation today and ensure field drainage channels are clear."
        te = "వర్షం వచ్చే అవకాశం ఉంది — ఈరోజు నీరు పెట్టకండి మరియు పొలంలో నీరు నిల్వ ఉండకుండా కాలువలు శుభ్రం చేయండి."
    elif moisture < 35 or temp > 35:
        status = "irrigate"
        en = "Soil moisture is low or heat stress is high. Irrigate at the root zone early morning (5–8 AM) or evening (6–8 PM)."
        te = "నేల తేమ తక్కువగా ఉంది లేదా ఎండ ఎక్కువగా ఉంది. తెల్లవారుజామున (5–8) లేదా సాయంత్రం (6–8) మొక్క మొదల్లో నీరు పెట్టండి."
    elif moisture > 70:
        status = "hold"
        en = "Soil moisture is already sufficient (>70%). Hold irrigation to prevent root rot and fungal blight."
        te = "నేలలో తగినంత తేమ (>70%) ఉంది. వేరు కుళ్ళు మరియు శిలీంద్ర తెగుళ్లు రాకుండా నీరు పెట్టడం ఆపండి."
    else:
        status = "monitor"
        en = "Soil moisture is moderate. Check top 5 cm of soil tomorrow morning before watering."
        te = "నేల తేమ మధ్యస్థంగా ఉంది. రేపు ఉదయం మట్టిని పరిశీలించి అవసరమైతే నీరు పెట్టండి."

    return jsonify({"ok": True, "status": status, "advice": {"en": en, "te": te}}), 200
