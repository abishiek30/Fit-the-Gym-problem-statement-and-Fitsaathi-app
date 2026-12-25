"""FitSaathi AI — Flask Backend API.

Architecture:
    React/Vite Frontend -> Flask API -> Sarvam AI (Chat, Saaras STT, Bulbul TTS)
                                     -> Supabase (or local SQLite dev fallback)

Security:
    - Sarvam API key and Supabase service credentials stay strictly server-side.
    - Every route validates incoming data and enforces per-IP rate limits.
"""

from __future__ import annotations

import logging
from datetime import date
from pathlib import Path
from typing import Any

from flask import Flask, Response, g, jsonify, request
from werkzeug.exceptions import RequestEntityTooLarge

from config import Config, load_config
from services.rate_limit import RateLimiter
from services.safety import (
    GENERAL_DISCLAIMER,
    NUTRITION_DISCLAIMER,
    detect_safety_flag,
    get_safety_response,
)
from services.sarvam_client import SarvamClient, SarvamServiceError
from services.storage import AuthError, StorageRepository
from services.validation import (
    ALLOWED_AUDIO_EXTENSIONS,
    VALID_LANGUAGES,
    VALID_STT_MODES,
    ValidationError,
    clean_date,
    validate_coach_payload,
    validate_habit_action_payload,
    validate_profile_payload,
    validate_speak_payload,
    validate_workout_payload,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


def create_app(config: Config | None = None) -> Flask:
    cfg = config or load_config()
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = cfg.max_audio_bytes + 512 * 1024

    storage = StorageRepository(cfg)
    sarvam = SarvamClient(cfg)
    limiter = RateLimiter()

    app.extensions["fitsaathi_config"] = cfg
    app.extensions["fitsaathi_storage"] = storage
    app.extensions["fitsaathi_sarvam"] = sarvam
    app.extensions["fitsaathi_limiter"] = limiter

    def _client_ip() -> str:
        forwarded = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        return forwarded or request.remote_addr or "unknown"

    def _enforce_rate_limit(bucket: str, limit: int) -> Response | None:
        key = f"{bucket}:{_client_ip()}"
        allowed, retry_after = limiter.allow(key, limit=limit, window_seconds=60)
        if not allowed:
            resp = jsonify(
                {
                    "error": "Too many requests. Please pause briefly and try again.",
                    "retry_after": retry_after,
                }
            )
            resp.status_code = 429
            resp.headers["Retry-After"] = str(retry_after)
            return resp
        return None

    def _resolve_session() -> tuple[str, str | None, str]:
        return storage.resolve_user(request.headers.get("Authorization"))

    # ------------------------------------------------------------------
    # CORS & security headers
    # ------------------------------------------------------------------
    @app.before_request
    def _before_request() -> Response | None:
        if request.method == "OPTIONS":
            return app.make_default_options_response()
        if request.path.startswith("/api/") and request.path != "/api/health":
            limited = _enforce_rate_limit("api", cfg.rate_limit_per_minute)
            if limited is not None:
                return limited
        g.auth_error = None
        return None

    @app.after_request
    def _after_request(response: Response) -> Response:
        origin = (request.headers.get("Origin") or "").rstrip("/")
        if origin and (origin in cfg.cors_origins or "*" in cfg.cors_origins):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Vary"] = "Origin"
        elif cfg.flask_env == "development" and origin.startswith(("http://localhost:", "http://127.0.0.1:")):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Vary"] = "Origin"

        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    # ------------------------------------------------------------------
    # Error handlers
    # ------------------------------------------------------------------
    @app.errorhandler(ValidationError)
    def _handle_validation(exc: ValidationError) -> tuple[Response, int]:
        return jsonify({"error": str(exc)}), 400

    @app.errorhandler(AuthError)
    def _handle_auth(exc: AuthError) -> tuple[Response, int]:
        return jsonify({"error": str(exc)}), 401

    @app.errorhandler(SarvamServiceError)
    def _handle_sarvam(exc: SarvamServiceError) -> tuple[Response, int]:
        return jsonify({"error": str(exc)}), exc.status_code

    @app.errorhandler(RequestEntityTooLarge)
    def _handle_too_large(_exc: RequestEntityTooLarge) -> tuple[Response, int]:
        max_mb = round(cfg.max_audio_bytes / (1024 * 1024), 1)
        return jsonify({"error": f"Uploaded audio exceeds the {max_mb} MB limit."}), 413

    @app.errorhandler(404)
    def _handle_404(_exc: Any) -> tuple[Response, int]:
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(500)
    def _handle_500(exc: Any) -> tuple[Response, int]:
        logger.exception("Unhandled server error: %s", exc)
        return jsonify({"error": "An unexpected server error occurred."}), 500

    # ------------------------------------------------------------------
    # Health & status
    # ------------------------------------------------------------------
    @app.get("/api/health")
    def health() -> tuple[Response, int]:
        return (
            jsonify(
                {
                    "status": "ok",
                    "service": "fitsaathi-ai-backend",
                    "date": date.today().isoformat(),
                    "integrations": {
                        "sarvam_ai": {
                            "configured": cfg.sarvam_enabled,
                            "chat_model": cfg.sarvam_chat_model,
                            "planner_model": cfg.sarvam_planner_model,
                            "stt_model": cfg.sarvam_stt_model,
                            "tts_model": cfg.sarvam_tts_model,
                        },
                        "database": {
                            "mode": storage.backend_mode,
                            "supabase_configured": cfg.supabase_enabled,
                        },
                    },
                    "disclaimer": GENERAL_DISCLAIMER,
                }
            ),
            200,
        )

    # ------------------------------------------------------------------
    # Profile
    # ------------------------------------------------------------------
    @app.get("/api/profile")
    def get_profile() -> tuple[Response, int]:
        user_id, token, auth_mode = _resolve_session()
        profile = storage.get_profile(user_id, token)
        return jsonify({"profile": profile, "auth_mode": auth_mode, "persistence": storage.backend_mode if token else "local_sqlite"}), 200

    @app.put("/api/profile")
    def update_profile() -> tuple[Response, int]:
        user_id, token, auth_mode = _resolve_session()
        payload = request.get_json(silent=True)
        updates = validate_profile_payload(payload)
        profile = storage.update_profile(user_id, updates, token)
        return jsonify({"profile": profile, "auth_mode": auth_mode}), 200

    # ------------------------------------------------------------------
    # AI Coach (Chat + Nutrition Guide)
    # ------------------------------------------------------------------
    @app.post("/api/coach/chat")
    def coach_chat() -> Response | tuple[Response, int]:
        limited = _enforce_rate_limit("ai", cfg.ai_rate_limit_per_minute)
        if limited is not None:
            return limited

        user_id, token, _auth_mode = _resolve_session()
        payload = validate_coach_payload(request.get_json(silent=True))
        profile = storage.get_profile(user_id, token)

        safety_flag = detect_safety_flag(payload["message"])
        if safety_flag:
            return (
                jsonify(
                    {
                        "reply": get_safety_response(safety_flag, payload["language_code"]),
                        "source": "safety_guardrail",
                        "safety_flag": safety_flag,
                        "model": "safety-policy",
                        "language_code": payload["language_code"],
                        "disclaimer": (
                            NUTRITION_DISCLAIMER if payload["mode"] == "nutrition" else GENERAL_DISCLAIMER
                        ),
                        "notice": None,
                    }
                ),
                200,
            )

        result = sarvam.chat(
            message=payload["message"],
            profile=profile,
            mode=payload["mode"],
            language_code=payload["language_code"],
            history=payload["history"],
        )
        return (
            jsonify(
                {
                    **result,
                    "safety_flag": None,
                    "disclaimer": (
                        NUTRITION_DISCLAIMER if payload["mode"] == "nutrition" else GENERAL_DISCLAIMER
                    ),
                }
            ),
            200,
        )

    # ------------------------------------------------------------------
    # Workout Planner
    # ------------------------------------------------------------------
    @app.get("/api/workouts")
    def list_workouts() -> tuple[Response, int]:
        user_id, token, _auth_mode = _resolve_session()
        plans = storage.list_workout_plans(user_id, limit=15, access_token=token)
        return jsonify({"workouts": plans}), 200

    @app.post("/api/workouts/generate")
    def generate_workout() -> Response | tuple[Response, int]:
        limited = _enforce_rate_limit("ai", cfg.ai_rate_limit_per_minute)
        if limited is not None:
            return limited

        user_id, token, _auth_mode = _resolve_session()
        profile = storage.get_profile(user_id, token)
        req_data = validate_workout_payload(request.get_json(silent=True) or {}, profile)

        safety_flag = detect_safety_flag(req_data.get("limitations", ""))
        if safety_flag == "emergency":
            return (
                jsonify(
                    {
                        "error": get_safety_response("emergency", req_data["language_code"]),
                        "safety_flag": "emergency",
                    }
                ),
                400,
            )

        generated = sarvam.generate_workout(req_data, profile)
        saved = storage.save_workout_plan(user_id, generated["plan"], access_token=token)
        return (
            jsonify(
                {
                    "workout": saved,
                    "notice": generated.get("notice"),
                    "disclaimer": GENERAL_DISCLAIMER,
                }
            ),
            201,
        )

    @app.post("/api/workouts/<plan_id>/complete")
    def complete_workout(plan_id: str) -> tuple[Response, int]:
        user_id, token, _auth_mode = _resolve_session()
        updated = storage.complete_workout_plan(user_id, plan_id, access_token=token)
        if not updated:
            return jsonify({"error": "Workout plan not found."}), 404
        return jsonify({"workout": updated}), 200

    # ------------------------------------------------------------------
    # Daily Habits
    # ------------------------------------------------------------------
    @app.get("/api/habits")
    def get_habits() -> tuple[Response, int]:
        user_id, token, _auth_mode = _resolve_session()
        target_date = clean_date(request.args.get("date"))
        habits = storage.list_habits_for_date(user_id, target_date, access_token=token)
        completed_count = sum(1 for h in habits if h["completed"])
        return (
            jsonify(
                {
                    "date": target_date,
                    "habits": habits,
                    "summary": {
                        "completed": completed_count,
                        "total": len(habits),
                        "completion_rate": round((completed_count / len(habits)) * 100) if habits else 0,
                    },
                }
            ),
            200,
        )

    @app.post("/api/habits")
    def post_habit() -> tuple[Response, int]:
        user_id, token, _auth_mode = _resolve_session()
        parsed = validate_habit_action_payload(request.get_json(silent=True))
        action = parsed["action"]

        if action == "log":
            try:
                log = storage.upsert_habit_log(
                    user_id=user_id,
                    habit_id=parsed["habit_id"],
                    log_date=parsed["log_date"],
                    completed=parsed["completed"],
                    quantity=parsed["quantity"],
                    notes=parsed["notes"],
                    access_token=token,
                )
            except KeyError:
                return jsonify({"error": "Habit not found."}), 404
            habits = storage.list_habits_for_date(user_id, parsed["log_date"], access_token=token)
            return jsonify({"log": log, "habits": habits}), 200

        if action == "create":
            created = storage.create_habit(user_id, parsed, access_token=token)
            return jsonify({"habit": created}), 201

        updates = {k: v for k, v in parsed.items() if k not in {"action", "habit_id"}}
        updated = storage.update_habit(user_id, parsed["habit_id"], updates, access_token=token)
        if not updated:
            return jsonify({"error": "Habit not found or no fields changed."}), 404
        return jsonify({"habit": updated}), 200

    @app.delete("/api/habits/<habit_id>")
    def delete_habit(habit_id: str) -> tuple[Response, int]:
        user_id, token, _auth_mode = _resolve_session()
        deleted = storage.delete_habit(user_id, habit_id, access_token=token)
        if not deleted:
            return jsonify({"error": "Habit not found."}), 404
        return jsonify({"deleted": True, "habit_id": habit_id}), 200

    # ------------------------------------------------------------------
    # Progress Summary
    # ------------------------------------------------------------------
    @app.get("/api/progress/summary")
    def progress_summary() -> tuple[Response, int]:
        user_id, token, _auth_mode = _resolve_session()
        raw_range = (request.args.get("range") or "").strip().lower()
        range_map = {"7d": 7, "14d": 14, "30d": 30, "weekly": 7, "daily": 1}
        if raw_range in range_map:
            days = range_map[raw_range]
        else:
            raw_days = request.args.get("days", "7")
            try:
                days = int(raw_days)
            except ValueError as exc:
                raise ValidationError("days must be an integer (1-90).") from exc
        summary = storage.get_progress_summary(user_id, days=days, access_token=token)
        return jsonify(summary), 200

    # ------------------------------------------------------------------
    # Voice (Sarvam Saaras STT & Bulbul TTS)
    # ------------------------------------------------------------------
    @app.post("/api/voice/transcribe")
    def voice_transcribe() -> Response | tuple[Response, int]:
        limited = _enforce_rate_limit("ai", cfg.ai_rate_limit_per_minute)
        if limited is not None:
            return limited

        audio_file = request.files.get("file") or request.files.get("audio")
        if audio_file is None:
            return jsonify({"error": "No audio file provided. Attach a file under 'file' or 'audio'."}), 400

        filename = audio_file.filename or "recording.webm"
        ext = Path(filename).suffix.lower()
        if ext and ext not in ALLOWED_AUDIO_EXTENSIONS:
            return (
                jsonify(
                    {
                        "error": (
                            f"Unsupported audio format '{ext}'. "
                            f"Use one of: {', '.join(sorted(ALLOWED_AUDIO_EXTENSIONS))}"
                        )
                    }
                ),
                400,
            )

        audio_bytes = audio_file.read()
        if len(audio_bytes) > cfg.max_audio_bytes:
            return jsonify({"error": "Audio file is too large."}), 413
        if len(audio_bytes) < 64:
            return jsonify({"error": "Recorded audio is empty or too short. Please try speaking again."}), 400

        language_code = (request.form.get("language_code") or "auto").strip()
        if language_code not in {"auto", "unknown"} and language_code not in VALID_LANGUAGES:
            language_code = "auto"
        mode = (request.form.get("mode") or "transcribe").strip().lower()
        if mode not in VALID_STT_MODES:
            mode = "transcribe"

        result = sarvam.transcribe_audio(
            audio_bytes=audio_bytes,
            filename=filename,
            content_type=audio_file.mimetype or "audio/webm",
            language_code=language_code,
            mode=mode,
        )
        return jsonify(result), 200

    @app.post("/api/voice/speak")
    def voice_speak() -> Response | tuple[Response, int]:
        limited = _enforce_rate_limit("ai", cfg.ai_rate_limit_per_minute)
        if limited is not None:
            return limited

        user_id, token, _auth_mode = _resolve_session()
        profile = storage.get_profile(user_id, token)
        parsed = validate_speak_payload(request.get_json(silent=True), profile)

        result = sarvam.synthesize_speech(
            text=parsed["text"],
            language_code=parsed["language_code"],
            speaker=parsed["speaker"],
            pace=parsed["pace"],
        )
        return jsonify(result), 200

    return app


app = create_app()

if __name__ == "__main__":
    config = app.extensions["fitsaathi_config"]
    app.run(host="0.0.0.0", port=config.port, debug=(config.flask_env == "development"))
