"""Latest uv release source for the morning brief."""

from __future__ import annotations

from typing import Any

from .http import get_json

GITHUB_LATEST_RELEASE_URL = "https://api.github.com/repos/astral-sh/uv/releases/latest"


def fetch_uv_release() -> dict[str, Any]:
    """Fetch the latest astral-sh/uv release from the GitHub API."""

    data = get_json(
        GITHUB_LATEST_RELEASE_URL,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": "morning-brief",
        },
    )

    published_at = data.get("published_at")
    release_date = published_at[:10] if isinstance(published_at, str) and len(published_at) >= 10 else None

    return {
        "version": data.get("tag_name"),
        "date": release_date,
    }
