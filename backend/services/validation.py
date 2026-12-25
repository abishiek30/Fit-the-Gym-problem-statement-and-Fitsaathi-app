"""Input validation and schema normalization helpers."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Any

from services.safety import WORKOUT_SAFETY_NOTE

VALID_GOALS = {
    "general_fitness",
    "build_strength",
    "fat_loss_conditioning",
    "mobility_recovery",
    "consistency_walking",
}

VALID_LEVELS = {"beginner", "intermediate", "experienced"}

VALID_HABIT_TYPES = {
    "workout",
    "walking",
    "hydration",
    "sleep",
    "nutrition",
    "mobility",
    "custom",
}

VALID_FOCUS = {
    "full_body",
    "upper_body",
    "lower_body",
    "core_mobility",
    "cardio_conditioning",
    "recovery_walk",
}

VALID_EQUIPMENT = {
    "bodyweight",
    "dumbbells",
    "resistance_bands",
    "full_gym",
}

VALID_LANGUAGES = {
    "en-IN",
    "hi-IN",
    "bn-IN",
    "ta-IN",
    "te-IN",
    "mr-IN",
    "gu-IN",
    "kn-IN",
    "ml-IN",
    "pa-IN",
    "od-IN",
}

VALID_STT_MODES = {"transcribe", "translate", "verbatim", "translit", "codemix"}

VALID_BULBUL_SPEAKERS = {
    "shubh",
    "priya",
    "aditya",
    "ritu",
    "neha",
    "rahul",
    "pooja",
    "rohan",
    "simran",
    "kavya",
}

ALLOWED_AUDIO_EXTENSIONS = {
    ".wav",
    ".mp3",
    ".aac",
    ".flac",
    ".ogg",
    ".opus",
    ".m4a",
    ".mp4",
    ".webm",
    ".amr",
}

_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class ValidationError(ValueError):
    """Raised when incoming API payload fails validation."""


def clean_str(value: Any, field: str, max_len: int, required: bool = False, default: str = "") -> str:
    if value is None:
        if required:
            raise ValidationError(f"'{field}' is required.")
        return default
    if not isinstance(value, str):
        raise ValidationError(f"'{field}' must be text.")
    cleaned = " ".join(value.strip().split())
    if required and not cleaned:
        raise ValidationError(f"'{field}' cannot be empty.")
    if len(cleaned) > max_len:
        raise ValidationError(f"'{field}' must be {max_len} characters or fewer.")
    return cleaned


def clean_date(value: Any, default_today: bool = True) -> str:
    if value is None or value == "":
        return date.today().isoformat() if default_today else ""
    if not isinstance(value, str) or not _DATE_RE.match(value.strip()):
        raise ValidationError("Date must use YYYY-MM-DD format.")
    parsed = value.strip()
    try:
        datetime.strptime(parsed, "%Y-%m-%d")
    except ValueError as exc:
        raise ValidationError("Invalid calendar date.") from exc
    return parsed


def clean_int(value: Any, field: str, minimum: int, maximum: int, default: int | None = None) -> int:
    if value is None or value == "":
        if default is not None:
            return default
        raise ValidationError(f"'{field}' is required.")
    try:
        parsed = int(value)
    except (TypeError, ValueError) as exc:
        raise ValidationError(f"'{field}' must be a whole number.") from exc
    if parsed < minimum or parsed > maximum:
        raise ValidationError(f"'{field}' must be between {minimum} and {maximum}.")
    return parsed


def clean_float(value: Any, field: str, minimum: float, maximum: float, default: float | None = None) -> float:
    if value is None or value == "":
        if default is not None:
            return default
        raise ValidationError(f"'{field}' is required.")
    try:
        parsed = float(value)
    except (TypeError, ValueError) as exc:
        raise ValidationError(f"'{field}' must be a number.") from exc
    if parsed < minimum or parsed > maximum:
        raise ValidationError(f"'{field}' must be between {minimum} and {maximum}.")
    return parsed


def validate_profile_payload(payload: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise ValidationError("Profile payload must be a JSON object.")

    result: dict[str, Any] = {}
    if "display_name" in payload:
        result["display_name"] = clean_str(
            payload["display_name"], "display_name", 80, required=True
        )
    if "fitness_goal" in payload:
        goal = clean_str(payload["fitness_goal"], "fitness_goal", 40, required=True)
        if goal not in VALID_GOALS:
            raise ValidationError(f"Invalid fitness_goal. Choose one of: {sorted(VALID_GOALS)}")
        result["fitness_goal"] = goal
    if "experience_level" in payload:
        level = clean_str(payload["experience_level"], "experience_level", 30, required=True)
        if level not in VALID_LEVELS:
            raise ValidationError(f"Invalid experience_level. Choose one of: {sorted(VALID_LEVELS)}")
        result["experience_level"] = level
    if "available_minutes" in payload:
        result["available_minutes"] = clean_int(
            payload["available_minutes"], "available_minutes", 10, 120
        )
    if "preferred_language" in payload:
        lang = clean_str(payload["preferred_language"], "preferred_language", 16, required=True)
        if lang not in VALID_LANGUAGES:
            raise ValidationError("Unsupported language code.")
        result["preferred_language"] = lang
    if "preferred_voice" in payload:
        voice = clean_str(payload["preferred_voice"], "preferred_voice", 40, required=True).lower()
        if voice not in VALID_BULBUL_SPEAKERS:
            raise ValidationError("Unsupported voice speaker.")
        result["preferred_voice"] = voice
    if "limitations" in payload:
        result["limitations"] = clean_str(
            payload["limitations"], "limitations", 300, required=False, default=""
        )
    if "onboarding_completed" in payload:
        result["onboarding_completed"] = bool(payload["onboarding_completed"])

    if not result:
        raise ValidationError("Provide at least one profile field to update.")
    return result


def validate_coach_payload(payload: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.")

    message = clean_str(payload.get("message"), "message", 1200, required=True)
    mode = clean_str(payload.get("mode"), "mode", 20, default="coach").lower()
    if mode not in {"coach", "nutrition"}:
        mode = "coach"
    language_code = clean_str(payload.get("language_code"), "language_code", 16, default="en-IN")
    if language_code not in VALID_LANGUAGES:
        language_code = "en-IN"

    raw_history = payload.get("history", [])
    history: list[dict[str, str]] = []
    if isinstance(raw_history, list):
        for item in raw_history[-8:]:
            if not isinstance(item, dict):
                continue
            role = item.get("role")
            content = item.get("content")
            if role in {"user", "assistant"} and isinstance(content, str) and content.strip():
                history.append({"role": role, "content": content.strip()[:1200]})

    return {
        "message": message,
        "mode": mode,
        "language_code": language_code,
        "history": history,
    }


def validate_workout_payload(payload: dict[str, Any], profile: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.")

    goal = clean_str(
        payload.get("goal"), "goal", 40, default=profile.get("fitness_goal", "general_fitness")
    )
    if goal not in VALID_GOALS:
        raise ValidationError(f"Invalid goal. Choose one of: {sorted(VALID_GOALS)}")

    level = clean_str(
        payload.get("experience_level"),
        "experience_level",
        30,
        default=profile.get("experience_level", "beginner"),
    )
    if level not in VALID_LEVELS:
        raise ValidationError(f"Invalid experience_level. Choose one of: {sorted(VALID_LEVELS)}")

    duration_minutes = clean_int(
        payload.get("duration_minutes"),
        "duration_minutes",
        10,
        90,
        default=int(profile.get("available_minutes", 30)),
    )

    focus = clean_str(payload.get("focus"), "focus", 40, default="full_body")
    if focus not in VALID_FOCUS:
        raise ValidationError(f"Invalid focus. Choose one of: {sorted(VALID_FOCUS)}")

    equipment = clean_str(payload.get("equipment"), "equipment", 40, default="bodyweight")
    if equipment not in VALID_EQUIPMENT:
        raise ValidationError(f"Invalid equipment. Choose one of: {sorted(VALID_EQUIPMENT)}")

    plan_type = clean_str(payload.get("plan_type"), "plan_type", 20, default="single").lower()
    if plan_type not in {"single", "weekly"}:
        raise ValidationError("plan_type must be 'single' or 'weekly'.")

    limitations = clean_str(
        payload.get("limitations"),
        "limitations",
        300,
        default=profile.get("limitations", ""),
    )

    language_code = clean_str(
        payload.get("language_code"),
        "language_code",
        16,
        default=profile.get("preferred_language", "en-IN"),
    )
    if language_code not in VALID_LANGUAGES:
        language_code = "en-IN"

    return {
        "goal": goal,
        "experience_level": level,
        "duration_minutes": duration_minutes,
        "focus": focus,
        "equipment": equipment,
        "plan_type": plan_type,
        "limitations": limitations,
        "language_code": language_code,
    }


def validate_habit_action_payload(payload: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.")

    action = clean_str(payload.get("action"), "action", 20, default="").lower()
    # Infer action nicely if caller sends habit_id without explicit action (matching POST /api/habits)
    if not action:
        if payload.get("habit_id") and ("completed" in payload or "quantity" in payload):
            action = "log"
        elif payload.get("title"):
            action = "create"
        else:
            raise ValidationError(
                "Specify either a habit log (habit_id + completed/quantity) or a new habit (title)."
            )

    if action == "log":
        habit_id = clean_str(payload.get("habit_id"), "habit_id", 80, required=True)
        log_date = clean_date(payload.get("log_date") or payload.get("date"))
        completed = bool(payload.get("completed", False))
        quantity = clean_float(payload.get("quantity"), "quantity", 0, 100000, default=0.0)
        notes = clean_str(payload.get("notes"), "notes", 240, default="")
        return {
            "action": "log",
            "habit_id": habit_id,
            "log_date": log_date,
            "completed": completed,
            "quantity": quantity,
            "notes": notes,
        }

    if action == "create":
        title = clean_str(payload.get("title"), "title", 80, required=True)
        habit_type = clean_str(payload.get("habit_type"), "habit_type", 24, default="custom").lower()
        if habit_type not in VALID_HABIT_TYPES:
            habit_type = "custom"
        target_value = clean_float(payload.get("target_value"), "target_value", 0.5, 100000, default=1.0)
        unit = clean_str(payload.get("unit"), "unit", 24, default="times")
        return {
            "action": "create",
            "title": title,
            "habit_type": habit_type,
            "target_value": target_value,
            "unit": unit,
        }

    if action == "update":
        habit_id = clean_str(payload.get("habit_id"), "habit_id", 80, required=True)
        updates: dict[str, Any] = {"action": "update", "habit_id": habit_id}
        if "title" in payload:
            updates["title"] = clean_str(payload["title"], "title", 80, required=True)
        if "target_value" in payload:
            updates["target_value"] = clean_float(payload["target_value"], "target_value", 0.5, 100000)
        if "unit" in payload:
            updates["unit"] = clean_str(payload["unit"], "unit", 24, required=True)
        if "is_active" in payload:
            updates["is_active"] = bool(payload["is_active"])
        return updates

    raise ValidationError("Invalid habit action. Use 'log', 'create', or 'update'.")


def validate_speak_payload(payload: dict[str, Any], profile: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.")

    text = clean_str(payload.get("text"), "text", 2400, required=True)
    language_code = clean_str(
        payload.get("language_code"),
        "language_code",
        16,
        default=profile.get("preferred_language", "en-IN"),
    )
    if language_code not in VALID_LANGUAGES:
        language_code = "en-IN"

    speaker = clean_str(
        payload.get("speaker"),
        "speaker",
        40,
        default=profile.get("preferred_voice", "shubh"),
    ).lower()
    if speaker not in VALID_BULBUL_SPEAKERS:
        speaker = "shubh"

    pace = clean_float(payload.get("pace"), "pace", 0.5, 2.0, default=1.0)
    return {
        "text": text,
        "language_code": language_code,
        "speaker": speaker,
        "pace": pace,
    }


def normalize_workout_plan(raw: dict[str, Any], req: dict[str, Any], source: str) -> dict[str, Any]:
    """Ensure AI-generated workout JSON adheres strictly to frontend contract."""
    title = str(raw.get("title") or "").strip()[:120]
    if not title:
        title = f"{req['duration_minutes']}-Min {req['focus'].replace('_', ' ').title()} Starter"

    warmup_raw = raw.get("warmup") if isinstance(raw.get("warmup"), list) else []
    warmup = [str(item).strip()[:160] for item in warmup_raw if str(item).strip()][:5]

    cooldown_raw = raw.get("cooldown") if isinstance(raw.get("cooldown"), list) else []
    cooldown = [str(item).strip()[:160] for item in cooldown_raw if str(item).strip()][:5]

    exercises_raw = raw.get("exercises") if isinstance(raw.get("exercises"), list) else []
    exercises = []
    for item in exercises_raw[:10]:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()[:80]
        if not name:
            continue
        exercises.append(
            {
                "name": name,
                "sets": str(item.get("sets") or "2 sets").strip()[:30],
                "reps": str(item.get("reps") or "10 reps").strip()[:40],
                "rest": str(item.get("rest") or "45 sec").strip()[:30],
                "cue": str(item.get("cue") or "Move slowly with steady breathing.").strip()[:180],
                "modification": str(
                    item.get("modification") or "Reduce range of motion or take extra rest."
                ).strip()[:160],
            }
        )

    weekly_raw = raw.get("weekly_schedule") if isinstance(raw.get("weekly_schedule"), list) else []
    weekly_schedule = []
    if req["plan_type"] == "weekly":
        for day_item in weekly_raw[:7]:
            if not isinstance(day_item, dict):
                continue
            weekly_schedule.append(
                {
                    "day": str(day_item.get("day") or "Day").strip()[:20],
                    "focus": str(day_item.get("focus") or "Movement").strip()[:60],
                    "duration_minutes": max(0, min(120, int(day_item.get("duration_minutes") or req["duration_minutes"]))),
                    "summary": str(day_item.get("summary") or "Light balanced movement").strip()[:160],
                }
            )

    notes = str(raw.get("notes") or "").strip()[:400]
    safety_note = str(raw.get("safety_note") or WORKOUT_SAFETY_NOTE).strip()[:320]

    return {
        "plan_date": date.today().isoformat(),
        "title": title,
        "goal": req["goal"],
        "experience_level": req["experience_level"],
        "focus": req["focus"],
        "equipment": req["equipment"],
        "plan_type": req["plan_type"],
        "duration_minutes": req["duration_minutes"],
        "warmup": warmup,
        "exercises": exercises,
        "cooldown": cooldown,
        "weekly_schedule": weekly_schedule,
        "notes": notes,
        "safety_note": safety_note,
        "source": source,
    }
