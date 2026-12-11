import time

import jwt
import pytest
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives.asymmetric import ec, rsa

from app import mapping
from app.auth import AuthError, TokenVerifier
from app.config import ConfigError, load_settings
from app.crypto import PREFIX, UNREADABLE, NoteCipher
from app.db import Database, _translate
from app.errors import ApiError

ISSUER = "https://abc.supabase.co/auth/v1"
T, E, G = "11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"


# ---------- encryption ----------
def test_note_roundtrip_and_ciphertext_hides_text():
    c = NoteCipher([Fernet.generate_key().decode()])
    stored = c.encrypt("felt anxious before the exam")
    assert stored.startswith(PREFIX) and "anxious" not in stored
    assert c.decrypt(stored) == "felt anxious before the exam"
    assert c.encrypt("") == "" and c.decrypt("") == "" and c.decrypt(None) == ""
    assert c.encrypt("x") != c.encrypt("x")  # random IV each time


def test_unicode_and_plain_legacy_notes():
    c = NoteCipher([Fernet.generate_key().decode()])
    assert c.decrypt(c.encrypt("café 😴 日本")) == "café 😴 日本"
    assert c.decrypt("typed in the dashboard") == "typed in the dashboard"


def test_wrong_key_and_tampering_are_detected_not_garbled():
    a, b = NoteCipher([Fernet.generate_key().decode()]), NoteCipher([Fernet.generate_key().decode()])
    stored = a.encrypt("secret")
    assert b.decrypt(stored) == UNREADABLE
    assert a.decrypt(stored[:-4] + "AAAA") == UNREADABLE


def test_key_rotation():
    old, new = Fernet.generate_key().decode(), Fernet.generate_key().decode()
    stored = NoteCipher([old]).encrypt("hello")
    rotated = NoteCipher([new, old])
    assert rotated.decrypt(stored) == "hello"
    assert NoteCipher([new]).decrypt(rotated.encrypt("fresh")) == "fresh"
    assert NoteCipher([new]).decrypt(stored) == UNREADABLE


# ---------- config ----------
GOOD = {"SUPABASE_URL": "https://abc.supabase.co/", "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_x",
        "NOTES_ENCRYPTION_KEYS": Fernet.generate_key().decode()}


def test_config_ok_and_derived_urls():
    s = load_settings(GOOD)
    assert s.supabase_url == "https://abc.supabase.co"
    assert s.jwks_url == "https://abc.supabase.co/auth/v1/.well-known/jwks.json"
    assert s.issuer == ISSUER and s.cors_origins == ("http://localhost:5173",)


@pytest.mark.parametrize("change,word", [
    ({"SUPABASE_URL": ""}, "SUPABASE_URL"),
    ({"SUPABASE_URL": "ftp://x"}, "SUPABASE_URL"),
    ({"SUPABASE_PUBLISHABLE_KEY": ""}, "PUBLISHABLE"),
    ({"SUPABASE_PUBLISHABLE_KEY": "sb_secret_abc"}, "secret"),
    ({"NOTES_ENCRYPTION_KEYS": ""}, "NOTES_ENCRYPTION_KEYS"),
    ({"NOTES_ENCRYPTION_KEYS": "not-a-key"}, "valid Fernet"),
])
def test_config_errors_say_what_to_fix(change, word):
    with pytest.raises(ConfigError) as e:
        load_settings({**GOOD, **change})
    assert word in str(e.value)


# ---------- JWT verification ----------
def make(key, alg, **over):
    claims = {"sub": "user-1", "email": "a@b.co", "aud": "authenticated", "iss": ISSUER, "exp": int(time.time()) + 600, **over}
    claims = {k: v for k, v in claims.items() if v is not None}
    return jwt.encode(claims, key, algorithm=alg, headers={"kid": "k1"})


@pytest.fixture(scope="module")
def ec_key():
    return ec.generate_private_key(ec.SECP256R1())


def verifier(ec_key):
    return TokenVerifier(ISSUER, lambda token: ec_key.public_key())


def test_valid_token(ec_key):
    user = verifier(ec_key).verify(make(ec_key, "ES256"))
    assert (user.id, user.email) == ("user-1", "a@b.co") and user.token


def test_rsa_also_accepted():
    rsa_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    v = TokenVerifier(ISSUER, lambda t: rsa_key.public_key())
    assert v.verify(make(rsa_key, "RS256")).id == "user-1"


