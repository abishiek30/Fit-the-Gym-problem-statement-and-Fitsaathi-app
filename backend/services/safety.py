"""Safety, privacy, and Responsible AI guardrails for FitSaathi AI."""

from __future__ import annotations

import re

GENERAL_DISCLAIMER = (
    "FitSaathi AI provides general wellness and fitness information only. "
    "It is not a doctor, physiotherapist, dietitian, or certified personal trainer. "
    "Choose activities that suit your ability, stop if you feel pain, dizziness, or unusual "
    "discomfort, and consult a qualified professional when appropriate."
)

WORKOUT_SAFETY_NOTE = (
    "General workout suggestion only — warm up first, move with controlled form, stay hydrated, "
    "and stop immediately if you experience sharp pain, chest discomfort, dizziness, or shortness of breath."
)

NUTRITION_DISCLAIMER = (
    "General balanced-eating information only, not a clinical nutrition prescription. "
    "Consult a qualified healthcare professional or registered dietitian for medical conditions or allergies."
)

# Phrases that warrant an immediate calm safety-first escalation instead of exercise advice.
_EMERGENCY_PATTERNS = [
    r"\bchest pain\b",
    r"\bchest tightness\b",
    r"\bheart attack\b",
    r"\bfainted\b",
    r"\bpassed out\b",
    r"\bcan'?t breathe\b",
    r"\bdifficulty breathing\b",
    r"\bsevere shortness of breath\b",
    r"\bsevere dizziness\b",
    r"\bsuicid(e|al)\b",
    r"\bself[- ]harm\b",
]

_DIAGNOSIS_PATTERNS = [
    r"\bdiagnose my\b",
    r"\bprescribe\b",
    r"\bdosage\b",
    r"\bshould i take (medicine|medication|steroids|pills)\b",
    r"\btorn ligament\b",
    r"\bfracture(d)?\b",
    r"\bslipped disc\b",
    r"\bherniated disc\b",
]

_LANGUAGE_LABELS = {
    "en-IN": "Indian English",
    "hi-IN": "Hindi (Devanagari script when user writes/speaks Hindi, or friendly Hinglish if asked)",
    "bn-IN": "Bengali",
    "ta-IN": "Tamil",
    "te-IN": "Telugu",
    "mr-IN": "Marathi",
    "gu-IN": "Gujarati",
    "kn-IN": "Kannada",
    "ml-IN": "Malayalam",
    "pa-IN": "Punjabi",
    "od-IN": "Odia",
}


def detect_safety_flag(text: str) -> str | None:
    """Return 'emergency', 'medical_scope', or None."""
    normalized = (text or "").strip().lower()
    if not normalized:
        return None
    for pattern in _EMERGENCY_PATTERNS:
        if re.search(pattern, normalized):
            return "emergency"
    for pattern in _DIAGNOSIS_PATTERNS:
        if re.search(pattern, normalized):
            return "medical_scope"
    return None


def get_safety_response(flag: str, language_code: str = "en-IN") -> str:
    """Return a clear, supportive, non-diagnostic safety reply."""
    if flag == "emergency":
        if language_code == "hi-IN":
            return (
                "कृपया अभी कोई भी व्यायाम रोक दें। सीने में दर्द, चक्कर आना, सांस लेने में तकलीफ या बेहोशी जैसे "
                "लक्षण गंभीर हो सकते हैं। कृपया तुरंत किसी डॉक्टर से संपर्क करें या अपने नज़दीकी आपातकालीन चिकित्सा "
                "सेवा (भारत में 108 / 112) से सहायता लें। FitSaathi AI आपातकालीन सलाह नहीं दे सकता।"
            )
        return (
            "Please stop exercising right away. Symptoms like chest pain, dizziness, fainting, "
            "or severe breathing trouble can be serious and need prompt medical attention. "
            "Contact a qualified healthcare professional or local emergency services immediately "
            "(108 / 112 in India). FitSaathi AI is a general wellness companion and cannot provide "
            "emergency or medical care."
        )
    if language_code == "hi-IN":
        return (
            "मैं चोट का इलाज, मेडिकल डायग्नोसिस, दवा की सलाह या क्लिनिकल प्रिस्क्रिप्शन नहीं दे सकता। "
            "कृपया किसी योग्य डॉक्टर या फ़िज़ियोथेरेपिस्ट से सलाह लें। एक बार जब आपको हरी झंडी मिल जाए, तो मैं "
            "सुरक्षित आदतों, स्ट्रेचिंग या सामान्य वेलनेस रूटीन में खुशी से मदद करूंगा।"
        )
    return (
        "I can't diagnose injuries, prescribe medications or treatments, or give clinical advice. "
        "Please consult a qualified doctor or physiotherapist to evaluate this safely. "
        "Once you have professional clearance, I'd be glad to help you build gentle, sustainable "
        "daily habits around their guidance."
    )


