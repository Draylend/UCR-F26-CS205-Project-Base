"""What the API accepts. Anything that does not match is rejected with a 422 before it gets near the database."""
import json
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .mapping import app_date_to_iso

MAX_NOTE = 10_000
MAX_JSON_BYTES = 100_000  # fields / values / settings are small; this stops someone stuffing megabytes in them


def _check_size(value: Any, label: str):
    if len(json.dumps(value, separators=(",", ":"))) > MAX_JSON_BYTES:
        raise ValueError(f"{label} is too large.")
    return value


class _Base(BaseModel):
    model_config = ConfigDict(extra="ignore")  # unknown properties from newer app versions are dropped, not stored


class TrackerIn(_Base):
    id: UUID
    createdAt: str | None = None
    name: str = Field(min_length=1, max_length=100)
    starter: str | None = Field(default=None, max_length=50)
    description: str | None = Field(default=None, max_length=1000)
    icon: str | None = Field(default=None, max_length=16)
    color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    dateLabel: str | None = Field(default=None, max_length=100)
    oncePerDay: bool | None = None
    fields: list[dict[str, Any]] = Field(default_factory=list, max_length=100)
    graph: dict[str, Any] | None = None
    analytics: dict[str, Any] | None = None

    @field_validator("fields", "graph", "analytics")
    @classmethod
    def _small(cls, value):
        return _check_size(value, "That tracker setting")

    def to_app(self) -> dict:
        data = self.model_dump(mode="json", exclude_none=True)
        data["id"] = str(self.id)
        return data


class EntryIn(_Base):
    id: UUID
    createdAt: str | None = None
    trackerId: UUID
    date: str
    values: dict[str, Any] = Field(default_factory=dict)
    note: str = Field(default="", max_length=MAX_NOTE)

    @field_validator("date")
    @classmethod
    def _date(cls, value):
        app_date_to_iso(value)  # raises ValueError -> 422 with a clear message
        return value

    @field_validator("values")
    @classmethod
    def _small(cls, value):
        return _check_size(value, "That entry")

    def to_app(self) -> dict:
        data = self.model_dump(mode="json")
        data["id"], data["trackerId"] = str(self.id), str(self.trackerId)
        return data


class GoalIn(_Base):
    id: UUID
    createdAt: str | None = None
    tracker: UUID
    variable: str = Field(min_length=1, max_length=200)
    comparator: Literal["atLeast", "atMost"]
    target: float = Field(ge=0, le=1e9, allow_inf_nan=False)  # goals can't be negative

    def to_app(self) -> dict:
        data = self.model_dump(mode="json")
        data["id"], data["tracker"] = str(self.id), str(self.tracker)
        return data


class ImportIn(_Base):
    trackers: list[TrackerIn] = Field(default_factory=list, max_length=200)
    entries: list[EntryIn] = Field(default_factory=list, max_length=50_000)
    goals: list[GoalIn] = Field(default_factory=list, max_length=1_000)
