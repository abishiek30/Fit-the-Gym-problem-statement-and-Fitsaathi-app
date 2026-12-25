"""Unit & integration tests for FitSaathi AI Flask backend.

Can be run from either directory:
    cd backend && python -m unittest discover -s tests -v
    python -m unittest discover -s backend/tests -v
    python backend/tests/test_api.py
"""

from __future__ import annotations

import base64
import io
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app
from config import Config


def _make_test_config(tmp_dir: str, sarvam_key: str = "") -> Config:
    return Config(
        flask_env="testing",
        port=5000,
        cors_origins=["http://localhost:5173"],
        sarvam_api_key=sarvam_key,
        sarvam_api_base="https://api.sarvam.ai",
        sarvam_chat_model="sarvam-105b-conversations",
        sarvam_planner_model="sarvam-105b",
        sarvam_stt_model="saaras:v4",
        sarvam_tts_model="bulbul:v3",
        sarvam_timeout_seconds=10,
        supabase_url="",
        supabase_anon_key="",
        supabase_service_role_key="",
        sqlite_db_path=Path(tmp_dir) / "test_fitsaathi.db",
        max_audio_bytes=2 * 1024 * 1024,
        rate_limit_per_minute=200,
        ai_rate_limit_per_minute=100,
    )


class FitSaathiApiTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.app = create_app(_make_test_config(self._tmp.name))
        self.client = self.app.test_client()

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_health_never_exposes_secret_key(self) -> None:
        secret = "sk_super_secret_do_not_leak_12345"
        secure_app = create_app(_make_test_config(self._tmp.name, sarvam_key=secret))
        resp = secure_app.test_client().get("/api/health")
        self.assertEqual(resp.status_code, 200)
        body = resp.get_data(as_text=True)
        self.assertNotIn(secret, body)
        data = resp.get_json()
        self.assertEqual(data["status"], "ok")
        self.assertTrue(data["integrations"]["sarvam_ai"]["configured"])
        self.assertEqual(data["integrations"]["sarvam_ai"]["stt_model"], "saaras:v4")
        self.assertEqual(data["integrations"]["sarvam_ai"]["tts_model"], "bulbul:v3")

    def test_profile_update_and_validation(self) -> None:
        get_resp = self.client.get("/api/profile")
        self.assertEqual(get_resp.status_code, 200)

        bad_resp = self.client.put("/api/profile", json={"available_minutes": 5})
        self.assertEqual(bad_resp.status_code, 400)

        ok_resp = self.client.put(
            "/api/profile",
            json={
                "display_name": "Aarav",
                "fitness_goal": "build_strength",
                "experience_level": "intermediate",
                "available_minutes": 45,
                "preferred_language": "hi-IN",
                "preferred_voice": "priya",
                "limitations": "Prefer low-impact squats",
                "onboarding_completed": True,
            },
        )
        self.assertEqual(ok_resp.status_code, 200)
        profile = ok_resp.get_json()["profile"]
        self.assertEqual(profile["display_name"], "Aarav")
        self.assertEqual(profile["available_minutes"], 45)
        self.assertTrue(profile["onboarding_completed"])

    def test_habit_crud_log_undo_and_progress_summary(self) -> None:
        # Initial starter habits
        resp = self.client.get("/api/habits")
        self.assertEqual(resp.status_code, 200)
        habits = resp.get_json()["habits"]
        self.assertEqual(len(habits), 4)

        # Toggle Workout habit complete
        workout = next(h for h in habits if h["habit_type"] == "workout")
        log_resp = self.client.post(
            "/api/habits",
            json={"habit_id": workout["id"], "completed": True, "quantity": 35},
        )
        self.assertEqual(log_resp.status_code, 200)
        self.assertTrue(log_resp.get_json()["log"]["completed"])

        # Progress summary reflects completed workout minutes
        prog_resp = self.client.get("/api/progress/summary?range=7d")
        self.assertEqual(prog_resp.status_code, 200)
        prog = prog_resp.get_json()
        self.assertEqual(prog["range_days"], 7)
        self.assertGreaterEqual(prog["workout_minutes"], 35)

        # Undo completion
        undo_resp = self.client.post(
            "/api/habits",
            json={"habit_id": workout["id"], "completed": False, "quantity": 0},
        )
        self.assertEqual(undo_resp.status_code, 200)
        self.assertFalse(undo_resp.get_json()["log"]["completed"])

        # Create custom habit and delete it
        create_resp = self.client.post(
            "/api/habits",
            json={"title": "Evening Stretch", "habit_type": "mobility", "target_value": 10, "unit": "min"},
        )
        self.assertEqual(create_resp.status_code, 201)
        new_id = create_resp.get_json()["habit"]["id"]

        del_resp = self.client.delete(f"/api/habits/{new_id}")
        self.assertEqual(del_resp.status_code, 200)

    def test_coach_chat_fallback_and_safety_guardrails(self) -> None:
        # Normal fallback chat (no key configured)
        resp = self.client.post(
            "/api/coach/chat",
            json={"message": "Give me a short beginner routine", "language_code": "en-IN"},
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.get_json()
        self.assertEqual(data["source"], "demo_fallback")
        self.assertTrue(len(data["reply"]) > 20)

        # Emergency red-flag triggers guardrail immediately
        em_resp = self.client.post(
            "/api/coach/chat",
            json={"message": "I have severe chest pain during my run, what exercise next?"},
        )
        self.assertEqual(em_resp.status_code, 200)
        em_data = em_resp.get_json()
        self.assertEqual(em_data["source"], "safety_guardrail")
        self.assertEqual(em_data["safety_flag"], "emergency")

        # Empty message rejected
        bad_resp = self.client.post("/api/coach/chat", json={"message": "   "})
        self.assertEqual(bad_resp.status_code, 400)

    def test_workout_generate_save_and_complete_logs_habit(self) -> None:
        gen_resp = self.client.post(
            "/api/workouts/generate",
            json={
                "goal": "general_fitness",
                "experience_level": "beginner",
                "duration_minutes": 25,
                "focus": "full_body",
                "equipment": "bodyweight",
                "plan_type": "weekly",
            },
        )
        self.assertEqual(gen_resp.status_code, 201)
        workout = gen_resp.get_json()["workout"]
        self.assertEqual(len(workout["weekly_schedule"]), 7)
        self.assertTrue(len(workout["exercises"]) >= 4)

        comp_resp = self.client.post(f"/api/workouts/{workout['id']}/complete")
        self.assertEqual(comp_resp.status_code, 200)
        self.assertIsNotNone(comp_resp.get_json()["workout"]["completed_at"])

        habits = self.client.get("/api/habits").get_json()["habits"]
        wh = next(h for h in habits if h["habit_type"] == "workout")
        self.assertTrue(wh["completed"])
        self.assertEqual(wh["quantity"], 25.0)

    def test_voice_validation_and_mocked_sarvam_calls(self) -> None:
        # Missing audio rejected
        self.assertEqual(self.client.post("/api/voice/transcribe").status_code, 400)

        # Unsupported extension rejected
        bad_ext = self.client.post(
            "/api/voice/transcribe",
            data={"file": (io.BytesIO(b"x" * 200), "note.txt")},
            content_type="multipart/form-data",
        )
        self.assertEqual(bad_ext.status_code, 400)

        # Empty/tiny audio rejected
        tiny = self.client.post(
            "/api/voice/transcribe",
            data={"file": (io.BytesIO(b"1234"), "clip.webm")},
            content_type="multipart/form-data",
        )
        self.assertEqual(tiny.status_code, 400)

        # Without key, STT & TTS return 503 with helpful error
        no_key_stt = self.client.post(
            "/api/voice/transcribe",
            data={"file": (io.BytesIO(b"a" * 512), "clip.webm")},
            content_type="multipart/form-data",
        )
        self.assertEqual(no_key_stt.status_code, 503)
        self.assertEqual(self.client.post("/api/voice/speak", json={"text": "Hello!"}).status_code, 503)

        # With mocked Sarvam API key & responses
        live_app = create_app(_make_test_config(self._tmp.name, sarvam_key="sk_test_live_1234567890"))
        live_client = live_app.test_client()

        mock_stt_resp = MagicMock()
        mock_stt_resp.status_code = 200
        mock_stt_resp.raise_for_status.return_value = None
        mock_stt_resp.json.return_value = {
            "request_id": "req_stt_1",
            "transcript": "Suggest a 20 minute home workout",
            "language_code": "en-IN",
        }

        with patch("services.sarvam_client.requests.post", return_value=mock_stt_resp) as mocked_post:
            stt_resp = live_client.post(
                "/api/voice/transcribe",
                data={"file": (io.BytesIO(b"RIFF" + b"0" * 400), "voice.wav")},
                content_type="multipart/form-data",
            )
            self.assertEqual(stt_resp.status_code, 200)
            self.assertEqual(stt_resp.get_json()["transcript"], "Suggest a 20 minute home workout")
            self.assertIn("api-subscription-key", mocked_post.call_args.kwargs["headers"])

        fake_wav = base64.b64encode(b"RIFFfakewavdata").decode("ascii")
        mock_tts_resp = MagicMock()
        mock_tts_resp.status_code = 200
        mock_tts_resp.raise_for_status.return_value = None
        mock_tts_resp.json.return_value = {"request_id": "req_tts_1", "audios": [fake_wav]}

        with patch("services.sarvam_client.requests.post", return_value=mock_tts_resp):
            tts_resp = live_client.post(
                "/api/voice/speak",
                json={"text": "Great job staying consistent today!", "speaker": "priya", "language_code": "en-IN"},
            )
            self.assertEqual(tts_resp.status_code, 200)
            self.assertEqual(tts_resp.get_json()["audio_base64"], fake_wav)
            self.assertEqual(tts_resp.get_json()["speaker"], "priya")


if __name__ == "__main__":
    unittest.main()
