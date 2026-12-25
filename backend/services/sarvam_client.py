"""Sarvam AI service client (Chat Completions, Saaras STT, Bulbul TTS).

All calls happen server-side only using `SARVAM_API_KEY` from `backend/.env`.
When no API key is configured (or the upstream service is temporarily unavailable),
chat and workout endpoints fall back gracefully with clear `source="demo_fallback"`
metadata so the end-to-end UX stays testable and safe.
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any

import requests

from config import Config
from services.safety import (
    NUTRITION_DISCLAIMER,
    WORKOUT_SAFETY_NOTE,
    build_coach_system_prompt,
    build_planner_system_prompt,
)
from services.validation import normalize_workout_plan

logger = logging.getLogger(__name__)


class SarvamServiceError(RuntimeError):
    """Raised when a Sarvam API call fails and no fallback is appropriate."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.status_code = status_code


class SarvamClient:
    def __init__(self, config: Config) -> None:
        self.config = config

    def _headers(self, json_content: bool = True) -> dict[str, str]:
        headers = {"api-subscription-key": self.config.sarvam_api_key}
        if json_content:
            headers["Content-Type"] = "application/json"
        return headers

    def chat(
        self,
        message: str,
        profile: dict[str, Any],
        mode: str = "coach",
        language_code: str = "en-IN",
        history: list[dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        """Generate a safety-constrained coaching or nutrition reply."""
        if not self.config.sarvam_enabled:
            return {
                "reply": _demo_chat_reply(message, profile, mode=mode, language_code=language_code),
                "source": "demo_fallback",
                "model": "local-wellness-fallback",
                "language_code": language_code,
                "notice": (
                    "Demo fallback active: add SARVAM_API_KEY in backend/.env to enable live "
                    f"Sarvam AI ({self.config.sarvam_chat_model}) responses."
                ),
            }

        system_prompt = build_coach_system_prompt(profile, mode=mode, language_code=language_code)
        messages = [{"role": "system", "content": system_prompt}]
        for item in (history or [])[-6:]:
            messages.append({"role": item["role"], "content": item["content"]})
        messages.append({"role": "user", "content": message})

        payload = {
            "model": self.config.sarvam_chat_model,
            "messages": messages,
            "temperature": 0.6,
            "max_tokens": 900,
        }

        url = f"{self.config.sarvam_api_base}/v2/chat/completions"
        try:
            resp = requests.post(
                url,
                headers=self._headers(json_content=True),
                json=payload,
                timeout=self.config.sarvam_timeout_seconds,
            )
            resp.raise_for_status()
            data = resp.json()
            reply = (
                data.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
                .strip()
            )
            if not reply:
                raise ValueError("Empty content returned from Sarvam chat API.")
            return {
                "reply": reply,
                "source": "sarvam",
                "model": data.get("model", self.config.sarvam_chat_model),
                "language_code": language_code,
                "notice": None,
            }
        except (requests.RequestException, ValueError, KeyError, IndexError) as exc:
            logger.warning("Sarvam chat request failed; using safe fallback: %s", exc)
            return {
                "reply": _demo_chat_reply(message, profile, mode=mode, language_code=language_code),
                "source": "demo_fallback",
                "model": "local-wellness-fallback",
                "language_code": language_code,
                "notice": (
                    "Sarvam AI could not be reached right now, so a safe starter response is shown. "
                    "Please check your API key, quota, or network connection and try again."
                ),
            }

    def generate_workout(self, req: dict[str, Any], profile: dict[str, Any]) -> dict[str, Any]:
        """Generate a structured workout plan via Sarvam AI (with safe template fallback)."""
        if not self.config.sarvam_enabled:
            plan = _demo_workout_plan(req)
            return {
                "plan": normalize_workout_plan(plan, req, source="demo_fallback"),
                "notice": (
                    "Starter template shown: add SARVAM_API_KEY in backend/.env to generate "
                    f"live personalized plans via Sarvam AI ({self.config.sarvam_planner_model})."
                ),
            }

        user_prompt = (
            "Create a practical workout suggestion with these validated inputs:\n"
            + json.dumps(
                {
                    "display_name": profile.get("display_name", "Member"),
                    "goal": req["goal"],
                    "experience_level": req["experience_level"],
                    "duration_minutes": req["duration_minutes"],
                    "focus": req["focus"],
                    "equipment": req["equipment"],
                    "plan_type": req["plan_type"],
                    "movement_preferences_or_limitations": req["limitations"] or "none shared",
                },
                ensure_ascii=False,
            )
        )

        payload = {
            "model": self.config.sarvam_planner_model,
            "messages": [
                {"role": "system", "content": build_planner_system_prompt(req["language_code"])},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.5,
            "max_tokens": 1600,
        }

        url = f"{self.config.sarvam_api_base}/v2/chat/completions"
        try:
            resp = requests.post(
                url,
                headers=self._headers(json_content=True),
                json=payload,
                timeout=self.config.sarvam_timeout_seconds,
            )
            resp.raise_for_status()
            data = resp.json()
            raw_text = (
                data.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
                .strip()
            )
            parsed = _extract_json_object(raw_text)
            normalized = normalize_workout_plan(parsed, req, source="sarvam")
            if not normalized["exercises"]:
                raise ValueError("Model response lacked exercises.")
            return {"plan": normalized, "notice": None}
        except (requests.RequestException, ValueError, KeyError, IndexError, json.JSONDecodeError) as exc:
            logger.warning("Sarvam workout generation failed; using safe template fallback: %s", exc)
            plan = _demo_workout_plan(req)
            return {
                "plan": normalize_workout_plan(plan, req, source="demo_fallback"),
                "notice": (
                    "Sarvam AI was unavailable or returned an incomplete plan, so a safe starter "
                    "routine is shown instead."
                ),
            }

    def transcribe_audio(
        self,
        audio_bytes: bytes,
        filename: str,
        content_type: str,
        language_code: str = "auto",
        mode: str = "transcribe",
    ) -> dict[str, Any]:
        """Convert spoken input to text using Sarvam Saaras (`saaras:v4`)."""
        if not audio_bytes:
            raise SarvamServiceError("Audio file appears empty. Please record again.", status_code=400)

        if not self.config.sarvam_enabled:
            raise SarvamServiceError(
                "Sarvam Saaras voice recognition requires SARVAM_API_KEY in backend/.env. "
                "You can keep typing your message right now or configure your key to enable live voice input.",
                status_code=503,
            )

        url = f"{self.config.sarvam_api_base}/speech-to-text"
        form_data: dict[str, str] = {
            "model": self.config.sarvam_stt_model,
            "mode": mode,
        }
        if language_code and language_code not in {"auto", "unknown"}:
            form_data["language_code"] = language_code

        files = {
            "file": (filename or "recording.webm", audio_bytes, content_type or "audio/webm"),
        }

        try:
            resp = requests.post(
                url,
                headers=self._headers(json_content=False),
                data=form_data,
                files=files,
                timeout=self.config.sarvam_timeout_seconds,
            )
            if resp.status_code == 401 or resp.status_code == 403:
                raise SarvamServiceError(
                    "Sarvam API key was rejected. Verify SARVAM_API_KEY in backend/.env.",
                    status_code=502,
                )
            resp.raise_for_status()
            data = resp.json()
            transcript = (data.get("transcript") or "").strip()
            return {
                "transcript": transcript,
                "language_code": data.get("language_code") or language_code,
                "language_probability": data.get("language_probability"),
                "request_id": data.get("request_id"),
                "model": self.config.sarvam_stt_model,
                "source": "sarvam",
            }
        except SarvamServiceError:
            raise
        except requests.RequestException as exc:
            logger.warning("Sarvam Saaras STT error: %s", exc)
            raise SarvamServiceError(
                "Voice transcription failed. Please check your connection or try speaking closer to the microphone.",
                status_code=502,
            ) from exc

    def synthesize_speech(
        self,
        text: str,
        language_code: str = "en-IN",
        speaker: str = "shubh",
        pace: float = 1.0,
    ) -> dict[str, Any]:
        """Convert text into base64 WAV audio using Sarvam Bulbul (`bulbul:v3`)."""
        if not self.config.sarvam_enabled:
            raise SarvamServiceError(
                "Sarvam Bulbul speech generation requires SARVAM_API_KEY in backend/.env.",
                status_code=503,
            )

        url = f"{self.config.sarvam_api_base}/text-to-speech"
        payload = {
            "text": _strip_markdown_for_tts(text)[:2400],
            "language_code": language_code,
            "model": self.config.sarvam_tts_model,
            "speaker": speaker,
            "pace": pace,
        }

        try:
            resp = requests.post(
                url,
                headers=self._headers(json_content=True),
                json=payload,
                timeout=self.config.sarvam_timeout_seconds,
            )
            if resp.status_code == 401 or resp.status_code == 403:
                raise SarvamServiceError(
                    "Sarvam API key was rejected. Verify SARVAM_API_KEY in backend/.env.",
                    status_code=502,
                )
            resp.raise_for_status()
            data = resp.json()
            audios = data.get("audios") or []
            if not audios or not isinstance(audios[0], str):
                raise SarvamServiceError("No audio data returned by Sarvam Bulbul.", status_code=502)
            return {
                "audio_base64": audios[0],
                "mime_type": "audio/wav",
                "speaker": speaker,
                "language_code": language_code,
                "model": self.config.sarvam_tts_model,
                "request_id": data.get("request_id"),
                "source": "sarvam",
            }
        except SarvamServiceError:
            raise
        except requests.RequestException as exc:
            logger.warning("Sarvam Bulbul TTS error: %s", exc)
            raise SarvamServiceError(
                "Speech generation is temporarily unavailable. You can still read the response text above.",
                status_code=502,
            ) from exc


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    """Extract JSON even if the model wraps it in markdown fences."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    else:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end != -1 and end > start:
            cleaned = cleaned[start : end + 1]
    parsed = json.loads(cleaned)
    if not isinstance(parsed, dict):
        raise ValueError("Expected a JSON object from model.")
    return parsed


def _strip_markdown_for_tts(text: str) -> str:
    """Clean markdown bullets/emphasis so Bulbul reads smoothly."""
    cleaned = re.sub(r"[*_`#>]+", " ", text)
    cleaned = re.sub(r"^\s*[-•]\s*", "", cleaned, flags=re.MULTILINE)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()


def _demo_chat_reply(message: str, profile: dict[str, Any], mode: str, language_code: str) -> str:
    """Helpful, safe local fallback response when Sarvam API key isn't configured yet."""
    lower = message.lower()
    level = profile.get("experience_level", "beginner")
    minutes = profile.get("available_minutes", 30)
    goal = profile.get("fitness_goal", "general_fitness").replace("_", " ")

    if mode == "nutrition" or any(w in lower for w in ("diet", "meal", "snack", "protein", "eat", "food", "khana", "breakfast")):
        if language_code == "hi-IN":
            return (
                "एक संतुलित दिनचर्या के लिए सामान्य और आसान विकल्प:\n"
                "• नाश्ता: मूंग दाल चीला या पोहा + दही / उबले अंडे\n"
                "• दोपहर: दाल/राजमा/पनीर या ग्रिल्ड चिकन + रोटी/ब्राउन राइस + सलाद\n"
                "• स्नैक: भुने चने, मखाना, या फल के साथ कुछ नट्स\n"
                "• पानी: दिन भर में 7–8 गिलास धीरे-धीरे पिएं।\n\n"
                "नोट: यह सामान्य संतुलित भोजन की जानकारी है, क्लिनिकल डाइट प्लान नहीं।"
            )
        return (
            "Here is a simple, balanced meal idea to support everyday energy:\n"
            "• Breakfast: Moong dal chilla or oats with curd/yogurt and fruit (or eggs + whole-grain toast).\n"
            "• Lunch: Half plate veggies/salad, palm-sized protein (dal, paneer, tofu, chickpeas, fish, or chicken), and 1–2 rotis or rice.\n"
            "• Smart Snack: Roasted chana, makhana, or a banana with a handful of nuts.\n"
            "• Hydration: Sip water steadily (aiming near your daily habit goal).\n\n"
            f"Note: {NUTRITION_DISCLAIMER}"
        )

    if any(w in lower for w in ("stretch", "mobility", "stiff", "neck", "back", "cool", "yoga")):
        return (
            f"Try this gentle 10-minute mobility reset suited for {level} level:\n"
            "• Neck rolls & shoulder shrugs — 60 sec slowly\n"
            "• Cat-cow spinal mobility — 8 slow breaths\n"
            "• Standing hip circles + calf stretch — 60 sec each side\n"
            "• Seated hamstring reach — 30 sec each leg\n"
            "• Child's pose or easy deep breathing — 2 min\n\n"
            "Keep stretches comfortable (never painful) and stop if you feel any sharp discomfort."
        )

    if any(w in lower for w in ("consistent", "motivat", "habit", "skip", "busy", "lazy", "streak")):
        return (
            "Consistency comes from lowering friction, not chasing perfection:\n"
            "• Use a 'minimum viable day': even a 10-minute walk counts on busy days.\n"
            "• Pair habits with existing cues (drink water after waking, walk after lunch).\n"
            "• Keep workout gear visible the night before.\n"
            "• Track just 3–4 core habits so checking them off feels rewarding.\n\n"
            "Check the Habits tab to log one small win right now!"
        )

    if language_code == "hi-IN" or any(w in lower for w in ("aaj", "ghar", "mujhe", "karna", "namaste")):
        return (
            f"आपके {minutes}-मिनट के {level} स्तर के लिए एक सरल घरेलू रूटीन:\n"
            "• वार्म-अप (3 मिनट): हल्का मार्चिंग और आर्म सर्कल\n"
            "• मुख्य अभ्यास (2 राउंड):\n"
            "  1. चेयर या बॉडीवेट स्क्वैट्स — 10–12 दोहराव\n"
            "  2. वॉल या नी पुश-अप्स — 8–10 दोहराव\n"
            "  3. ग्लूट ब्रिज — 10–12 दोहराव\n"
            "  4. स्टैंडिंग नी-टू-एल्बो या प्लैंक — 20–30 सेकंड\n"
            "• कूल-डाउन (3 मिनट): गहरी सांसें और हल्की स्ट्रेचिंग\n\n"
            "अपनी क्षमता के अनुसार धीरे करें। दर्द या चक्कर आने पर तुरंत रुक जाएं।"
        )

    return (
        f"Here is a realistic {minutes}-minute starter plan tailored for {goal} ({level} level):\n"
        "• Warm-up (3–4 min): Marching in place, shoulder rolls, and gentle torso twists.\n"
        "• Main Circuit (2–3 easy rounds, 45 sec rest between moves):\n"
        "  1. Bodyweight or chair squats — 10–12 reps\n"
        "  2. Wall, incline, or knee push-ups — 8–10 reps\n"
        "  3. Glute bridges — 10–12 reps\n"
        "  4. Bird-dog or dead bug — 8 reps per side\n"
        "• Cool-down (3–4 min): Gentle calf, chest, and hamstring stretches with slow nasal breathing.\n\n"
        "You can generate a full structured plan in the Workouts tab. "
        "Remember to choose a comfortable pace and stop if you feel pain, dizziness, or unusual discomfort."
    )


def _demo_workout_plan(req: dict[str, Any]) -> dict[str, Any]:
    """Curated safe starter routines when Sarvam API is unavailable or unconfigured."""
    focus = req["focus"]
    level = req["experience_level"]
    duration = req["duration_minutes"]
    equipment = req["equipment"]
    low_impact_note = "low impact" in req.get("limitations", "").lower() or "knee" in req.get("limitations", "").lower()

    sets_label = "2 sets" if level == "beginner" else ("3 sets" if level == "intermediate" else "3-4 sets")
    reps_label = "8-10 reps" if level == "beginner" else ("10-12 reps" if level == "intermediate" else "12-15 reps")
    rest_label = "60 sec" if level == "beginner" else "45 sec"

    exercise_bank: dict[str, list[dict[str, str]]] = {
        "full_body": [
            {
                "name": "Box / Chair Squat" if (level == "beginner" or low_impact_note) else ("Goblet Squat" if equipment in {"dumbbells", "full_gym"} else "Bodyweight Squat"),
                "sets": sets_label,
                "reps": reps_label,
                "rest": rest_label,
                "cue": "Keep chest upright, hinge hips back, and press evenly through both feet.",
                "modification": "Use a sturdy chair and limit depth to a comfortable range.",
            },
            {
                "name": "Incline / Wall Push-Up" if level == "beginner" else ("Dumbbell Floor Press" if equipment in {"dumbbells", "full_gym"} else "Push-Up"),
                "sets": sets_label,
                "reps": "8-10 reps",
                "rest": rest_label,
                "cue": "Brace your core gently and lower with control without flaring elbows wide.",
                "modification": "Place hands higher against a wall or kitchen counter.",
            },
            {
                "name": "Band Row" if equipment == "resistance_bands" else ("One-Arm Dumbbell Row" if equipment in {"dumbbells", "full_gym"} else "Prone Y-T-W Back Squeeze"),
                "sets": sets_label,
                "reps": reps_label,
                "rest": rest_label,
                "cue": "Draw shoulder blades gently down and back; keep your neck relaxed.",
                "modification": "Perform standing wall angels with zero equipment.",
            },
            {
                "name": "Glute Bridge",
                "sets": sets_label,
                "reps": "10-12 reps",
                "rest": rest_label,
                "cue": "Press through heels and lift hips until knees, hips, and shoulders align.",
                "modification": "Hold the top squeeze for 2 seconds with smaller lift height.",
            },
            {
                "name": "Bird-Dog",
                "sets": "2 sets",
                "reps": "6-8 reps/side",
                "rest": "30-45 sec",
                "cue": "Extend opposite arm and leg smoothly while keeping your lower back steady.",
                "modification": "Extend only one limb at a time (leg slide or arm reach).",
            },
        ],
        "upper_body": [
            {
                "name": "Wall or Incline Push-Up" if level == "beginner" else "Tempo Push-Up",
                "sets": sets_label,
                "reps": reps_label,
                "rest": rest_label,
                "cue": "Maintain a straight body line and steady breathing on each rep.",
                "modification": "Use a wall or elevated bench to decrease load.",
            },
            {
                "name": "Dumbbell / Bottle Overhead Press" if equipment in {"dumbbells", "full_gym"} else "Pike Shoulder Tap / Wall Slide",
                "sets": sets_label,
                "reps": "8-10 reps",
                "rest": rest_label,
                "cue": "Press softly overhead without arching your lower back.",
                "modification": "Use light water bottles or perform arm circles seated.",
            },
            {
                "name": "Bent-Over Row" if equipment in {"dumbbells", "full_gym"} else ("Band Seated Row" if equipment == "resistance_bands" else "Towel Isometric Row"),
                "sets": sets_label,
                "reps": reps_label,
                "rest": rest_label,
                "cue": "Pull elbows toward ribs and pause briefly at the top.",
                "modification": "Stand tall against a doorway for gentle scapular retractions.",
            },
            {
                "name": "Forearm Plank Hold",
                "sets": "2 sets",
                "reps": "20-40 sec",
                "rest": "45 sec",
                "cue": "Keep hips level and breathe evenly instead of holding your breath.",
                "modification": "Drop knees to the mat or lean forearms on a sturdy desk.",
            },
        ],
        "lower_body": [
            {
                "name": "Glute Bridge",
                "sets": sets_label,
                "reps": "12 reps",
                "rest": rest_label,
                "cue": "Drive gently through heels and avoid over-arching your lower back.",
                "modification": "Reduce range slightly and pause 2 sec at the top.",
            },
            {
                "name": "Chair Sit-to-Stand" if (level == "beginner" or low_impact_note) else "Bodyweight Reverse Lunge",
                "sets": sets_label,
                "reps": "8-10 reps/side" if level != "beginner" else "10 reps",
                "rest": rest_label,
                "cue": "Track knees smoothly in line with toes and control the descent.",
                "modification": "Hold a wall or sturdy chair lightly for balance.",
            },
            {
                "name": "Romanian Hip Hinge",
                "sets": sets_label,
                "reps": "10 reps",
                "rest": rest_label,
                "cue": "Soften knees and push hips backward with a neutral spine.",
                "modification": "Practice with hands resting on thighs, stopping mid-shin.",
            },
            {
                "name": "Standing Calf Raise",
                "sets": "2-3 sets",
                "reps": "12-15 reps",
                "rest": "30 sec",
                "cue": "Lift smoothly onto the balls of your feet and lower slowly.",
                "modification": "Hold onto a wall or countertop for stability.",
            },
        ],
        "core_mobility": [
            {
                "name": "Cat-Cow Spinal Wave",
                "sets": "2 sets",
                "reps": "8 slow breaths",
                "rest": "20 sec",
                "cue": "Exhale while gently rounding the back; inhale while softening the chest.",
                "modification": "Perform seated in a chair with hands on knees.",
            },
            {
                "name": "Dead Bug",
                "sets": sets_label,
                "reps": "6-8 reps/side",
                "rest": "40 sec",
                "cue": "Keep lower back gently pressed toward the floor as limbs move.",
                "modification": "Tap one heel down at a time while keeping arms stationary.",
            },
            {
                "name": "Side-Lying Open Book",
                "sets": "2 sets",
                "reps": "6 reps/side",
                "rest": "20 sec",
                "cue": "Follow your moving hand with your eyes to gently mobilize the upper back.",
                "modification": "Stop halfway if your shoulder feels tight.",
            },
            {
                "name": "Bird-Dog Hold",
                "sets": "2 sets",
                "reps": "15-20 sec/side",
                "rest": "30 sec",
                "cue": "Lengthen heel back and fingers forward without twisting the hips.",
                "modification": "Keep toes lightly resting on the floor for extra balance.",
            },
        ],
        "cardio_conditioning": [
            {
                "name": "Brisk March in Place" if low_impact_note else "Low-Impact Step Jacks",
                "sets": sets_label,
                "reps": "45 sec",
                "rest": "30 sec",
                "cue": "Swing arms naturally and maintain a light, rhythmic pace.",
                "modification": "Slow the tempo so you can still speak in short sentences.",
            },
            {
                "name": "Alternating Step-Back Reach",
                "sets": sets_label,
                "reps": "40 sec",
                "rest": "30 sec",
                "cue": "Step smoothly behind you and raise both arms with control.",
                "modification": "Shorten the step length for comfort.",
            },
            {
                "name": "Standing Knee Drive",
                "sets": sets_label,
                "reps": "30 sec/side",
                "rest": "30 sec",
                "cue": "Stand tall and engage your core as you lift each knee.",
                "modification": "Hold a sturdy chair back lightly for balance.",
            },
            {
                "name": "Shadow Boxing / Fast Feet",
                "sets": "2 sets",
                "reps": "45 sec",
                "rest": "30 sec",
                "cue": "Keep shoulders relaxed and stay light on your feet.",
                "modification": "Perform seated punches for a zero-impact alternative.",
            },
        ],
        "recovery_walk": [
            {
                "name": "Easy Posture Walk",
                "sets": "1 block",
                "reps": f"{max(10, duration - 10)} min",
                "rest": "As needed",
                "cue": "Relax shoulders, look ahead, and enjoy a conversational breathing pace.",
                "modification": "Split into two shorter 5–10 minute walks.",
            },
            {
                "name": "Standing Chest Opener",
                "sets": "2 sets",
                "reps": "30 sec",
                "rest": "15 sec",
                "cue": "Clasp hands loosely behind your hips or use a doorway stretch.",
                "modification": "Keep arms relaxed at your sides and squeeze shoulder blades back.",
            },
            {
                "name": "Calf & Hip Flexor Stretch",
                "sets": "2 sets",
                "reps": "30 sec/side",
                "rest": "15 sec",
                "cue": "Lean gently forward until you feel a mild, pleasant stretch.",
                "modification": "Hold onto a wall for steady support.",
            },
        ],
    }

    exercises = exercise_bank.get(focus, exercise_bank["full_body"])

    weekly_schedule = []
    if req["plan_type"] == "weekly":
        weekly_schedule = [
            {"day": "Mon", "focus": "Full Body Foundation", "duration_minutes": duration, "summary": "Starter strength & mobility circuit"},
            {"day": "Tue", "focus": "Brisk Walking", "duration_minutes": min(duration, 25), "summary": "Easy conversational-pace walk + hydration"},
            {"day": "Wed", "focus": "Core & Mobility", "duration_minutes": min(duration, 20), "summary": "Gentle spine, hip, and core control"},
            {"day": "Thu", "focus": "Rest & Recovery", "duration_minutes": 10, "summary": "Light stretching and earlier sleep routine"},
            {"day": "Fri", "focus": "Full Body Conditioning", "duration_minutes": duration, "summary": "Low-impact cardio + bodyweight circuit"},
            {"day": "Sat", "focus": "Active Outdoors / Walk", "duration_minutes": min(duration + 10, 45), "summary": "Enjoyable walk, cycle, or light sport"},
            {"day": "Sun", "focus": "Gentle Reset", "duration_minutes": 15, "summary": "Mobility flow + review weekly habit log"},
        ]

    return {
        "title": f"{duration}-Min {focus.replace('_', ' ').title()} Routine ({level.title()})",
        "notes": (
            f"Built for {req['goal'].replace('_', ' ')} using {equipment.replace('_', ' ')} "
            f"at a comfortable {level} pace."
            + (f" Adjusted with extra mindfulness for: {req['limitations']}." if req.get("limitations") else "")
        ),
        "warmup": [
            "March lightly in place for 60–90 seconds",
            "Slow shoulder rolls forward and backward (10 reps each)",
            "Gentle hip circles and torso twists (45 seconds)",
        ],
        "exercises": exercises,
        "cooldown": [
            "Standing chest and shoulder stretch (30 sec)",
            "Gentle calf & hamstring stretch (30 sec each side)",
            "4 slow deep breaths (4 sec in, 6 sec out)",
        ],
        "weekly_schedule": weekly_schedule,
        "safety_note": WORKOUT_SAFETY_NOTE,
    }
