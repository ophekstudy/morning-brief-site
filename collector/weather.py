"""Weather source for the morning brief."""

from __future__ import annotations

from typing import Any

from .http import get_json

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
JERUSALEM_LATITUDE = 31.77
JERUSALEM_LONGITUDE = 35.21


def fetch_weather() -> dict[str, Any]:
    """Fetch current and daily temperatures for Jerusalem from Open-Meteo."""

    data = get_json(
        OPEN_METEO_URL,
        params={
            "latitude": JERUSALEM_LATITUDE,
            "longitude": JERUSALEM_LONGITUDE,
            "current": "temperature_2m",
            "daily": "temperature_2m_max,temperature_2m_min",
            "timezone": "auto",
            "forecast_days": 1,
        },
    )

    current = data.get("current", {})
    daily = data.get("daily", {})
    highs = daily.get("temperature_2m_max") or []
    lows = daily.get("temperature_2m_min") or []

    return {
        "now": current.get("temperature_2m"),
        "high": highs[0] if highs else None,
        "low": lows[0] if lows else None,
    }
