"""End-to-end API tests using FastAPI's TestClient with a fake in-memory database and a fake login check.

These need `pip install -r requirements-dev.txt` (fastapi + httpx). They are skipped if fastapi is missing.
"""
import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")

from cryptography.fernet import Fernet  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.auth import AuthError, User  # noqa: E402
from app.config import load_settings  # noqa: E402
from app.errors import ApiError  # noqa: E402
from app.main import create_app  # noqa: E402

T, E, G = "11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"
T2 = "44444444-4444-4444-8444-444444444444"
KEY = Fernet.generate_key().decode()


class FakeDb:
    """Rows are shared in `store`, tagged with an owner, and each user only sees their own, like row-level security."""

    def __init__(self, store, user):
        self.store, self.user = store, user

    def _mine(self, table):
        return [r for r in self.store.setdefault(table, []) if r["user_id"] == self.user]

    def select_all(self, table, params=None):
        rows = [{k: v for k, v in r.items() if k != "user_id"} for r in self._mine(table)]
        if params and "tracker_id" in params:
            rows = [r for r in rows if r["tracker_id"] == params["tracker_id"][3:]]
        if table == "entries" and params:
            if "date" in params:
                op, val = params["date"].split(".", 1)
                rows = [r for r in rows if (r["date"] >= val if op == "gte" else r["date"] <= val)]
            if "and" in params:
                inner = params["and"].strip("()").split(",")
                for cond in inner:
                    _, op, val = cond.split(".", 2)
                    rows = [r for r in rows if (r["date"] >= val if op == "gte" else r["date"] <= val)]
        return rows

    def _check_fk(self, table, row):
        if table in ("entries", "goals") and row["tracker_id"] not in {t["id"] for t in self._mine("trackers")}:
            raise ApiError(409, "That refers to a tracker that does not exist.")

    def insert(self, table, row):
        self._check_fk(table, row)
        if any(r["id"] == row["id"] for r in self.store.setdefault(table, [])):
            raise ApiError(409, "That already exists.")
        full = {"created_at": "2026-12-01T00:00:00+00:00", **row, "user_id": self.user}
        self.store[table].append(full)
        return {k: v for k, v in full.items() if k != "user_id"}

    def update(self, table, row_id, changes):
        for r in self._mine(table):
            if r["id"] == row_id:
                r.update(changes)
                return {k: v for k, v in r.items() if k != "user_id"}
        return None

    def delete(self, table, row_id):
        before = len(self._mine(table))
        self.store[table] = [r for r in self.store[table] if not (r["id"] == row_id and r["user_id"] == self.user)]
        if table == "trackers":  # cascade
            for child in ("entries", "goals"):
                self.store[child] = [r for r in self.store.get(child, []) if r["tracker_id"] != row_id]
        return len(self._mine(table)) < before

    def upsert_many(self, table, rows):
        for row in rows:
            existing = [r for r in self._mine(table) if r["id"] == row["id"]]
            if existing:
                existing[0].update(row)
            else:
                self.store.setdefault(table, []).append({"created_at": "2026-12-01T00:00:00+00:00", **row, "user_id": self.user})
        return len(rows)


@pytest.fixture
def setup():
    store = {}
    settings = load_settings({"SUPABASE_URL": "https://abc.supabase.co", "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_x",
                              "NOTES_ENCRYPTION_KEYS": KEY})

    def resolver(token):
        return None

    app = create_app(settings, key_resolver=resolver, db_factory=lambda user: FakeDb(store, user.id))
    # replace the verifier: tokens look like "token-<user>"
    class V:
        def verify(self, token):
            if not token.startswith("token-"):
                raise AuthError("Your session is not valid or has expired. Please log in again.")
            return User(id=token[6:], email=f"{token[6:]}@x.co", token=token)

    app.state.verifier = V()
    return TestClient(app, raise_server_exceptions=False), store


def hdr(user="alice"):
    return {"Authorization": f"Bearer token-{user}"}


TRACKER = {"id": T, "createdAt": "2026-11-01T08:00:00.000Z", "name": "Sleep", "fields": [{"id": 1, "label": "Hours", "type": "number"}],
           "oncePerDay": True}
ENTRY = {"id": E, "trackerId": T, "date": "11/28/2026", "values": {"1": 7}, "note": "slept badly", "createdAt": "2026-11-28T12:00:00.000Z"}
GOAL = {"id": G, "tracker": T, "variable": f"{T}.1", "comparator": "atLeast", "target": 7}


def test_health_is_open_everything_else_needs_login(setup):
    client, _ = setup
    assert client.get("/health").status_code == 200
    for path in ("/me", "/data", "/trackers", "/entries", "/goals"):
        assert client.get(path).status_code == 401
        assert client.get(path, headers={"Authorization": "Bearer nonsense"}).status_code == 401
    assert client.get("/me", headers=hdr()).json() == {"id": "alice", "email": "alice@x.co"}


