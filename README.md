# Krishi Mitra AI

Voice-first, bilingual (**Telugu + English**) crop disease decision-support web application built for farmers and agricultural extension workers.

> **Safety Notice:** Decision support only — not a final diagnosis. Zero pesticide names or chemical dosages are invented anywhere in this project.

## Core Capabilities
- **Voice Assistant (`/`):** Telugu & English two-way speech-to-speech (`POST /api/voice/speech-to-speech`) powered by Sarvam AI (`saarika:v2.5` STT + `bulbul:v3` TTS) with brief repeated questioning to build a complete Problem Card before prompting a leaf scan.
- **Leaf Scan (`/scan`):** Camera/upload (`JPG`/`PNG`, max 10 MB) with 3-Gate Safety Screening (Gate 1 Photo Quality, Gate 2 Crop Match, Gate 3 Confidence Threshold ≥ `0.60`), Gemini Vision + NVIDIA NIM screening, severity scoring, reviewed TE+EN guidance, and inline Care Chat.
- **Call Krishi Mitra (`/call`):** Web-Call Prototype simulating a `₹0` missed-call callback, language keypress, brief repeated questioning, and photo-link handoff.
- **Farm Tools (`/tools`):** Smart Irrigation Advisor, Government Schemes (PM-KISAN, PMFBY, Soil Health Card), and Mandi/MSP reference.
- **History (`/history`) & Help (`/about`):** Local-device scan history, Roadmap cards (`F9`–`F11`), privacy policy, and Kissan Call Centre (`1800-180-1551`) escalation.

## Quick Start (`krishi-mitra-v2/`)
1. **Backend (port 5001):**
   ```powershell
   cd c:\Users\dbhar\Downloads\project-k\krishi-mitra-v2\backend
   copy .env.example .env
   python app.py
   ```
2. **Frontend (port 5174):**
   ```powershell
   cd c:\Users\dbhar\Downloads\project-k\krishi-mitra-v2\frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5174/`.
