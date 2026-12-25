# FitSaathi AI

**Your AI-powered fitness and healthy habit companion** — built for the **Sarvam Year-End Hackathon** (*Track: Hit the Gym*).

FitSaathi AI combines conversational fitness coaching, realistic workout planning, daily habit tracking, progress insights, balanced meal guidance, and multilingual voice interaction powered by **Sarvam AI**, **Saaras**, and **Bulbul**.

> **Responsible AI Note:** FitSaathi AI provides general wellness and fitness information only. It is not a doctor, physiotherapist, dietitian, or certified personal trainer. Users should choose activities suited to their ability and stop immediately if they experience pain, dizziness, or unusual discomfort.

---

## Problem & Solution

**Problem**
- Many people struggle to build realistic workout routines that fit their experience level, available time, and goals.
- Staying consistent with daily habits is difficult when progress isn't simple and visible.
- Many users prefer speaking in their own language rather than typing questions or reading long instructions.

**Proposed Solution**
FitSaathi AI brings workout planning, habit tracking, progress summaries, balanced meal ideas, and multilingual voice coaching into one responsive desktop and mobile web application.

---

## Features (MVP)

| Feature | What's Included |
| :--- | :--- |
| **AI Fitness Coach** | Conversational wellness & habit guidance across 10 Indian languages, quick starter prompts (including Hinglish), and built-in safety guardrails. |
| **Voice Assistant** | Push-to-record speech-to-text via **Sarvam Saaras** with an editable transcript confirmation step before sending, plus text-to-speech playback via **Sarvam Bulbul** with 10 speaker voices and pace control. |
| **Workout Planner** | Generates single-session or 7-day starter schedules based on goal, experience level, duration, focus area, equipment, and movement preferences. Completing a plan auto-logs Workout minutes to Habits & Progress. |
| **Daily Habit Tracker** | Tracks Workout, Walking, Hydration, Sleep Routine, and custom habits with a 7-day date strip, quantity steppers, undo, and persistent storage. |
| **Progress Dashboard** | 7 / 14 / 30-day completion rates, active & best streaks, workout minutes charts, and per-habit consistency breakdowns. |
| **Nutrition Assistant** | Filterable balanced Indian & global meal templates (Vegetarian, Eggetarian, Non-Vegetarian, Vegan) plus a general healthy-eating AI guide. |
| **Profile & Onboarding** | Goal, experience level, daily workout time, preferred language, Bulbul voice persona, and optional comfort preferences. |

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React 19 + Vite 6 |
| Styling | Tailwind CSS v4 |
| Backend | Python + Flask 3 |
| AI Language Model | **Sarvam AI** (`sarvam-105b-conversations` for coach chat, `sarvam-105b` for structured workout planning — configurable in `backend/.env`) |
| Voice Recognition (STT) | **Sarvam Saaras** (`saaras:v4`) |
| Voice Generation (TTS) | **Sarvam Bulbul** (`bulbul:v3`) |
| Database & Auth | **Supabase** (PostgreSQL + RLS + Auth) with automatic local SQLite fallback for zero-config local development |
| Deployment | Vercel (frontend) + Render (backend) |

---

## Architecture

```text
User (Desktop / Mobile Browser)
        │
        ▼
React + Vite + Tailwind Frontend  (never holds Sarvam API keys)
        │  REST / JSON / Multipart Audio
        ▼
Python + Flask Backend API  (validation, safety guardrails, rate limiting)
        ├──► Sarvam AI  (POST /v2/chat/completions)
        ├──► Sarvam Saaras  (POST /speech-to-text)
        ├──► Sarvam Bulbul  (POST /text-to-speech)
        └──► Supabase PostgreSQL / Auth  (or local SQLite fallback)
```

### How Each Sarvam Product Is Used
1. **Sarvam AI (`POST /v2/chat/completions`)**
   - `sarvam-105b-conversations` powers empathetic, concise multilingual coaching and balanced-meal guidance.
   - `sarvam-105b` generates structured JSON workout plans (warm-up, exercises with form cues & beginner modifications, cool-down, and optional 7-day schedules).
2. **Sarvam Saaras (`POST /speech-to-text`, `saaras:v4`)**
   - Transcribes browser-recorded voice input into text.
   - The UI shows the transcript in an editable bar so users confirm it before sending (reducing recognition errors).
3. **Sarvam Bulbul (`POST /text-to-speech`, `bulbul:v3`)**
   - Converts AI coach replies, workout briefings, and nutrition answers into natural spoken audio (WAV) across 10 Indian languages and speaker personas (`shubh`, `priya`, `aditya`, `ritu`, `neha`, `rahul`, `pooja`, `rohan`, `simran`, `kavya`).

