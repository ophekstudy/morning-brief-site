"""Validation for morning brief entries.

The canonical shape is defined in schema/brief.schema.json. This module reads that
schema and refuses entries that do not match it.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator

SCHEMA_PATH = Path(__file__).resolve().parents[1] / "schema" / "brief.schema.json"


def load_brief_schema() -> dict[str, Any]:
    """Load the canonical brief entry schema from disk."""
    with SCHEMA_PATH.open("r", encoding="utf-8") as schema_file:
        return json.load(schema_file)


def validate_entry(entry: object) -> None:
    """Validate a brief entry against schema/brief.schema.json.

    Raises jsonschema.ValidationError when the entry does not match the schema.
    Raises jsonschema.SchemaError when the schema itself is invalid.
    """
    schema = load_brief_schema()
    Draft202012Validator(schema).validate(entry)