def test_crud_roundtrip_and_note_is_encrypted_at_rest(setup):
    client, store = setup
    assert client.post("/trackers", json=TRACKER, headers=hdr()).status_code == 201
    created = client.post("/entries", json=ENTRY, headers=hdr())
    assert created.status_code == 201 and created.json()["note"] == "slept badly"
    assert "slept badly" not in store["entries"][0]["note"]  # ciphertext in the database
    assert client.post("/goals", json=GOAL, headers=hdr()).status_code == 201

    data = client.get("/data", headers=hdr()).json()
    assert data["trackers"][0]["name"] == "Sleep" and data["trackers"][0]["oncePerDay"] is True
    assert data["entries"][0]["date"] == "11/28/2026" and data["entries"][0]["note"] == "slept badly"
    assert data["goals"][0]["target"] == 7

    changed = {**ENTRY, "values": {"1": 8}, "note": "better"}
    assert client.put(f"/entries/{E}", json=changed, headers=hdr()).json()["values"] == {"1": 8}
    assert client.delete(f"/entries/{E}", headers=hdr()).status_code == 204
    assert client.delete(f"/entries/{E}", headers=hdr()).status_code == 404


def test_users_cannot_see_or_touch_each_others_data(setup):
    client, _ = setup
    client.post("/trackers", json=TRACKER, headers=hdr("alice"))
    assert client.get("/trackers", headers=hdr("bob")).json() == []
    assert client.put(f"/trackers/{T}", json=TRACKER, headers=hdr("bob")).status_code == 404
    assert client.delete(f"/trackers/{T}", headers=hdr("bob")).status_code == 404
    assert client.post("/entries", json=ENTRY, headers=hdr("bob")).status_code == 409  # alice's tracker is not bob's
    assert len(client.get("/trackers", headers=hdr("alice")).json()) == 1


def test_validation(setup):
    client, _ = setup
    client.post("/trackers", json=TRACKER, headers=hdr())
    assert client.post("/entries", json={**ENTRY, "date": "2/30/2026"}, headers=hdr()).status_code == 422
    assert client.post("/entries", json={**ENTRY, "id": "nope"}, headers=hdr()).status_code == 422
    assert client.post("/goals", json={**GOAL, "target": -3}, headers=hdr()).status_code == 422
    assert client.put(f"/trackers/{T2}", json=TRACKER, headers=hdr()).status_code == 400  # id mismatch
    assert client.get("/entries?start=banana", headers=hdr()).status_code == 422


def test_deleting_a_tracker_removes_its_entries_and_goals(setup):
    client, _ = setup
    client.post("/trackers", json=TRACKER, headers=hdr())
    client.post("/entries", json=ENTRY, headers=hdr())
    client.post("/goals", json=GOAL, headers=hdr())
    assert client.delete(f"/trackers/{T}", headers=hdr()).status_code == 204
    data = client.get("/data", headers=hdr()).json()
    assert data == {"trackers": [], "entries": [], "goals": []}


def test_entry_filters(setup):
    client, _ = setup
    client.post("/trackers", json=TRACKER, headers=hdr())
    for n, day in enumerate(["11/1/2026", "11/15/2026", "11/30/2026"]):
        client.post("/entries", json={**ENTRY, "id": f"2222222{n}-2222-4222-8222-222222222222", "date": day}, headers=hdr())
    got = client.get("/entries?start=11/10/2026&end=11/20/2026", headers=hdr()).json()
    assert [e["date"] for e in got] == ["11/15/2026"]
    assert len(client.get("/entries?start=11/10/2026", headers=hdr()).json()) == 2


def test_import_is_repeatable_and_rejects_dangling_links(setup):
    client, store = setup
    payload = {"trackers": [TRACKER], "entries": [ENTRY], "goals": [GOAL]}
    assert client.post("/import", json=payload, headers=hdr()).json() == {"trackers": 1, "entries": 1, "goals": 1}
    assert client.post("/import", json=payload, headers=hdr()).status_code == 200
    assert len(store["trackers"]) == 1 and len(store["entries"]) == 1
    assert "slept badly" not in store["entries"][0]["note"]
    bad = {"trackers": [], "entries": [ENTRY], "goals": []}
    assert client.post("/import", json=bad, headers=hdr()).status_code == 422


def test_unexpected_errors_do_not_leak_details(setup):
    client, store = setup
    store["trackers"] = [{"id": T, "user_id": "alice", "name": None}]  # corrupt row -> KeyError/TypeError inside
    store["trackers"][0].pop("name")
    r = client.get("/trackers", headers=hdr())
    assert r.status_code == 500 and r.json() == {"detail": "Something went wrong on the server."}


def test_cors_allows_only_the_app_origin(setup):
    client, _ = setup
    ok = client.options("/data", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET",
                                          "Access-Control-Request-Headers": "authorization"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    bad = client.options("/data", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in bad.headers
