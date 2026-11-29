"""Build morning brief entries from collector sources."""

from __future__ import annotations

import argparse
import json
from datetime import date
from pathlib import Path
from typing import Any, Callable

from .entry import validate_entry
from .rates import fetch_rates
from .summary import fetch_summary
from .uv_release import fetch_uv_release
from .weather import fetch_weather

DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "briefs.json"
MAX_DAYS = 30

WEATHER_DEFAULT = {"now": None, "high": None, "low": None}
RATES_DEFAULT = {"dollar": None, "euro": None}
UV_RELEASE_DEFAULT = {"version": None, "date": None}


def _collect_part(name: str, fetcher: Callable[[], dict[str, Any]], default: dict[str, Any], failed_parts: list[str]) -> dict[str, Any]:
    try:
        return fetcher()
    except Exception:
        failed_parts.append(name)
        return dict(default)


def build_entry(entry_date: str | None = None, *, no_ai: bool = False) -> dict[str, Any]:
    """Collect all brief parts and return a schema-shaped entry.

    A source that fails does not stop the others. Its part falls back to null
    values and its name is added to failed_parts.
    """

    failed_parts: list[str] = []

    weather = _collect_part("weather", fetch_weather, WEATHER_DEFAULT, failed_parts)
    rates = _collect_part("rates", fetch_rates, RATES_DEFAULT, failed_parts)
    uv_release = _collect_part("uv_release", fetch_uv_release, UV_RELEASE_DEFAULT, failed_parts)

    entry: dict[str, Any] = {
        "date": entry_date or date.today().isoformat(),
        "weather": weather,
        "rates": rates,
        "uv_release": uv_release,
        "failed_parts": failed_parts,
    }

    if no_ai:
        failed_parts.append("summary")
    else:
        try:
            ai = fetch_summary(entry)
        except Exception:
            failed_parts.append("summary")
        else:
            entry["summary"] = ai["summary"]
            entry["tip"] = ai["tip"]

    return entry


def load_briefs(path: Path = DATA_PATH) -> list[dict[str, Any]]:
    """Load brief entries from the data file."""
    with path.open("r", encoding="utf-8") as file:
        data = json.load(file)
    if not isinstance(data, list):
        raise ValueError("Brief data must be a JSON array")
    return data


def save_briefs(briefs: list[dict[str, Any]], path: Path = DATA_PATH) -> None:
    """Write brief entries to the data file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as file:
        json.dump(briefs, file, indent=2, ensure_ascii=False)
        file.write("\n")


def upsert_entry(entry: dict[str, Any], briefs: list[dict[str, Any]], max_days: int = MAX_DAYS) -> list[dict[str, Any]]:
    """Replace an existing same-date entry or add a new one, keeping newest days."""
    entry_date = entry.get("date")
    updated = [existing for existing in briefs if existing.get("date") != entry_date]
    updated.append(entry)
    updated.sort(key=lambda item: item.get("date", ""), reverse=True)
    return updated[:max_days]


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build the daily morning brief.")
    parser.add_argument("--no-ai", action="store_true", help="Skip AI summary generation")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> None:
    """Build today's brief, validate it, and upsert it into data/briefs.json."""
    args = _parse_args(argv)
    entry = build_entry(no_ai=args.no_ai)
    validate_entry(entry)
    briefs = load_briefs()
    briefs = upsert_entry(entry, briefs)
    save_briefs(briefs)


if __name__ == "__main__":
    main()
