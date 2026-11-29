"""AI summary generation for morning brief entries."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from .http import post_json

GEMINI_DEFAULT_MODEL = "gemini-3.1-flash-lite"
GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
ENV_PATH = Path(__file__).resolve().parents[1] / ".env"

RESPONSE_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {
            "type": "string",
            "description": "Two short sentences in Hebrew summarizing the day's brief.",
        },
        "tip": {
            "type": "string",
            "description": "One short sentence in Hebrew with a practical tip for the day.",
        },
    },
    "required": ["summary", "tip"],
}


def _parse_env_file(path: Path = ENV_PATH) -> dict[str, str]:
    """Parse a simple .env file into key/value pairs."""
    values: dict[str, str] = {}
    if not path.exists():
        return values

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].strip()
        if "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if not key:
            continue
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
            value = value[1:-1]
        values[key] = value
    return values


def _get_config() -> tuple[str, str]:
    """Return (api_key, model) from environment or .env."""
    env_file = _parse_env_file()
    api_key = os.environ.get("GEMINI_API_KEY") or env_file.get("GEMINI_API_KEY") or ""
    model = os.environ.get("GEMINI_MODEL") or env_file.get("GEMINI_MODEL") or GEMINI_DEFAULT_MODEL
    return api_key.strip(), (model.strip() or GEMINI_DEFAULT_MODEL)


def _format_value(value: Any) -> str:
    if value is None:
        return "missing"
    return str(value)


def _build_prompt(entry: dict[str, Any]) -> str:
    weather = entry.get("weather") or {}
    rates = entry.get("rates") or {}
    uv_release = entry.get("uv_release") or {}
    failed_parts = entry.get("failed_parts") or []

    return f"""You are the writer of a short daily morning brief.

I will give you the day's numbers for one brief entry. Your job is to write a concise summary in Hebrew based only on the data I provide.

Data for {entry.get("date", "unknown date")}:
- Weather now (C): {_format_value(weather.get("now"))}
- Weather high (C): {_format_value(weather.get("high"))}
- Weather low (C): {_format_value(weather.get("low"))}
- USD/ILS rate: {_format_value(rates.get("dollar"))}
- EUR/ILS rate: {_format_value(rates.get("euro"))}
- Latest uv version: {_format_value(uv_release.get("version"))}
- Latest uv release date: {_format_value(uv_release.get("date"))}
- Failed parts: {", ".join(failed_parts) if failed_parts else "none"}

Return the answer in this exact JSON format:
{{
  "summary": "two short sentences in Hebrew",
  "tip": "one short sentence in Hebrew"
}}

Example:
{{
  "summary": "היום צפוי מזג אוויר נעים עם טמפרטורה של 22 מעלות. שער הדולר עומד על 3.50 שקלים ואין שינוי בגרסת uv.",
  "tip": "כדאי לקחת בקבוק מים אם אתם יוצאים בשעות החמות."
}}

Important rules:
- "summary" must be exactly two short sentences in Hebrew.
- "tip" must be exactly one short sentence in Hebrew.
- Use only the data provided above.
- If a number is missing, say clearly that it is missing. Never make up a number or a fact.
- Keep the text clear and factual."""


def fetch_summary(entry: dict[str, Any]) -> dict[str, str]:
    """Generate an AI summary and tip for a brief entry.

    Raises RuntimeError or ValueError when the API key is missing, the model
    does not answer, or the response is not in the expected format.
    """
    api_key, model = _get_config()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is missing")

    url = GEMINI_ENDPOINT.format(model=model)
    body = {
        "contents": [{"parts": [{"text": _build_prompt(entry)}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "responseSchema": RESPONSE_SCHEMA,
        },
    }

    response = post_json(
        url,
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        },
        json_body=body,
    )

    candidates = response.get("candidates") or []
    if not candidates:
        raise ValueError("Gemini response missing candidates")

    content = candidates[0].get("content") or {}
    parts = content.get("parts") or []
    text = None
    for part in parts:
        if isinstance(part, dict) and isinstance(part.get("text"), str):
            text = part["text"]
            break
    if text is None:
        raise ValueError("Gemini response missing text")

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as error:
        raise ValueError("Gemini response was not valid JSON") from error

    if not isinstance(parsed, dict):
        raise ValueError("Gemini response JSON must be an object")

    summary = parsed.get("summary")
    tip = parsed.get("tip")
    if not isinstance(summary, str) or not summary.strip():
        raise ValueError("Gemini response missing summary")
    if not isinstance(tip, str) or not tip.strip():
        raise ValueError("Gemini response missing tip")

    return {"summary": summary.strip(), "tip": tip.strip()}
