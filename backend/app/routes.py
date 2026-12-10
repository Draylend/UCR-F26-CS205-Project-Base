from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response

from . import mapping
from .crypto import NoteCipher
from .db import Database
from .deps import current_user, get_cipher, get_db
from .errors import ApiError
from .models import EntryIn, GoalIn, ImportIn, TrackerIn

router = APIRouter()


def _gone() -> ApiError:
    return ApiError(404, "That item doesn't exist.")


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/me")
def me(user=Depends(current_user)):
    return {"id": user.id, "email": user.email}


# ---- everything at once (what the app loads on start) ----

@router.get("/data")
def all_data(db: Database = Depends(get_db), cipher: NoteCipher = Depends(get_cipher)):
    return {
        "trackers": [mapping.tracker_from_row(r) for r in db.select_all("trackers", {"order": "created_at.asc,id.asc"})],
        "entries": [mapping.entry_from_row(r, cipher) for r in db.select_all("entries", {"order": "date.asc,created_at.asc,id.asc"})],
        "goals": [mapping.goal_from_row(r) for r in db.select_all("goals", {"order": "created_at.asc,id.asc"})],
    }


# ---- trackers ----

@router.get("/trackers")
def list_trackers(db: Database = Depends(get_db)):
    return [mapping.tracker_from_row(r) for r in db.select_all("trackers", {"order": "created_at.asc,id.asc"})]


@router.post("/trackers", status_code=201)
def create_tracker(body: TrackerIn, db: Database = Depends(get_db)):
    return mapping.tracker_from_row(db.insert("trackers", mapping.tracker_to_row(body.to_app())))


@router.put("/trackers/{tracker_id}")
def update_tracker(tracker_id: UUID, body: TrackerIn, db: Database = Depends(get_db)):
    if body.id != tracker_id:
        raise ApiError(400, "The id in the URL and in the body must match.")
    row = mapping.tracker_to_row(body.to_app())
    row.pop("id")
    row.pop("created_at", None)  # when something was created never changes
    row.setdefault("settings", {})
    saved = db.update("trackers", str(tracker_id), row)
    if not saved:
        raise _gone()
    return mapping.tracker_from_row(saved)


@router.delete("/trackers/{tracker_id}", status_code=204)
def delete_tracker(tracker_id: UUID, db: Database = Depends(get_db)):
    if not db.delete("trackers", str(tracker_id)):  # entries and goals go with it (ON DELETE CASCADE)
        raise _gone()
    return Response(status_code=204)


# ---- entries ----

@router.get("/entries")
def list_entries(
    tracker_id: UUID | None = None,
    start: str | None = Query(default=None, description="M/D/YYYY, inclusive"),
    end: str | None = Query(default=None, description="M/D/YYYY, inclusive"),
    db: Database = Depends(get_db),
    cipher: NoteCipher = Depends(get_cipher),
):
    params: dict = {"order": "date.asc,created_at.asc,id.asc"}
    if tracker_id:
        params["tracker_id"] = f"eq.{tracker_id}"
    try:
        conditions = []
        if start:
            conditions.append(("date", f"gte.{mapping.app_date_to_iso(start)}"))
        if end:
            conditions.append(("date", f"lte.{mapping.app_date_to_iso(end)}"))
    except ValueError as error:
        raise ApiError(422, "start and end must look like M/D/YYYY.") from error
    if len(conditions) == 1:
        params[conditions[0][0]] = conditions[0][1]
    elif conditions:
        params["and"] = "(" + ",".join(f"{k}.{v}" for k, v in conditions) + ")"
    return [mapping.entry_from_row(r, cipher) for r in db.select_all("entries", params)]


@router.post("/entries", status_code=201)
def create_entry(body: EntryIn, db: Database = Depends(get_db), cipher: NoteCipher = Depends(get_cipher)):
    return mapping.entry_from_row(db.insert("entries", mapping.entry_to_row(body.to_app(), cipher)), cipher)


@router.put("/entries/{entry_id}")
def update_entry(entry_id: UUID, body: EntryIn, db: Database = Depends(get_db), cipher: NoteCipher = Depends(get_cipher)):
    if body.id != entry_id:
        raise ApiError(400, "The id in the URL and in the body must match.")
    row = mapping.entry_to_row(body.to_app(), cipher)
    row.pop("id")
    row.pop("created_at", None)
    saved = db.update("entries", str(entry_id), row)
    if not saved:
        raise _gone()
    return mapping.entry_from_row(saved, cipher)


@router.delete("/entries/{entry_id}", status_code=204)
def delete_entry(entry_id: UUID, db: Database = Depends(get_db)):
    if not db.delete("entries", str(entry_id)):
        raise _gone()
    return Response(status_code=204)


# ---- goals ----

@router.get("/goals")
def list_goals(db: Database = Depends(get_db)):
    return [mapping.goal_from_row(r) for r in db.select_all("goals", {"order": "created_at.asc,id.asc"})]


@router.post("/goals", status_code=201)
def create_goal(body: GoalIn, db: Database = Depends(get_db)):
    return mapping.goal_from_row(db.insert("goals", mapping.goal_to_row(body.to_app())))


@router.put("/goals/{goal_id}")
def update_goal(goal_id: UUID, body: GoalIn, db: Database = Depends(get_db)):
    if body.id != goal_id:
        raise ApiError(400, "The id in the URL and in the body must match.")
    row = mapping.goal_to_row(body.to_app())
    row.pop("id")
    row.pop("created_at", None)
    saved = db.update("goals", str(goal_id), row)
    if not saved:
        raise _gone()
    return mapping.goal_from_row(saved)


@router.delete("/goals/{goal_id}", status_code=204)
def delete_goal(goal_id: UUID, db: Database = Depends(get_db)):
    if not db.delete("goals", str(goal_id)):
        raise _gone()
    return Response(status_code=204)


# ---- import: moves data from the browser (or a JSON backup) into the cloud ----

@router.post("/import")
def import_data(body: ImportIn, db: Database = Depends(get_db), cipher: NoteCipher = Depends(get_cipher)):
    """Saves trackers, then entries, then goals (the order the foreign keys need). Rows that already exist are
    updated rather than duplicated, so if it stops halfway you can simply run it again."""
    tracker_ids = {str(t.id) for t in body.trackers}
    for entry in body.entries:
        if str(entry.trackerId) not in tracker_ids:
            raise ApiError(422, "An entry refers to a tracker that is not in this import.")
    for goal in body.goals:
        if str(goal.tracker) not in tracker_ids:
            raise ApiError(422, "A goal refers to a tracker that is not in this import.")
    return {
        "trackers": db.upsert_many("trackers", [mapping.tracker_to_row(t.to_app()) for t in body.trackers]),
        "entries": db.upsert_many("entries", [mapping.entry_to_row(e.to_app(), cipher) for e in body.entries]),
        "goals": db.upsert_many("goals", [mapping.goal_to_row(g.to_app()) for g in body.goals]),
    }
