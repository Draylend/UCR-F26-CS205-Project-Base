from dataclasses import dataclass
from typing import Callable

import jwt
from jwt import PyJWKClient
from jwt.exceptions import InvalidTokenError, PyJWKClientError

ALGORITHMS = ("ES256", "RS256", "EdDSA")  # Supabase's asymmetric signing keys. Never HS256 or "none".


class AuthError(Exception):
    """The token is missing, expired, or not one of ours. Becomes a 401."""


class AuthUnavailable(Exception):
    """We could not fetch Supabase's public keys right now. Becomes a 503."""


@dataclass(frozen=True)
class User:
    id: str
    email: str | None
    token: str  # forwarded to the database so row-level security applies to this person


class JwksKeyResolver:
    """Finds the public key that signed a token, from Supabase's published key set (cached)."""

    def __init__(self, jwks_url: str):
        self._client = PyJWKClient(jwks_url, cache_keys=True, lifespan=3600, timeout=10)

    def __call__(self, token: str):
        try:
            return self._client.get_signing_key_from_jwt(token).key
        except PyJWKClientError as error:
            # A key id we have never heard of is the caller's problem; a network failure is ours
            if "connect" in str(error).lower() or "fetch" in str(error).lower():
                raise AuthUnavailable("Could not reach the login service to check your session.") from error
            raise AuthError("Unknown signing key.") from error


class TokenVerifier:
    def __init__(self, issuer: str, key_resolver: Callable[[str], object], audience: str = "authenticated"):
        self.issuer = issuer
        self.audience = audience
        self.key_resolver = key_resolver

    def verify(self, token: str) -> User:
        try:
            header = jwt.get_unverified_header(token)
        except InvalidTokenError as error:
            raise AuthError("That is not a valid login token.") from error
        if header.get("alg") not in ALGORITHMS:
            raise AuthError("That login token uses an algorithm this server does not accept.")

        key = self.key_resolver(token)
        try:
            claims = jwt.decode(
                token,
                key,
                algorithms=list(ALGORITHMS),
                audience=self.audience,
                issuer=self.issuer,
                leeway=10,
                options={"require": ["exp", "sub", "aud", "iss"]},
            )
        except InvalidTokenError as error:
            raise AuthError("Your session is not valid or has expired. Please log in again.") from error

        subject = claims.get("sub")
        if not isinstance(subject, str) or not subject:
            raise AuthError("That login token has no user.")
        return User(id=subject, email=claims.get("email"), token=token)
