"""Collector tests with fake responses and no network."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
import requests

import collector.collect as collect
import collector.http as http
from collector.entry import validate_entry
from collector.weather import fetch_weather


class FakeResponse:
    def __init__(self, payload: Any, status_code: int = 200):
        self._payload = payload
        self.status_code = status_code

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            error = requests.HTTPError(f"HTTP {self.status_code}")
            error.response = self
            raise error

    def json(self) -> Any:
        return self._payload


def test_source_answers(monkeypatch: pytest.MonkeyPatch) -> None:
    """A source that answers returns its parsed data."""

    def fake_get_json(url: str, *, params: dict[str, Any] | None = None, headers: dict[str, str] | None = None) -> Any:
        assert "open-meteo" in url
        assert params == {
            "latitude": 31.77,
            "longitude": 35.21,
            "current": "temperature_2m",
            "daily": "temperature_2m_max,temperature_2m_min",
            "timezone": "auto",
            "forecast_days": 1,
        }
        return {
            "current": {"temperature_2m": 22.5},
            "daily": {"temperature_2m_max": [28.0], "temperature_2m_min": [18.5]},
        }

    monkeypatch.setattr("collector.weather.get_json", fake_get_json)

    assert fetch_weather() == {"now": 22.5, "high": 28.0, "low": 18.5}


def test_timeout_then_success(monkeypatch: pytest.MonkeyPatch) -> None:
    """A timeout followed by a try that succeeds returns the response."""

    calls: list[dict[str, Any]] = []
    sleeps: list[float] = []

    def fake_request(method: str, url: str, **kwargs: Any) -> FakeResponse:
        calls.append({"method": method, "url": url, **kwargs})
        if len(calls) == 1:
            raise requests.Timeout("timed out")
        return FakeResponse({"ok": True})

    monkeypatch.setattr(http.requests, "request", fake_request)
    monkeypatch.setattr(http.time, "sleep", lambda seconds: sleeps.append(seconds))

    result = http.get_json("https://example.test/data", params={"q": "1"})

    assert result == {"ok": True}
    assert len(calls) == 2
    assert sleeps == [1]


def test_source_fails_three_times_and_ends_up_in_failed_parts(monkeypatch: pytest.MonkeyPatch) -> None:
    """A source that fails three times is recorded in failed_parts."""

    calls = 0
    sleeps: list[float] = []

    def fake_request(method: str, url: str, **kwargs: Any) -> FakeResponse:
        nonlocal calls
        calls += 1
        raise requests.Timeout(f"timed out {calls}")

    monkeypatch.setattr(http.requests, "request", fake_request)
    monkeypatch.setattr(http.time, "sleep", lambda seconds: sleeps.append(seconds))
    monkeypatch.setattr(http, "MAX_TRIES", 3)
    monkeypatch.setattr(http, "RETRY_WAITS_SECONDS", [1, 2])

    monkeypatch.setattr(collect, "fetch_rates", lambda: {"dollar": 3.5, "euro": 3.8})
    monkeypatch.setattr(collect, "fetch_uv_release", lambda: {"version": "0.1.0", "date": "2026-11-29"})
    monkeypatch.setattr(collect, "fetch_summary", lambda entry: {"summary": "s", "tip": "t"})

    entry = collect.build_entry(entry_date="2026-11-29")

    assert calls == 3
    assert sleeps == [1, 2]
    assert entry["weather"] == collect.WEATHER_DEFAULT
    assert "weather" in entry["failed_parts"]


def test_collect_run_twice_on_one_day(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Collect run twice on one day replaces that day's entry."""

    data_path = tmp_path / "briefs.json"
    data_path.write_text("[]\n", encoding="utf-8")
    monkeypatch.setattr(collect, "DATA_PATH", data_path)
    real_load = collect.load_briefs
    real_save = collect.save_briefs
    monkeypatch.setattr(collect, "load_briefs", lambda path=data_path: real_load(path))
    monkeypatch.setattr(collect, "save_briefs", lambda briefs, path=data_path: real_save(briefs, path))

    weather_values = [
        {"now": 10.0, "high": 20.0, "low": 5.0},
        {"now": 11.0, "high": 21.0, "low": 6.0},
    ]
    rates_values = [
        {"dollar": 3.1, "euro": 3.4},
        {"dollar": 3.2, "euro": 3.5},
    ]

    def weather() -> dict[str, Any]:
        return weather_values.pop(0)

    def rates() -> dict[str, Any]:
        return rates_values.pop(0)

    monkeypatch.setattr(collect, "fetch_weather", weather)
    monkeypatch.setattr(collect, "fetch_rates", rates)
    monkeypatch.setattr(collect, "fetch_uv_release", lambda: {"version": "0.1.0", "date": "2026-11-29"})
    monkeypatch.setattr(collect, "fetch_summary", lambda entry: {"summary": "ok", "tip": "tip"})

    class FixedDate:
        @classmethod
        def today(cls) -> "FixedDate":
            return cls()

        def isoformat(self) -> str:
            return "2026-11-29"

    monkeypatch.setattr(collect, "date", FixedDate)
    collect.main(["--no-ai"])
    collect.main(["--no-ai"])

    saved = json.loads(data_path.read_text(encoding="utf-8"))
    assert len(saved) == 1
    assert saved[0]["date"] == "2026-11-29"
    assert saved[0]["weather"] == {"now": 11.0, "high": 21.0, "low": 6.0}
    assert saved[0]["rates"] == {"dollar": 3.2, "euro": 3.5}
    assert saved[0]["failed_parts"] == ["summary"]


