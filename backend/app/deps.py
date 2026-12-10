from fastapi import Depends, Header, Request

from .auth import AuthError, AuthUnavailable, TokenVerifier, User
from .config import Settings
from .crypto import NoteCipher
from .db import Database
from .errors import ApiError


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_verifier(request: Request) -> TokenVerifier:
    return request.app.state.verifier


def get_cipher(request: Request) -> NoteCipher:
    return request.app.state.cipher


def current_user(authorization: str | None = Header(default=None), verifier: TokenVerifier = Depends(get_verifier)) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise ApiError(401, "Log in first.")
    try:
        return verifier.verify(authorization[7:].strip())
    except AuthError as error:
        raise ApiError(401, str(error)) from error
    except AuthUnavailable as error:
        raise ApiError(503, str(error)) from error


def get_db(request: Request, user: User = Depends(current_user), settings: Settings = Depends(get_settings)) -> Database:
    factory = getattr(request.app.state, "db_factory", None)
    if factory:
        return factory(user)
    return Database(settings.rest_url, settings.supabase_key, user.token)
