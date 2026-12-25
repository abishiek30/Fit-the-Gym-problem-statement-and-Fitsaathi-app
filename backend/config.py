"""Centralized configuration for FitSaathi AI Flask backend."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def _parse_origins(raw: str) -> list[str]:
    origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
    return origins or ["http://localhost:5173", "http://127.0.0.1:5173"]


def _resolve_db_path(raw: str) -> Path:
    candidate = Path(raw)
    if not candidate.is_absolute():
        candidate = BASE_DIR / candidate
    return candidate


@dataclass(frozen=True)
class Config:
    flask_env: str
    port: int
    cors_origins: list[str]
    sarvam_api_key: str
    sarvam_api_base: str
    sarvam_chat_model: str
    sarvam_planner_model: str
    sarvam_stt_model: str
    sarvam_tts_model: str
    sarvam_timeout_seconds: int
    supabase_url: str
    supabase_anon_key: str
    supabase_service_role_key: str
    sqlite_db_path: Path
    max_audio_bytes: int
    rate_limit_per_minute: int
    ai_rate_limit_per_minute: int

    @property
    def sarvam_enabled(self) -> bool:
        return bool(self.sarvam_api_key and len(self.sarvam_api_key.strip()) > 8)

    @property
    def supabase_enabled(self) -> bool:
        return bool(
            self.supabase_url.strip()
            and (self.supabase_anon_key.strip() or self.supabase_service_role_key.strip())
        )

    @property
    def supabase_auth_key(self) -> str:
        return self.supabase_anon_key.strip() or self.supabase_service_role_key.strip()


def load_config() -> Config:
    return Config(
        flask_env=os.getenv("FLASK_ENV", "development").strip().lower(),
        port=int(os.getenv("PORT", "5000")),
        cors_origins=_parse_origins(
            os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
        ),
        sarvam_api_key=os.getenv("SARVAM_API_KEY", "").strip(),
        sarvam_api_base=os.getenv("SARVAM_API_BASE", "https://api.sarvam.ai").rstrip("/"),
        sarvam_chat_model=os.getenv("SARVAM_CHAT_MODEL", "sarvam-105b-conversations").strip(),
        sarvam_planner_model=os.getenv("SARVAM_PLANNER_MODEL", "sarvam-105b").strip(),
        sarvam_stt_model=os.getenv("SARVAM_STT_MODEL", "saaras:v4").strip(),
        sarvam_tts_model=os.getenv("SARVAM_TTS_MODEL", "bulbul:v3").strip(),
        sarvam_timeout_seconds=int(os.getenv("SARVAM_TIMEOUT_SECONDS", "35")),
        supabase_url=os.getenv("SUPABASE_URL", "").rstrip("/"),
        supabase_anon_key=os.getenv("SUPABASE_ANON_KEY", "").strip(),
        supabase_service_role_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
        sqlite_db_path=_resolve_db_path(
            os.getenv(
                "SQLITE_DB_PATH",
                "/tmp/fitsaathi.db" if os.getenv("VERCEL") else "data/fitsaathi.db",
            )
        ),
        max_audio_bytes=int(float(os.getenv("MAX_AUDIO_MB", "10")) * 1024 * 1024),
        rate_limit_per_minute=int(os.getenv("RATE_LIMIT_PER_MINUTE", "60")),
        ai_rate_limit_per_minute=int(os.getenv("AI_RATE_LIMIT_PER_MINUTE", "20")),
    )