def test_contract_entry_written_from_real_build(monkeypatch: pytest.MonkeyPatch) -> None:
    """Real build with fake HTTP produces schema-valid fixture for the web."""

    sleeps: list[float] = []

    def fake_request(method: str, url: str, **kwargs: Any) -> FakeResponse:
        if "open-meteo.com" in url:
            return FakeResponse(
                {
                    "current": {"temperature_2m": 22.5},
                    "daily": {
                        "temperature_2m_max": [28.0],
                        "temperature_2m_min": [18.5],
                    },
                }
            )
        if "frankfurter.dev" in url:
            symbol = (kwargs.get("params") or {}).get("symbols")
            rates = {"ILS": 3.5 if symbol == "ILS" and (kwargs.get("params") or {}).get("base") == "USD" else 3.8}
            if (kwargs.get("params") or {}).get("base") == "USD":
                rates = {"ILS": 3.5}
            elif (kwargs.get("params") or {}).get("base") == "EUR":
                rates = {"ILS": 3.8}
            return FakeResponse({"rates": rates})
        if "api.github.com" in url:
            return FakeResponse({"tag_name": "0.1.0", "published_at": "2026-11-29T10:00:00Z"})
        if "generativelanguage.googleapis.com" in url:
            text = json.dumps({"summary": "סיכום בדיקה.", "tip": "טיפ בדיקה."}, ensure_ascii=False)
            return FakeResponse({"candidates": [{"content": {"parts": [{"text": text}]}}]})
        raise AssertionError(f"Unexpected HTTP call: {method} {url}")

    monkeypatch.setattr(http.requests, "request", fake_request)
    monkeypatch.setattr(http.time, "sleep", lambda seconds: sleeps.append(seconds))
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")

    entry = collect.build_entry(entry_date="2026-11-29")

    validate_entry(entry)

    fixture_path = Path(__file__).resolve().parents[2] / "web" / "src" / "test" / "fixtures" / "contract-entry.json"
    fixture_path.parent.mkdir(parents=True, exist_ok=True)
    fixture_path.write_text(json.dumps([entry], indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    assert fixture_path.exists()
    loaded = json.loads(fixture_path.read_text(encoding="utf-8"))
    assert loaded == [entry]
    assert sleeps == []
