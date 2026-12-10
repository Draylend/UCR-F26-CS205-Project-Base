"""Converts between the shapes the React app uses and the shapes of the database rows."""
from datetime import date, datetime, timezone

from .crypto import NoteCipher

# Tracker properties the app has that the database keeps together in the `settings` jsonb column
SETTINGS_KEYS = ("description", "dateLabel", "oncePerDay", "graph", "analytics", "icon", "color")


def app_date_to_iso(value: str) -> str:
    """'12/3/2026' -> '2026-12-03'. Raises ValueError for anything that is not a real calendar date."""
    parts = value.strip().split("/")
    if len(parts) != 3:
        raise ValueError("Dates must look like M/D/YYYY.")
    month, day, year = (int(p) for p in parts)  # int() rejects letters
    return date(year, month, day).isoformat()  # date() rejects 2/30/2026


def iso_to_app_date(value: str) -> str:
    """'2026-12-03' -> '12/3/2026' (no zero padding, matching the app)."""
    parsed = date.fromisoformat(value[:10])
    return f"{parsed.month}/{parsed.day}/{parsed.year}"


def to_db_timestamp(value: str | None) -> str | None:
    """Passes a client createdAt through as a UTC ISO string, or None to let the database use now()."""
    if not value:
        return None
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc).isoformat()


def to_app_timestamp(value: str | None) -> str | None:
    """Database timestamps come back like 2026-12-03T10:00:00.123456+00:00; the app uses ...Z with milliseconds."""
    if not value:
        return None
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc)
    return parsed.strftime("%Y-%m-%dT%H:%M:%S.") + f"{parsed.microsecond // 1000:03d}Z"


def _drop_none(row: dict) -> dict:
    return {key: value for key, value in row.items() if value is not None}


# ---- trackers ----

def tracker_to_row(tracker: dict) -> dict:
    settings = {key: tracker[key] for key in SETTINGS_KEYS if tracker.get(key) is not None}
    return _drop_none({
        "id": tracker["id"],
        "name": tracker["name"],
        "starter": tracker.get("starter"),
        "fields": tracker.get("fields", []),
        "settings": settings,
        "created_at": to_db_timestamp(tracker.get("createdAt")),
    })


def tracker_from_row(row: dict) -> dict:
    tracker = {
        "id": row["id"],
        "createdAt": to_app_timestamp(row.get("created_at")),
        "name": row["name"],
        "fields": row.get("fields") or [],
    }
    if row.get("starter"):
        tracker["starter"] = row["starter"]
    tracker.update({key: value for key, value in (row.get("settings") or {}).items() if key in SETTINGS_KEYS})
    return tracker


# ---- entries (the note is encrypted on the way in and decrypted on the way out) ----

def entry_to_row(entry: dict, cipher: NoteCipher) -> dict:
    return _drop_none({
        "id": entry["id"],
        "tracker_id": entry["trackerId"],
        "date": app_date_to_iso(entry["date"]),
        "values": entry.get("values", {}),
        "note": cipher.encrypt(entry.get("note") or ""),
        "created_at": to_db_timestamp(entry.get("createdAt")),
    })


def entry_from_row(row: dict, cipher: NoteCipher) -> dict:
    return {
        "id": row["id"],
        "createdAt": to_app_timestamp(row.get("created_at")),
        "trackerId": row["tracker_id"],
        "date": iso_to_app_date(row["date"]),
        "values": row.get("values") or {},
        "note": cipher.decrypt(row.get("note")),
    }


# ---- goals ----

def goal_to_row(goal: dict) -> dict:
    return _drop_none({
        "id": goal["id"],
        "tracker_id": goal["tracker"],
        "variable": goal["variable"],
        "comparator": goal["comparator"],
        "target": goal["target"],
        "created_at": to_db_timestamp(goal.get("createdAt")),
    })


def goal_from_row(row: dict) -> dict:
    return {
        "id": row["id"],
        "createdAt": to_app_timestamp(row.get("created_at")),
        "tracker": row["tracker_id"],
        "variable": row["variable"],
        "comparator": row["comparator"],
        "target": float(row["target"]) if not float(row["target"]).is_integer() else int(float(row["target"])),
    }
