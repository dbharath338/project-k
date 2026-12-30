# Krishi Mitra v2 — Full-Stack Crop Decision-Support Web App

Voice-first, bilingual (**Telugu + English**) agricultural assistant combining:
- **Two-Way Speech-to-Speech (`POST /api/voice/speech-to-speech`):** Sarvam AI `saarika:v2.5` STT + brief repeated questioning + Sarvam AI `bulbul:v3` TTS (`shubh`/`ritu`).
- **3-Gate Leaf Disease Screening (`POST /api/predict`):** Gate 1 Photo Quality (Pillow), AI Vision screening (Gemini Vision + NVIDIA NIM backup, plus standby `plant_disease_model.h5`), Gate 2 Crop Match, Gate 3 Confidence ≥ `0.60`, and reviewed TE+EN guidance.
- **Web-Call Prototype (`/call`)** & **Farm Tools (`/tools`):** Smart Irrigation Advisor, Government Schemes, and Mandi/MSP reference.

## Run
- **Backend (port 5001):** `cd krishi-mitra-v2\backend` → `python app.py`
- **Frontend (port 5174):** `cd krishi-mitra-v2\frontend` → `npm install` → `npm run dev`
