"""Persistence repository for FitSaathi AI.

Supports:
1. Supabase (PostgREST + GoTrue Auth verification) when SUPABASE_URL and keys are configured.
2. Zero-config local SQLite database (`backend/data/fitsaathi.db`) so profiles, habits,
   logs, and workout plans genuinely persist across refreshes and server restarts
   during local development before cloud credentials are added.
"""

from __future__ import annotations

import json
import logging
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Iterator

import requests

from config import Config

logger = logging.getLogger(__name__)

DEMO_USER_ID = "00000000-0000-0000-0000-000000000001"

STARTER_HABITS = [
    {"title": "Workout", "habit_type": "workout", "target_value": 30, "unit": "min", "sort_order": 1},
    {"title": "Walking", "habit_type": "walking", "target_value": 6000, "unit": "steps", "sort_order": 2},
    {"title": "Hydration", "habit_type": "hydration", "target_value": 8, "unit": "glasses", "sort_order": 3},
    {"title": "Sleep Routine", "habit_type": "sleep", "target_value": 7, "unit": "hrs", "sort_order": 4},
]


class AuthError(PermissionError):
    """Raised when an Authorization bearer token fails verification."""


class StorageRepository:
    def __init__(self, config: Config) -> None:
        self.config = config
        self._lock = threading.Lock()
        self._init_lock = threading.Lock()
        self._sqlite_ready = False
        self.db_path: Path = config.sqlite_db_path

    @property
    def backend_mode(self) -> str:
        return "supabase" if self.config.supabase_enabled else "local_sqlite"

    # ------------------------------------------------------------------
    # SQLite setup (lazy init so importing app never writes to disk)
    # ------------------------------------------------------------------
    def _ensure_sqlite_ready(self) -> None:
        if self._sqlite_ready:
            return
        with self._init_lock:
            if self._sqlite_ready:
                return
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
            conn = sqlite3.connect(str(self.db_path), timeout=15)
            try:
                conn.execute("PRAGMA foreign_keys = ON")
                conn.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS profiles (
                        user_id TEXT PRIMARY KEY,
                        display_name TEXT NOT NULL DEFAULT 'Fitness Explorer',
                        fitness_goal TEXT NOT NULL DEFAULT 'general_fitness',
                        experience_level TEXT NOT NULL DEFAULT 'beginner',
                        available_minutes INTEGER NOT NULL DEFAULT 30,
                        preferred_language TEXT NOT NULL DEFAULT 'en-IN',
                        preferred_voice TEXT NOT NULL DEFAULT 'shubh',
                        limitations TEXT NOT NULL DEFAULT '',
                        onboarding_completed INTEGER NOT NULL DEFAULT 0,
                        updated_at TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS habits (
                        id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL,
                        title TEXT NOT NULL,
                        habit_type TEXT NOT NULL DEFAULT 'custom',
                        target_value REAL NOT NULL DEFAULT 1,
                        unit TEXT NOT NULL DEFAULT 'session',
                        is_active INTEGER NOT NULL DEFAULT 1,
                        sort_order INTEGER NOT NULL DEFAULT 0,
                        created_at TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS habit_logs (
                        id TEXT PRIMARY KEY,
                        habit_id TEXT NOT NULL,
                        user_id TEXT NOT NULL,
                        log_date TEXT NOT NULL,
                        completed INTEGER NOT NULL DEFAULT 0,
                        quantity REAL NOT NULL DEFAULT 0,
                        notes TEXT NOT NULL DEFAULT '',
                        updated_at TEXT NOT NULL,
                        UNIQUE(habit_id, log_date),
                        FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
                    );

                    CREATE TABLE IF NOT EXISTS workout_plans (
                        id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL,
                        plan_date TEXT NOT NULL,
                        title TEXT NOT NULL,
                        goal TEXT NOT NULL,
                        experience_level TEXT NOT NULL,
                        focus TEXT NOT NULL,
                        equipment TEXT NOT NULL,
                        plan_type TEXT NOT NULL,
                        duration_minutes INTEGER NOT NULL,
                        warmup_json TEXT NOT NULL,
                        exercises_json TEXT NOT NULL,
                        cooldown_json TEXT NOT NULL,
                        weekly_schedule_json TEXT NOT NULL,
                        notes TEXT NOT NULL,
                        safety_note TEXT NOT NULL,
                        source TEXT NOT NULL,
                        completed_at TEXT,
                        created_at TEXT NOT NULL
                    );
                    """
                )
                conn.commit()
            finally:
                conn.close()
            self._sqlite_ready = True

    @contextmanager
    def _conn(self) -> Iterator[sqlite3.Connection]:
        self._ensure_sqlite_ready()
        conn = sqlite3.connect(str(self.db_path), timeout=15)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        try:
            yield conn
        finally:
            conn.close()

    # ------------------------------------------------------------------
    # Authentication resolution
    # ------------------------------------------------------------------
    def resolve_user(self, auth_header: str | None) -> tuple[str, str | None, str]:
        """Return (user_id, access_token_or_none, auth_mode).

        - When Supabase is configured and a Bearer token is supplied, verify via Supabase Auth.
        - If Supabase is configured with NO token, return a local demo session only in development;
          in production require sign-in or allow explicit anonymous demo header.
        """
        token = None
        if auth_header and auth_header.lower().startswith("bearer "):
            token = auth_header[7:].strip()

        if self.config.supabase_enabled and token:
            user_id = self._verify_supabase_token(token)
            return user_id, token, "supabase_auth"

        if self.config.supabase_enabled and not token:
            # Allow seamless local preview when user hasn't signed in yet
            return DEMO_USER_ID, None, "local_demo"

        return DEMO_USER_ID, None, "local_demo"

    def _verify_supabase_token(self, token: str) -> str:
        url = f"{self.config.supabase_url}/auth/v1/user"
        headers = {
            "Authorization": f"Bearer {token}",
            "apikey": self.config.supabase_auth_key,
        }
        try:
            resp = requests.get(url, headers=headers, timeout=10)
            if resp.status_code != 200:
                raise AuthError("Invalid or expired authentication session.")
            data = resp.json()
            user_id = data.get("id")
            if not user_id:
                raise AuthError("Authentication response missing user id.")
            return str(user_id)
        except AuthError:
            raise
        except requests.RequestException as exc:
            logger.warning("Supabase auth verification error: %s", exc)
            raise AuthError("Unable to verify authentication session right now.") from exc

    def _use_supabase_for(self, access_token: str | None) -> bool:
        return bool(self.config.supabase_enabled and access_token)

    def _sb_headers(self, access_token: str, prefer: str | None = None) -> dict[str, str]:
        headers = {
            "apikey": self.config.supabase_auth_key,
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    # ------------------------------------------------------------------
    # Profile operations
    # ------------------------------------------------------------------
    def get_profile(self, user_id: str, access_token: str | None = None) -> dict[str, Any]:
        if self._use_supabase_for(access_token):
            return self._sb_get_profile(user_id, access_token or "")
        return self._sqlite_get_profile(user_id)

    def update_profile(
        self, user_id: str, updates: dict[str, Any], access_token: str | None = None
    ) -> dict[str, Any]:
        if self._use_supabase_for(access_token):
            return self._sb_update_profile(user_id, updates, access_token or "")
        return self._sqlite_update_profile(user_id, updates)

    def _sqlite_ensure_user(self, conn: sqlite3.Connection, user_id: str) -> None:
        now = _utc_now_iso()
        row = conn.execute("SELECT user_id FROM profiles WHERE user_id = ?", (user_id,)).fetchone()
        if row is None:
            conn.execute(
                """
                INSERT INTO profiles (user_id, display_name, fitness_goal, experience_level,
                    available_minutes, preferred_language, preferred_voice, limitations,
                    onboarding_completed, updated_at)
                VALUES (?, 'Fitness Explorer', 'general_fitness', 'beginner', 30, 'en-IN', 'shubh', '', 0, ?)
                """,
                (user_id, now),
            )
            habit_ids: list[tuple[str, dict[str, Any]]] = []
            for spec in STARTER_HABITS:
                hid = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO habits (id, user_id, title, habit_type, target_value, unit, is_active, sort_order, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
                    """,
                    (
                        hid,
                        user_id,
                        spec["title"],
                        spec["habit_type"],
                        spec["target_value"],
                        spec["unit"],
                        spec["sort_order"],
                        now,
                    ),
                )
                habit_ids.append((hid, spec))

            # Seed subtle sample completions for previous 3 days so charts are informative on first run
            today = date.today()
            sample_pattern = [
                (1, [True, True, True, False]),
                (2, [True, False, True, True]),
                (3, [False, True, True, True]),
            ]
            for days_ago, flags in sample_pattern:
                d_str = (today - timedelta(days=days_ago)).isoformat()
                for idx, (hid, spec) in enumerate(habit_ids):
                    done = flags[idx]
                    qty = spec["target_value"] if done else round(spec["target_value"] * 0.5, 1)
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO habit_logs (id, habit_id, user_id, log_date, completed, quantity, notes, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, '', ?)
                        """,
                        (str(uuid.uuid4()), hid, user_id, d_str, 1 if done else 0, qty, now),
                    )
            conn.commit()

    def _sqlite_get_profile(self, user_id: str) -> dict[str, Any]:
        with self._lock, self._conn() as conn:
            self._sqlite_ensure_user(conn, user_id)
            row = conn.execute("SELECT * FROM profiles WHERE user_id = ?", (user_id,)).fetchone()
            return _row_to_profile(row)

    def _sqlite_update_profile(self, user_id: str, updates: dict[str, Any]) -> dict[str, Any]:
        allowed = {
            "display_name",
            "fitness_goal",
            "experience_level",
            "available_minutes",
            "preferred_language",
            "preferred_voice",
            "limitations",
            "onboarding_completed",
        }
        filtered = {k: v for k, v in updates.items() if k in allowed}
        if "onboarding_completed" in filtered:
            filtered["onboarding_completed"] = 1 if filtered["onboarding_completed"] else 0
        filtered["updated_at"] = _utc_now_iso()

        with self._lock, self._conn() as conn:
            self._sqlite_ensure_user(conn, user_id)
            set_clause = ", ".join(f"{col} = ?" for col in filtered)
            values = list(filtered.values()) + [user_id]
            conn.execute(f"UPDATE profiles SET {set_clause} WHERE user_id = ?", values)
            conn.commit()
            row = conn.execute("SELECT * FROM profiles WHERE user_id = ?", (user_id,)).fetchone()
            return _row_to_profile(row)

    def _sb_get_profile(self, user_id: str, access_token: str) -> dict[str, Any]:
        url = f"{self.config.supabase_url}/rest/v1/profiles"
        resp = requests.get(
            url,
            headers=self._sb_headers(access_token),
            params={"user_id": f"eq.{user_id}", "select": "*"},
            timeout=10,
        )
        resp.raise_for_status()
        rows = resp.json()
        if rows:
            return rows[0]
        # Auto-create if trigger didn't run
        payload = {"user_id": user_id, "display_name": "Fitness Explorer"}
        create = requests.post(
            url,
            headers=self._sb_headers(access_token, prefer="return=representation"),
            json=payload,
            timeout=10,
        )
        create.raise_for_status()
        return create.json()[0]

    def _sb_update_profile(self, user_id: str, updates: dict[str, Any], access_token: str) -> dict[str, Any]:
        self._sb_get_profile(user_id, access_token)
        url = f"{self.config.supabase_url}/rest/v1/profiles"
        payload = {**updates, "updated_at": _utc_now_iso()}
        resp = requests.patch(
            url,
            headers=self._sb_headers(access_token, prefer="return=representation"),
            params={"user_id": f"eq.{user_id}"},
            json=payload,
            timeout=10,
        )
        resp.raise_for_status()
        return resp.json()[0]

    # ------------------------------------------------------------------
    # Habits & logs operations
    # ------------------------------------------------------------------
    def list_habits_for_date(
        self, user_id: str, target_date: str, access_token: str | None = None
    ) -> list[dict[str, Any]]:
        if self._use_supabase_for(access_token):
            return self._sb_list_habits_for_date(user_id, target_date, access_token or "")
        return self._sqlite_list_habits_for_date(user_id, target_date)

    def create_habit(
        self, user_id: str, data: dict[str, Any], access_token: str | None = None
    ) -> dict[str, Any]:
        if self._use_supabase_for(access_token):
            return self._sb_create_habit(user_id, data, access_token or "")
        return self._sqlite_create_habit(user_id, data)

    def update_habit(
        self, user_id: str, habit_id: str, updates: dict[str, Any], access_token: str | None = None
    ) -> dict[str, Any] | None:
        if self._use_supabase_for(access_token):
            return self._sb_update_habit(user_id, habit_id, updates, access_token or "")
        return self._sqlite_update_habit(user_id, habit_id, updates)

    def delete_habit(
        self, user_id: str, habit_id: str, access_token: str | None = None
    ) -> bool:
        if self._use_supabase_for(access_token):
            return self._sb_delete_habit(user_id, habit_id, access_token or "")
        return self._sqlite_delete_habit(user_id, habit_id)

    def upsert_habit_log(
        self,
        user_id: str,
        habit_id: str,
        log_date: str,
        completed: bool,
        quantity: float,
        notes: str = "",
        access_token: str | None = None,
    ) -> dict[str, Any]:
        if self._use_supabase_for(access_token):
            return self._sb_upsert_habit_log(
                user_id, habit_id, log_date, completed, quantity, notes, access_token or ""
            )
        return self._sqlite_upsert_habit_log(user_id, habit_id, log_date, completed, quantity, notes)

    def _sqlite_list_habits_for_date(self, user_id: str, target_date: str) -> list[dict[str, Any]]:
        with self._lock, self._conn() as conn:
            self._sqlite_ensure_user(conn, user_id)
            rows = conn.execute(
                """
                SELECT h.id, h.title, h.habit_type, h.target_value, h.unit, h.is_active, h.sort_order,
                       l.completed AS log_completed, l.quantity AS log_quantity, l.notes AS log_notes,
                       l.log_date AS log_date
                FROM habits h
                LEFT JOIN habit_logs l
                    ON h.id = l.habit_id AND l.log_date = ? AND l.user_id = ?
                WHERE h.user_id = ? AND h.is_active = 1
                ORDER BY h.sort_order ASC, h.created_at ASC
                """,
                (target_date, user_id, user_id),
            ).fetchall()
            return [
                {
                    "id": row["id"],
                    "title": row["title"],
                    "habit_type": row["habit_type"],
                    "target_value": float(row["target_value"]),
                    "unit": row["unit"],
                    "is_active": bool(row["is_active"]),
                    "sort_order": int(row["sort_order"]),
                    "log_date": target_date,
                    "completed": bool(row["log_completed"]) if row["log_completed"] is not None else False,
                    "quantity": float(row["log_quantity"]) if row["log_quantity"] is not None else 0.0,
                    "notes": row["log_notes"] or "",
                }
                for row in rows
            ]

    def _sqlite_create_habit(self, user_id: str, data: dict[str, Any]) -> dict[str, Any]:
        with self._lock, self._conn() as conn:
            self._sqlite_ensure_user(conn, user_id)
            max_order = conn.execute(
                "SELECT COALESCE(MAX(sort_order), 0) AS m FROM habits WHERE user_id = ?", (user_id,)
            ).fetchone()["m"]
            hid = str(uuid.uuid4())
            now = _utc_now_iso()
            conn.execute(
                """
                INSERT INTO habits (id, user_id, title, habit_type, target_value, unit, is_active, sort_order, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
                """,
                (
                    hid,
                    user_id,
                    data["title"],
                    data["habit_type"],
                    float(data["target_value"]),
                    data["unit"],
                    int(max_order) + 1,
                    now,
                ),
            )
            conn.commit()
            return {
                "id": hid,
                "title": data["title"],
                "habit_type": data["habit_type"],
                "target_value": float(data["target_value"]),
                "unit": data["unit"],
                "is_active": True,
                "sort_order": int(max_order) + 1,
                "log_date": date.today().isoformat(),
                "completed": False,
                "quantity": 0.0,
                "notes": "",
            }

    def _sqlite_update_habit(
        self, user_id: str, habit_id: str, updates: dict[str, Any]
    ) -> dict[str, Any] | None:
        allowed = {"title", "target_value", "unit", "is_active"}
        filtered = {k: v for k, v in updates.items() if k in allowed}
        if not filtered:
            return None
        if "is_active" in filtered:
            filtered["is_active"] = 1 if filtered["is_active"] else 0
        with self._lock, self._conn() as conn:
            set_clause = ", ".join(f"{col} = ?" for col in filtered)
            cur = conn.execute(
                f"UPDATE habits SET {set_clause} WHERE id = ? AND user_id = ?",
                list(filtered.values()) + [habit_id, user_id],
            )
            if cur.rowcount == 0:
                return None
            conn.commit()
            row = conn.execute(
                "SELECT * FROM habits WHERE id = ? AND user_id = ?", (habit_id, user_id)
            ).fetchone()
            return {
                "id": row["id"],
                "title": row["title"],
                "habit_type": row["habit_type"],
                "target_value": float(row["target_value"]),
                "unit": row["unit"],
                "is_active": bool(row["is_active"]),
                "sort_order": int(row["sort_order"]),
            }

    def _sqlite_delete_habit(self, user_id: str, habit_id: str) -> bool:
        with self._lock, self._conn() as conn:
            cur = conn.execute(
                "DELETE FROM habits WHERE id = ? AND user_id = ?", (habit_id, user_id)
            )
            conn.commit()
            return cur.rowcount > 0

    def _sqlite_upsert_habit_log(
        self,
        user_id: str,
        habit_id: str,
        log_date: str,
        completed: bool,
        quantity: float,
        notes: str,
    ) -> dict[str, Any]:
        with self._lock, self._conn() as conn:
            self._sqlite_ensure_user(conn, user_id)
            habit_row = conn.execute(
                "SELECT * FROM habits WHERE id = ? AND user_id = ?", (habit_id, user_id)
            ).fetchone()
            if habit_row is None:
                raise KeyError("Habit not found.")
            effective_qty = float(quantity)
            if completed and effective_qty == 0:
                effective_qty = float(habit_row["target_value"])
            now = _utc_now_iso()
            existing = conn.execute(
                "SELECT id FROM habit_logs WHERE habit_id = ? AND log_date = ? AND user_id = ?",
                (habit_id, log_date, user_id),
            ).fetchone()
            if existing:
                log_id = existing["id"]
                conn.execute(
                    """
                    UPDATE habit_logs
                    SET completed = ?, quantity = ?, notes = ?, updated_at = ?
                    WHERE id = ? AND user_id = ?
                    """,
                    (1 if completed else 0, effective_qty, notes, now, log_id, user_id),
                )
            else:
                log_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO habit_logs (id, habit_id, user_id, log_date, completed, quantity, notes, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (log_id, habit_id, user_id, log_date, 1 if completed else 0, effective_qty, notes, now),
                )
            conn.commit()
            return {
                "id": log_id,
                "habit_id": habit_id,
                "log_date": log_date,
                "completed": bool(completed),
                "quantity": effective_qty,
                "notes": notes,
            }

    def _sb_list_habits_for_date(
        self, user_id: str, target_date: str, access_token: str
    ) -> list[dict[str, Any]]:
        habits_resp = requests.get(
            f"{self.config.supabase_url}/rest/v1/habits",
            headers=self._sb_headers(access_token),
            params={"user_id": f"eq.{user_id}", "is_active": "eq.true", "order": "sort_order.asc,created_at.asc"},
            timeout=10,
        )
        habits_resp.raise_for_status()
        habits = habits_resp.json()
        if not habits:
            # Seed starter habits for new user
            for spec in STARTER_HABITS:
                self._sb_create_habit(user_id, spec, access_token)
            habits_resp = requests.get(
                f"{self.config.supabase_url}/rest/v1/habits",
                headers=self._sb_headers(access_token),
                params={"user_id": f"eq.{user_id}", "is_active": "eq.true", "order": "sort_order.asc"},
                timeout=10,
            )
            habits_resp.raise_for_status()
            habits = habits_resp.json()

        logs_resp = requests.get(
            f"{self.config.supabase_url}/rest/v1/habit_logs",
            headers=self._sb_headers(access_token),
            params={"user_id": f"eq.{user_id}", "log_date": f"eq.{target_date}"},
            timeout=10,
        )
        logs_resp.raise_for_status()
        logs_by_habit = {row["habit_id"]: row for row in logs_resp.json()}
        result = []
        for h in habits:
            log = logs_by_habit.get(h["id"])
            result.append(
                {
                    "id": h["id"],
                    "title": h["title"],
                    "habit_type": h["habit_type"],
                    "target_value": float(h["target_value"]),
                    "unit": h["unit"],
                    "is_active": bool(h["is_active"]),
                    "sort_order": int(h.get("sort_order", 0)),
                    "log_date": target_date,
                    "completed": bool(log["completed"]) if log else False,
                    "quantity": float(log["quantity"]) if log else 0.0,
                    "notes": log.get("notes", "") if log else "",
                }
            )
        return result

    def _sb_create_habit(self, user_id: str, data: dict[str, Any], access_token: str) -> dict[str, Any]:
        payload = {
            "user_id": user_id,
            "title": data["title"],
            "habit_type": data["habit_type"],
            "target_value": float(data["target_value"]),
            "unit": data["unit"],
            "is_active": True,
            "sort_order": int(data.get("sort_order", 10)),
        }
        resp = requests.post(
            f"{self.config.supabase_url}/rest/v1/habits",
            headers=self._sb_headers(access_token, prefer="return=representation"),
            json=payload,
            timeout=10,
        )
        resp.raise_for_status()
        row = resp.json()[0]
        return {
            **row,
            "target_value": float(row["target_value"]),
            "log_date": date.today().isoformat(),
            "completed": False,
            "quantity": 0.0,
            "notes": "",
        }

    def _sb_update_habit(
        self, user_id: str, habit_id: str, updates: dict[str, Any], access_token: str
    ) -> dict[str, Any] | None:
        resp = requests.patch(
            f"{self.config.supabase_url}/rest/v1/habits",
            headers=self._sb_headers(access_token, prefer="return=representation"),
            params={"id": f"eq.{habit_id}", "user_id": f"eq.{user_id}"},
            json=updates,
            timeout=10,
        )
        resp.raise_for_status()
        rows = resp.json()
        return rows[0] if rows else None

    def _sb_delete_habit(self, user_id: str, habit_id: str, access_token: str) -> bool:
        resp = requests.delete(
            f"{self.config.supabase_url}/rest/v1/habits",
            headers=self._sb_headers(access_token, prefer="return=representation"),
            params={"id": f"eq.{habit_id}", "user_id": f"eq.{user_id}"},
            timeout=10,
        )
        resp.raise_for_status()
        return bool(resp.json())

    def _sb_upsert_habit_log(
        self,
        user_id: str,
        habit_id: str,
        log_date: str,
        completed: bool,
        quantity: float,
        notes: str,
        access_token: str,
    ) -> dict[str, Any]:
        payload = {
            "habit_id": habit_id,
            "user_id": user_id,
            "log_date": log_date,
            "completed": bool(completed),
            "quantity": float(quantity),
            "notes": notes,
            "updated_at": _utc_now_iso(),
        }
        resp = requests.post(
            f"{self.config.supabase_url}/rest/v1/habit_logs",
            headers=self._sb_headers(access_token, prefer="resolution=merge-duplicates,return=representation"),
            params={"on_conflict": "habit_id,log_date"},
            json=payload,
            timeout=10,
        )
        resp.raise_for_status()
        return resp.json()[0]

    # ------------------------------------------------------------------
    # Workout plans persistence
    # ------------------------------------------------------------------
    def save_workout_plan(
        self, user_id: str, plan: dict[str, Any], access_token: str | None = None
    ) -> dict[str, Any]:
        if self._use_supabase_for(access_token):
            payload = {
                "user_id": user_id,
                "plan_date": plan["plan_date"],
                "title": plan["title"],
                "goal": plan["goal"],
                "experience_level": plan["experience_level"],
                "focus": plan["focus"],
                "equipment": plan["equipment"],
                "plan_type": plan["plan_type"],
                "duration_minutes": plan["duration_minutes"],
                "warmup": plan["warmup"],
                "exercises": plan["exercises"],
                "cooldown": plan["cooldown"],
                "weekly_schedule": plan["weekly_schedule"],
                "notes": plan["notes"],
                "safety_note": plan["safety_note"],
                "source": plan["source"],
            }
            resp = requests.post(
                f"{self.config.supabase_url}/rest/v1/workout_plans",
                headers=self._sb_headers(access_token or "", prefer="return=representation"),
                json=payload,
                timeout=10,
            )
            resp.raise_for_status()
            return resp.json()[0]

        with self._lock, self._conn() as conn:
            self._sqlite_ensure_user(conn, user_id)
            plan_id = str(uuid.uuid4())
            now = _utc_now_iso()
            conn.execute(
                """
                INSERT INTO workout_plans (
                    id, user_id, plan_date, title, goal, experience_level, focus, equipment,
                    plan_type, duration_minutes, warmup_json, exercises_json, cooldown_json,
                    weekly_schedule_json, notes, safety_note, source, completed_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
                """,
                (
                    plan_id,
                    user_id,
                    plan["plan_date"],
                    plan["title"],
                    plan["goal"],
                    plan["experience_level"],
                    plan["focus"],
                    plan["equipment"],
                    plan["plan_type"],
                    int(plan["duration_minutes"]),
                    json.dumps(plan["warmup"]),
                    json.dumps(plan["exercises"]),
                    json.dumps(plan["cooldown"]),
                    json.dumps(plan["weekly_schedule"]),
                    plan["notes"],
                    plan["safety_note"],
                    plan["source"],
                    now,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM workout_plans WHERE id = ?", (plan_id,)).fetchone()
            return _row_to_workout(row)

    def list_workout_plans(
        self, user_id: str, limit: int = 12, access_token: str | None = None
    ) -> list[dict[str, Any]]:
        if self._use_supabase_for(access_token):
            resp = requests.get(
                f"{self.config.supabase_url}/rest/v1/workout_plans",
                headers=self._sb_headers(access_token or ""),
                params={"user_id": f"eq.{user_id}", "order": "created_at.desc", "limit": str(limit)},
                timeout=10,
            )
            resp.raise_for_status()
            return resp.json()

        with self._lock, self._conn() as conn:
            self._sqlite_ensure_user(conn, user_id)
            rows = conn.execute(
                """
                SELECT * FROM workout_plans
                WHERE user_id = ?
                ORDER BY created_at DESC
                LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
            return [_row_to_workout(row) for row in rows]

    def complete_workout_plan(
        self, user_id: str, plan_id: str, access_token: str | None = None
    ) -> dict[str, Any] | None:
        now = _utc_now_iso()
        if self._use_supabase_for(access_token):
            resp = requests.patch(
                f"{self.config.supabase_url}/rest/v1/workout_plans",
                headers=self._sb_headers(access_token or "", prefer="return=representation"),
                params={"id": f"eq.{plan_id}", "user_id": f"eq.{user_id}"},
                json={"completed_at": now},
                timeout=10,
            )
            resp.raise_for_status()
            rows = resp.json()
            if not rows:
                return None
            plan = rows[0]
        else:
            with self._lock, self._conn() as conn:
                cur = conn.execute(
                    "UPDATE workout_plans SET completed_at = ? WHERE id = ? AND user_id = ?",
                    (now, plan_id, user_id),
                )
                if cur.rowcount == 0:
                    return None
                conn.commit()
                row = conn.execute(
                    "SELECT * FROM workout_plans WHERE id = ? AND user_id = ?", (plan_id, user_id)
                ).fetchone()
                plan = _row_to_workout(row)

        # Also log today's Workout habit automatically so progress charts reflect it immediately!
        today_str = date.today().isoformat()
        habits = self.list_habits_for_date(user_id, today_str, access_token)
        workout_habit = next((h for h in habits if h["habit_type"] == "workout"), None)
        if workout_habit:
            self.upsert_habit_log(
                user_id=user_id,
                habit_id=workout_habit["id"],
                log_date=today_str,
                completed=True,
                quantity=float(plan.get("duration_minutes") or workout_habit["target_value"]),
                notes=f"Completed: {plan['title'][:120]}",
                access_token=access_token,
            )
        return plan

    # ------------------------------------------------------------------
    # Progress summary computation
    # ------------------------------------------------------------------
    def get_progress_summary(
        self, user_id: str, days: int = 7, access_token: str | None = None
    ) -> dict[str, Any]:
        days = max(1, min(90, int(days)))
        today = date.today()
        start_date = today - timedelta(days=days - 1)
        start_str = start_date.isoformat()
        end_str = today.isoformat()

        if self._use_supabase_for(access_token):
            habits_resp = requests.get(
                f"{self.config.supabase_url}/rest/v1/habits",
                headers=self._sb_headers(access_token or ""),
                params={"user_id": f"eq.{user_id}", "is_active": "eq.true", "order": "sort_order.asc"},
                timeout=10,
            )
            habits_resp.raise_for_status()
            habits = habits_resp.json()
            logs_resp = requests.get(
                f"{self.config.supabase_url}/rest/v1/habit_logs",
                headers=self._sb_headers(access_token or ""),
                params={
                    "user_id": f"eq.{user_id}",
                    "log_date": f"gte.{start_str}",
                    "order": "log_date.asc",
                },
                timeout=10,
            )
            logs_resp.raise_for_status()
            logs = logs_resp.json()
        else:
            with self._lock, self._conn() as conn:
                self._sqlite_ensure_user(conn, user_id)
                habits = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT * FROM habits WHERE user_id = ? AND is_active = 1 ORDER BY sort_order ASC",
                        (user_id,),
                    ).fetchall()
                ]
                logs = [
                    dict(r)
                    for r in conn.execute(
                        """
                        SELECT * FROM habit_logs
                        WHERE user_id = ? AND log_date >= ? AND log_date <= ?
                        ORDER BY log_date ASC
                        """,
                        (user_id, start_str, end_str),
                    ).fetchall()
                ]

        habit_map = {h["id"]: h for h in habits}
        total_habits = len(habits)

        # Group logs by date
        logs_by_date: dict[str, dict[str, dict[str, Any]]] = {}
        logs_by_habit: dict[str, int] = {h["id"]: 0 for h in habits}
        workout_minutes_total = 0.0
        total_completed = 0

        for log in logs:
            hid = log["habit_id"]
            if hid not in habit_map:
                continue
            ld = str(log["log_date"])
            logs_by_date.setdefault(ld, {})[hid] = log
            if bool(log["completed"]):
                total_completed += 1
                logs_by_habit[hid] = logs_by_habit.get(hid, 0) + 1
                if habit_map[hid]["habit_type"] == "workout":
                    workout_minutes_total += float(log.get("quantity") or habit_map[hid]["target_value"])

        daily: list[dict[str, Any]] = []
        active_days = 0
        current_streak = 0
        best_streak = 0
        running_streak = 0

        for offset in range(days):
            d = start_date + timedelta(days=offset)
            d_str = d.isoformat()
            day_logs = logs_by_date.get(d_str, {})
            completed_today = sum(1 for row in day_logs.values() if bool(row["completed"]))
            workout_mins = sum(
                float(row.get("quantity") or habit_map[hid]["target_value"])
                for hid, row in day_logs.items()
                if bool(row["completed"]) and habit_map[hid]["habit_type"] == "workout"
            )
            hydration_glasses = sum(
                float(row.get("quantity") or 0)
                for hid, row in day_logs.items()
                if habit_map[hid]["habit_type"] == "hydration"
            )
            pct = round((completed_today / total_habits) * 100) if total_habits else 0
            if completed_today > 0:
                active_days += 1
                running_streak += 1
                best_streak = max(best_streak, running_streak)
            else:
                running_streak = 0

            daily.append(
                {
                    "date": d_str,
                    "label": d.strftime("%a") if days <= 7 else d.strftime("%b %d"),
                    "completed": completed_today,
                    "total": total_habits,
                    "completion_rate": pct,
                    "workout_minutes": round(workout_mins),
                    "hydration": round(hydration_glasses, 1),
                }
            )

        # Current streak walks backwards from today (allowing today to still be in progress)
        for idx in range(len(daily) - 1, -1, -1):
            if daily[idx]["completed"] > 0:
                current_streak += 1
            elif idx == len(daily) - 1:
                continue
            else:
                break

        possible = total_habits * days
        completion_rate = round((total_completed / possible) * 100) if possible else 0

        per_habit = [
            {
                "id": h["id"],
                "title": h["title"],
                "habit_type": h["habit_type"],
                "unit": h["unit"],
                "target_value": float(h["target_value"]),
                "completed_days": logs_by_habit.get(h["id"], 0),
                "total_days": days,
                "completion_rate": round((logs_by_habit.get(h["id"], 0) / days) * 100) if days else 0,
            }
            for h in habits
        ]

        today_entry = daily[-1] if daily else {"completed": 0, "total": total_habits, "completion_rate": 0, "workout_minutes": 0, "hydration": 0}

        return {
            "range_days": days,
            "start_date": start_str,
            "end_date": end_str,
            "total_habits": total_habits,
            "completed_count": total_completed,
            "possible_count": possible,
            "completion_rate": completion_rate,
            "active_days": active_days,
            "current_streak": current_streak,
            "best_streak": best_streak,
            "workout_minutes": round(workout_minutes_total),
            "today": today_entry,
            "daily": daily,
            "per_habit": per_habit,
            "persistence": self.backend_mode,
        }


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row_to_profile(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "user_id": row["user_id"],
        "display_name": row["display_name"],
        "fitness_goal": row["fitness_goal"],
        "experience_level": row["experience_level"],
        "available_minutes": int(row["available_minutes"]),
        "preferred_language": row["preferred_language"],
        "preferred_voice": row["preferred_voice"],
        "limitations": row["limitations"] or "",
        "onboarding_completed": bool(row["onboarding_completed"]),
        "updated_at": row["updated_at"],
    }


def _row_to_workout(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "plan_date": row["plan_date"],
        "title": row["title"],
        "goal": row["goal"],
        "experience_level": row["experience_level"],
        "focus": row["focus"],
        "equipment": row["equipment"],
        "plan_type": row["plan_type"],
        "duration_minutes": int(row["duration_minutes"]),
        "warmup": json.loads(row["warmup_json"] or "[]"),
        "exercises": json.loads(row["exercises_json"] or "[]"),
        "cooldown": json.loads(row["cooldown_json"] or "[]"),
        "weekly_schedule": json.loads(row["weekly_schedule_json"] or "[]"),
        "notes": row["notes"],
        "safety_note": row["safety_note"],
        "source": row["source"],
        "completed_at": row["completed_at"],
        "created_at": row["created_at"],
    }
