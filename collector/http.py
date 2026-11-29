"""Shared HTTP helper for collector source modules."""

from __future__ import annotations

import time
from typing import Any

import requests

TIMEOUT_SECONDS = 10
MAX_TRIES = 4  # initial attempt + up to 3 retries
RETRY_WAITS_SECONDS = [1, 2, 4]
RETRY_STATUS_CODES = {429, 500, 502, 503, 504}


def _request_json(
    method: str,
    url: str,
    *,
    params: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
    json_body: dict[str, Any] | None = None,
) -> Any:
    """Send an HTTP request and return decoded JSON.

    Uses a 10-second timeout, raises for HTTP error statuses, and retries up to
    3 tries total with waits of 1, 2, and 4 seconds after timeouts, connection
    errors, 429 responses, and 5xx responses.
    """

    last_error: Exception | None = None

    for attempt in range(MAX_TRIES):
        try:
            response = requests.request(
                method,
                url,
                params=params,
                headers=headers,
                json=json_body,
                timeout=TIMEOUT_SECONDS,
            )
            if response.status_code in RETRY_STATUS_CODES:
                response.raise_for_status()
            response.raise_for_status()
            return response.json()
        except requests.HTTPError as error:
            last_error = error
            status_code = error.response.status_code if error.response is not None else None
            if status_code not in RETRY_STATUS_CODES or attempt == MAX_TRIES - 1:
                raise
        except (requests.Timeout, requests.ConnectionError) as error:
            last_error = error
            if attempt == MAX_TRIES - 1:
                raise

        time.sleep(RETRY_WAITS_SECONDS[attempt])

    if last_error is not None:
        raise last_error
    raise RuntimeError("HTTP request failed without an exception")


def get_json(url: str, *, params: dict[str, Any] | None = None, headers: dict[str, str] | None = None) -> Any:
    """GET a URL and return decoded JSON."""

    return _request_json("GET", url, params=params, headers=headers)


def post_json(
    url: str,
    *,
    params: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
    json_body: dict[str, Any] | None = None,
) -> Any:
    """POST JSON to a URL and return decoded JSON."""

    return _request_json("POST", url, params=params, headers=headers, json_body=json_body)
