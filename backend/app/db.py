"""Talks to Supabase's database over its REST interface (PostgREST), always as the logged-in user.

We send the user's own token, so Postgres row-level security decides what they can see and change. Even a bug in
this server cannot show one person another person's data, and no secret key is needed here.
"""
import logging

import requests

from .errors import ApiError

logger = logging.getLogger('healthtrack')

PAGE = 1000  # PostgREST returns at most 1000 rows per request by default
TIMEOUT = 20


class Database:
    def __init__(self, rest_url: str, api_key: str, token: str, session: requests.Session | None = None):
        self.rest_url = rest_url
        self.session = session or requests.Session()
        self.headers = {"apikey": api_key, "Authorization": f"Bearer {token}", "Content-Type": "application/json"}

    def _call(self, method: str, table: str, *, params=None, json=None, prefer: str | None = None):
        headers = dict(self.headers)
        if prefer:
            headers["Prefer"] = prefer
        try:
            response = self.session.request(method, f"{self.rest_url}/{table}", params=params, json=json, headers=headers, timeout=TIMEOUT)
        except requests.RequestException as error:
            raise ApiError(503, "The database could not be reached. Try again in a moment.") from error
        if response.status_code >= 400:
            _log_failure(method, table, response)
            raise _translate(response)
        return response

    def select_all(self, table: str, params: dict | None = None) -> list[dict]:
        rows: list[dict] = []
        offset = 0
        while True:
            page = {**(params or {}), "limit": PAGE, "offset": offset}
            batch = self._call("GET", table, params=page).json()
            rows.extend(batch)
            if len(batch) < PAGE:
                return rows
            offset += PAGE

    def insert(self, table: str, row: dict) -> dict:
        return self._call("POST", table, json=row, prefer="return=representation").json()[0]

    def update(self, table: str, row_id: str, changes: dict) -> dict | None:
        rows = self._call("PATCH", table, params={"id": f"eq.{row_id}"}, json=changes, prefer="return=representation").json()
        return rows[0] if rows else None  # empty means: no such row that you are allowed to touch

    def delete(self, table: str, row_id: str) -> bool:
        rows = self._call("DELETE", table, params={"id": f"eq.{row_id}"}, prefer="return=representation").json()
        return bool(rows)

    def upsert_many(self, table: str, rows: list[dict], chunk: int = 500) -> int:
        """Inserts rows, or updates the ones whose id already exists. Safe to run twice.

        PostgREST refuses a batch whose rows have different keys (PGRST102, "All object keys must match"). Rows leave out
        a key when it has no value, for example a tracker without a `starter`, so rows are sent in groups that share
        the same keys.
        """
        groups: dict[tuple, list[dict]] = {}
        for row in rows:
            groups.setdefault(tuple(sorted(row)), []).append(row)
        for group in groups.values():
            for start in range(0, len(group), chunk):
                self._call(
                    "POST", table, params={"on_conflict": "id"}, json=group[start:start + chunk],
                    prefer="resolution=merge-duplicates,missing=default,return=minimal",
                )
        return len(rows)


def _log_failure(method: str, table: str, response: requests.Response) -> None:
    """The browser only gets a friendly message. The real reason goes to the server log (Vercel > Logs) so it can be fixed.
    The `details` field is left out on purpose, because it can repeat the row's contents."""
    try:
        body = response.json()
    except ValueError:
        body = {}
    logger.warning(
        "Database refused %s %s: HTTP %s, code %s, message: %s, hint: %s",
        method, table, response.status_code, body.get("code"), body.get("message"), body.get("hint"),
    )


def _translate(response: requests.Response) -> ApiError:
    try:
        body = response.json()
    except ValueError:
        body = {}
    code = str(body.get("code", ""))
    status = response.status_code
    if status in (401, 403) and code != "42501":
        return ApiError(401, "Your session is not valid or has expired. Please log in again.")
    if code == "42501":  # row-level security refused: not yours, or points at someone else's tracker
        return ApiError(403, "You don't have access to that.")
    if code == "23503":  # foreign key: entry/goal points at a tracker that does not exist
        return ApiError(409, "That refers to a tracker that does not exist.")
    if code == "23505":
        return ApiError(409, "That already exists.")
    if code == "23514" or code.startswith("22") or status == 400:
        return ApiError(400, "The database rejected that data.")
    if status == 404:
        return ApiError(502, "The database tables were not found. Did the SQL schema run?")
    return ApiError(502, "The database had a problem. Try again in a moment.")