@pytest.mark.parametrize("over", [
    {"exp": int(time.time()) - 3600},
    {"aud": "someone-else"},
    {"iss": "https://evil.example/auth/v1"},
    {"sub": None},
    {"exp": None},
])
def test_bad_claims_rejected(ec_key, over):
    with pytest.raises(AuthError):
        verifier(ec_key).verify(make(ec_key, "ES256", **over))


def test_signed_by_someone_else_rejected(ec_key):
    other = ec.generate_private_key(ec.SECP256R1())
    with pytest.raises(AuthError):
        verifier(ec_key).verify(make(other, "ES256"))


def test_garbage_none_and_hs256_confusion_rejected(ec_key):
    v = verifier(ec_key)
    with pytest.raises(AuthError):
        v.verify("not.a.jwt")
    with pytest.raises(AuthError):
        v.verify(jwt.encode({"sub": "x", "aud": "authenticated", "iss": ISSUER}, key=None, algorithm="none"))
    # classic attack: sign with HS256 using the public key bytes as the secret
    forged = jwt.encode({"sub": "x", "aud": "authenticated", "iss": ISSUER, "exp": int(time.time()) + 60},
                        "any-shared-secret-of-sufficient-length-123456", algorithm="HS256")
    with pytest.raises(AuthError):
        v.verify(forged)


# ---------- date and row mapping ----------
@pytest.mark.parametrize("app,iso", [("12/3/2026", "2026-12-03"), ("1/1/2027", "2027-01-01"), ("11/28/2026", "2026-11-28")])
def test_dates_roundtrip(app, iso):
    assert mapping.app_date_to_iso(app) == iso and mapping.iso_to_app_date(iso) == app


@pytest.mark.parametrize("bad", ["2/30/2026", "13/1/2026", "abc", "1/1", "2026-12-03", "", "0/1/2026"])
def test_bad_dates_rejected(bad):
    with pytest.raises(ValueError):
        mapping.app_date_to_iso(bad)


def test_timestamps():
    assert mapping.to_app_timestamp("2026-12-03T10:00:00.123456+00:00") == "2026-12-03T10:00:00.123Z"
    assert mapping.to_db_timestamp("2026-12-03T10:00:00.123Z") == "2026-12-03T10:00:00.123000+00:00"
    assert mapping.to_db_timestamp(None) is None


TRACKER = {"id": T, "createdAt": "2026-11-01T08:00:00.000Z", "name": "Sleep", "starter": "sleep", "description": "d",
           "oncePerDay": True, "icon": "😴", "color": "#6366f1", "fields": [{"id": 1, "label": "Hours", "type": "number", "kind": "duration", "unit": "hr"}], "graph": {"days": 7},
           "analytics": {"trends": True}}


def test_tracker_roundtrip():
    row = mapping.tracker_to_row(TRACKER)
    assert set(row["settings"]) == {"description", "oncePerDay", "graph", "analytics", "icon", "color"}
    back = mapping.tracker_from_row({**row, "created_at": "2026-11-01T08:00:00+00:00"})
    assert back == TRACKER


def test_entry_roundtrip_encrypts_only_note():
    c = NoteCipher([Fernet.generate_key().decode()])
    entry = {"id": E, "trackerId": T, "date": "11/28/2026", "values": {"1": 7.5, "2": "22:30"}, "note": "private thoughts",
             "createdAt": "2026-11-28T12:00:00.000Z"}
    row = mapping.entry_to_row(entry, c)
    assert row["date"] == "2026-11-28" and row["values"] == entry["values"]
    assert "private" not in row["note"] and row["note"].startswith(PREFIX)
    assert mapping.entry_from_row({**row, "created_at": "2026-11-28T12:00:00+00:00"}, c) == entry


def test_goal_roundtrip_and_numbers():
    goal = {"id": G, "tracker": T, "variable": f"{T}.1", "comparator": "atLeast", "target": 7.5, "createdAt": "2026-12-01T00:00:00.000Z"}
    row = mapping.goal_to_row(goal)
    assert row["tracker_id"] == T
    assert mapping.goal_from_row({**row, "created_at": "2026-12-01T00:00:00+00:00"}) == goal
    assert mapping.goal_from_row({**row, "target": "8.0", "created_at": None})["target"] == 8


# ---------- database client (fake HTTP session) ----------
class Resp:
    def __init__(self, status=200, body=None):
        self.status_code, self._body = status, body if body is not None else []

    def json(self):
        if self._body is ValueError:
            raise ValueError
        return self._body


class FakeSession:
    def __init__(self, *responses):
        self.responses, self.calls = list(responses), []

    def request(self, method, url, **kw):
        self.calls.append((method, url, kw))
        return self.responses.pop(0)