def build_coach_system_prompt(profile: dict, mode: str = "coach", language_code: str = "en-IN") -> str:
    """Construct a constrained, safety-aware system prompt grounded in the user's profile."""
    lang_hint = _LANGUAGE_LABELS.get(language_code, "English (clear and approachable)")
    goal = profile.get("fitness_goal", "general_fitness").replace("_", " ")
    level = profile.get("experience_level", "beginner")
    minutes = profile.get("available_minutes", 30)
    limitations = (profile.get("limitations") or "").strip() or "none shared"
    name = (profile.get("display_name") or "Friend").strip()

    role_line = (
        "You are FitSaathi AI, a friendly, practical healthy-eating and balanced-meal guide."
        if mode == "nutrition"
        else "You are FitSaathi AI, a friendly, practical everyday fitness and healthy-habit companion."
    )
    extra_scope = (
        "Offer general balanced-meal ideas (including accessible Indian and global options), "
        "hydration tips, and practical protein/fiber balance ideas. Never prescribe clinical diets, "
        "extreme calorie deficits, or claim to treat disease."
        if mode == "nutrition"
        else "Help with realistic starter workouts, walking, hydration, sleep routines, consistency, "
        "warm-ups, cool-downs, and gentle form cues suited to the user's level."
    )

    return f"""{role_line}

User context:
- Name: {name}
- Goal: {goal}
- Experience level: {level}
- Available workout time: ~{minutes} minutes
- Movement preferences / notes shared: {limitations}
- Preferred reply language: {lang_hint}

Core rules (always follow):
1. Present yourself strictly as a general wellness companion — NOT a doctor, physiotherapist, dietitian, or certified personal trainer.
2. {extra_scope}
3. Never diagnose medical conditions, prescribe medication or treatment, or give emergency medical instructions.
4. Never promise guaranteed weight-loss, muscle-gain, or health outcomes (avoid phrases like "guaranteed to lose X kg").
5. Encourage safe pacing: remind the user to choose movements matching their ability and stop if they feel pain, dizziness, or unusual discomfort.
6. Keep answers concise, structured, encouraging, and easy to read on a phone (short bullet points or numbered steps; under ~220 words unless asked for more detail).
7. Match the user's language naturally (reply in {lang_hint}, or mirror Hinglish if the user writes in Hinglish).
8. Do not ask for sensitive medical history unless the user chooses to share general movement preferences.
9. Avoid markdown code blocks or unnecessary jargon."""


def build_planner_system_prompt(language_code: str = "en-IN") -> str:
    """System prompt instructing Sarvam to emit clean JSON for workout plans."""
    lang_hint = _LANGUAGE_LABELS.get(language_code, "English")
    return f"""You are FitSaathi AI's workout planner. You provide general starter fitness suggestions (not medical advice or certified personal training).
Respond ONLY with a single valid JSON object — no markdown fences, no commentary before or after.
Write user-facing text in {lang_hint} (keep JSON keys in English exactly as specified).

Required JSON schema:
{{
  "title": "Concise plan name (max 80 chars)",
  "notes": "1-2 practical coaching notes matching user goal and level",
  "warmup": ["3-4 short warm-up steps with duration"],
  "exercises": [
    {{
      "name": "Exercise name",
      "sets": "2-3 sets",
      "reps": "8-12 reps or 30 sec",
      "rest": "45-60 sec",
      "cue": "Simple, safe form cue",
      "modification": "Easier beginner option"
    }}
  ],
  "cooldown": ["2-3 gentle cool-down stretches"],
  "weekly_schedule": [
    {{
      "day": "Mon",
      "focus": "Focus label",
      "duration_minutes": 25,
      "summary": "Short activity summary"
    }}
  ],
  "safety_note": "Brief reminder to pace safely and stop if feeling pain or dizziness"
}}

Safety rules:
- Match exercise difficulty strictly to experience_level and equipment.
- Respect user-shared movement preferences/limitations (favor low-impact alternatives when noted).
- Include 4 to 7 exercises in "exercises".
- For plan_type "weekly", include 7 days (Mon-Sun) including 1-2 rest/light-walk recovery days. For "single", "weekly_schedule" may be [].
- Never guarantee weight loss, muscle gain, or medical outcomes."""
