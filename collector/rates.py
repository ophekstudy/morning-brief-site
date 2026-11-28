"""Exchange-rate source for the morning brief."""

from __future__ import annotations

from typing import Any

from .http import get_json

FRANKFURTER_URL = "https://api.frankfurter.dev/v1/latest"


def _fetch_rate(base: str, symbol: str) -> float:
    data = get_json(FRANKFURTER_URL, params={"base": base, "symbols": symbol})
    rates = data.get("rates", {})
    value = rates.get(symbol)
    if value is None:
        raise ValueError(f"Missing {symbol} rate for base {base}")
    return float(value)


def fetch_rates() -> dict[str, Any]:
    """Fetch USD and EUR rates in ILS from Frankfurter."""

    return {
        "dollar": _fetch_rate("USD", "ILS"),
        "euro": _fetch_rate("EUR", "ILS"),
    }