def db(*responses):
    s = FakeSession(*responses)
    return Database("https://abc.supabase.co/rest/v1", "pubkey", "usertoken", s), s


def test_db_sends_users_token_not_a_secret():
    d, s = db(Resp(200, []))
    d.select_all("trackers")
    headers = s.calls[0][2]["headers"]
    assert headers["Authorization"] == "Bearer usertoken" and headers["apikey"] == "pubkey"


def test_db_pages_through_more_than_1000_rows():
    d, s = db(Resp(200, [{"i": n} for n in range(1000)]), Resp(200, [{"i": 1000}]))
    assert len(d.select_all("entries")) == 1001
    assert [c[2]["params"]["offset"] for c in s.calls] == [0, 1000]


def test_db_update_delete_report_missing_rows():
    d, _ = db(Resp(200, []), Resp(200, []))
    assert d.update("trackers", T, {"name": "x"}) is None and d.delete("trackers", T) is False


def test_db_upsert_chunks_and_merges():
    d, s = db(Resp(201, []), Resp(201, []), Resp(201, []))
    assert d.upsert_many("entries", [{"id": n} for n in range(1100)], chunk=500) == 1100
    assert len(s.calls) == 3 and "merge-duplicates" in s.calls[0][2]["headers"]["Prefer"]
    assert s.calls[0][2]["params"] == {"on_conflict": "id"}


def test_db_upsert_sends_rows_with_different_keys_separately():
    # PostgREST answers 400 PGRST102 when one batch mixes rows with and without a key (e.g. a tracker with no starter)
    d, s = db(Resp(201, []), Resp(201, []))
    rows = [{"id": 1, "starter": "mood"}, {"id": 2}, {"id": 3, "starter": "sleep"}, {"id": 4}]
    assert d.upsert_many("trackers", rows) == 4
    sent = [call[2]["json"] for call in s.calls]
    assert len(sent) == 2
    assert all(len({tuple(sorted(row)) for row in batch}) == 1 for batch in sent)
    assert sorted(row["id"] for batch in sent for row in batch) == [1, 2, 3, 4]


@pytest.mark.parametrize("status,body,expect", [
    (401, {"message": "JWT expired"}, 401),
    (403, {"code": "42501"}, 403),
    (409, {"code": "23503"}, 409),
    (409, {"code": "23505"}, 409),
    (400, {"code": "22P02"}, 400),
    (404, {}, 502),
    (500, ValueError, 502),
])
def test_db_errors_become_friendly_statuses(status, body, expect):
    err = _translate(Resp(status, body))
    assert isinstance(err, ApiError) and err.status == expect
    assert "supabase" not in err.message.lower() and "jwt" not in err.message.lower()


def test_db_network_failure_is_503():
    import requests

    class Boom:
        def request(self, *a, **k):
            raise requests.ConnectionError("x")

    with pytest.raises(ApiError) as e:
        Database("u", "k", "t", Boom()).select_all("trackers")
    assert e.value.status == 503


# ---------- request models ----------
def test_models_validate():
    from pydantic import ValidationError

    from app.models import EntryIn, GoalIn, TrackerIn

    ok = EntryIn(id=E, trackerId=T, date="11/28/2026", values={"1": 1}, note="hi")
    assert ok.to_app()["trackerId"] == T
    for bad in [dict(date="2/30/2026"), dict(note="x" * 10_001), dict(id="not-a-uuid"), dict(values={"1": "x" * 200_000})]:
        with pytest.raises(ValidationError):
            EntryIn(**{"id": E, "trackerId": T, "date": "11/28/2026", **bad})
    with pytest.raises(ValidationError):
        GoalIn(id=G, tracker=T, variable="v", comparator="atLeast", target=-1)
    with pytest.raises(ValidationError):
        GoalIn(id=G, tracker=T, variable="v", comparator="equals", target=1)
    with pytest.raises(ValidationError):
        TrackerIn(id=T, name="")
    assert "evil" not in TrackerIn(id=T, name="a", evil=1).to_app()  # unknown properties dropped
    for bad in [dict(color="red"), dict(color="#12345"), dict(icon="x" * 17)]:
        with pytest.raises(ValidationError):
            TrackerIn(id=T, name="a", **bad)
    ok = TrackerIn(id=T, name="a", icon="😴", color="#AbCdEf").to_app()
    assert ok["icon"] == "😴" and ok["color"] == "#AbCdEf"