> Model identifiers are configurable via `backend/.env` so you can verify and match the latest eligible hackathon model IDs before final submission.

---

## Backend API Endpoints

| Method & Route | Purpose |
| :--- | :--- |
| `GET /api/health` | Check backend availability and non-secret integration status. |
| `GET /api/profile` | Retrieve the user's fitness profile & voice preferences. |
| `PUT /api/profile` | Validate and update profile settings. |
| `POST /api/coach/chat` | Send a coaching or nutrition message to Sarvam AI (with safety guardrails). |
| `GET /api/workouts` | List saved workout plans. |
| `POST /api/workouts/generate` | Generate and save a single or weekly workout plan. |
| `POST /api/workouts/<id>/complete` | Mark a workout complete and auto-log workout minutes to today's habit. |
| `GET /api/habits?date=YYYY-MM-DD` | Retrieve active habits and completion logs for a date. |
| `POST /api/habits` | Log/update habit completion (`action: "log"`), create a habit (`action: "create"`), or update a habit (`action: "update"`). |
| `DELETE /api/habits/<id>` | Delete a habit. |
| `GET /api/progress/summary?range=7d\|14d\|30d` | Return completion metrics, streaks, workout minutes, and daily trends. |
| `POST /api/voice/transcribe` | Transcribe uploaded audio using Sarvam Saaras. |
| `POST /api/voice/speak` | Synthesize spoken WAV audio using Sarvam Bulbul. |

---

## Local Setup

### 1. Prerequisites
- **Python 3.10+**
- **Node.js 18+** & npm

### 2. Backend (Flask)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit backend/.env and add your SARVAM_API_KEY (and optional Supabase credentials)
python app.py
```

Verify the health check at: `http://127.0.0.1:5000/api/health`

### 3. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open: `http://localhost:5173`

> **Zero-config demo fallback:** Even before adding `SARVAM_API_KEY` or Supabase credentials, the app runs end-to-end with local SQLite persistence (`backend/data/fitsaathi.db`), starter workout templates, and safe fallback coach replies. Adding `SARVAM_API_KEY` immediately activates live Sarvam AI, Saaras STT, and Bulbul TTS.

---

## Supabase Setup (Optional Cloud Persistence & Auth)

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and execute [`supabase/schema.sql`](supabase/schema.sql).
   - Creates `profiles`, `habits`, `habit_logs`, `workout_plans`, and `coach_messages` with **Row Level Security (RLS)** enabled on every table.
   - Adds a signup trigger that automatically provisions a profile and 4 starter habits for each new user.
3. Add to `backend/.env`:
   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   ```
4. Add to `frontend/.env` (public anon key only — **never** the service role key):
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

---

## Running Tests

```powershell
cd backend
python -m unittest discover -s tests -v
```

Frontend production build check:

```powershell
cd frontend
npm run build
```

---

## Security Principles

- `SARVAM_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are kept strictly in `backend/.env` and **never** placed in `frontend/` code, `VITE_*` variables, or API responses.
- `.env` and local `*.db` files are ignored via `.gitignore`.
- All API routes validate payload types, ranges, allowed enums, dates, and uploaded audio formats/sizes.
- Per-IP sliding-window rate limits guard general API routes and AI/voice endpoints.
- Safety guardrails intercept emergency symptoms (e.g., chest pain, fainting) and clinical diagnosis requests before invoking the LLM.

---

## Deployment (Vercel + Render)

- **Backend on Render:** Connect the repo, point to `backend/` (uses [`backend/render.yaml`](backend/render.yaml) and [`backend/Procfile`](backend/Procfile)), and set `CORS_ORIGINS`, `SARVAM_API_KEY`, and optional Supabase variables in the Render dashboard.
- **Frontend on Vercel:** Set the project Root Directory to `frontend/` (uses [`frontend/vercel.json`](frontend/vercel.json)) and configure `VITE_API_BASE_URL` to your deployed Render URL (no trailing slash).

---

## Known Limitations & Next Steps

- In-memory rate limiting resets on server restart (for multi-instance production, move to Redis/Upstash).
- Local demo mode uses a single shared SQLite profile until Supabase Auth is configured.
- Future enhancements: custom reminder notifications, richer streak milestones, exportable weekly reports, calendar sync, and hands-free guided voice workout sessions.

---

## Contributors

- **Abishiek** ([@abishiek30](https://github.com/abishiek30))
- **Sameer** ([@Sameer336s](https://github.com/Sameer336s))
- **Arvind** ([@ArvindRamakrishnan78907](https://github.com/ArvindRamakrishnan78907))
