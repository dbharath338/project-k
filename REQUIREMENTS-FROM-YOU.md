# Requirements From You (Items A–C)

To move from **Demo / Honest Uncertain Mode** to full field-ready production & Phase-1/Phase-2 submission, please provide/fill:

## A. Team & Submission Details (for Phase-1 PDF)
- **Team ID & Team Name:** `[ENTER TEAM ID / NAME]`
- **Village / District (for Persona/Pilot):** `[ENTER VILLAGE, DISTRICT]`
- **Lead Name & WhatsApp Number:** `[ENTER LEAD NAME / WHATSAPP]`

## B. Voice Provider Credentials (Backend-Only `.env`)
- **Sarvam AI API Key (`SARVAM_API_KEY`):** Add to `backend/.env` (never in `frontend/`).
  - Until provided, the app automatically uses browser Web Speech API (`te-IN` / `en-IN`) + editable text fallback.

## C. Model & Field Dataset
- **Trained MobileNetV2 Model:** Place at `backend/models/tomato_mobilenetv2.keras` (or run `backend/train_model.py` using Python 3.11/3.12 with TensorFlow + PlantVillage/field-tuned tomato images).
  - Until provided, `/api/predict` runs real Gate 1 photo quality checks and honestly returns `status: "uncertain"` ("no trained .keras model yet") — never a fabricated label.
- **Reviewed KB Verification:** Have a local KVK / Agriculture Officer verify `backend/data/disease_information.json` before field pilot.
