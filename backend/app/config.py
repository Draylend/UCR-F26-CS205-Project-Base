import os
from dataclasses import dataclass
from functools import lru_cache

from cryptography.fernet import Fernet
from dotenv import load_dotenv


class ConfigError(RuntimeError):
    """The .env file is missing something. The message says what to fix."""


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_key: str
    encryption_keys: tuple[str, ...]
    cors_origins: tuple[str, ...]

    @property
    def rest_url(self) -> str:
        return f"{self.supabase_url}/rest/v1"

    @property
    def issuer(self) -> str:
        return f"{self.supabase_url}/auth/v1"

    @property
    def jwks_url(self) -> str:
        return f"{self.supabase_url}/auth/v1/.well-known/jwks.json"


def _split(value: str) -> tuple[str, ...]:
    return tuple(part.strip() for part in value.split(",") if part.strip())


def load_settings(env: dict | None = None) -> Settings:
    """Reads settings from the environment (and backend/.env). Pass `env` in tests to avoid touching the real one."""
    if env is None:
        load_dotenv()
        env = os.environ

    url = env.get("SUPABASE_URL", "").strip().rstrip("/")
    key = env.get("SUPABASE_PUBLISHABLE_KEY", "").strip()
    keys = _split(env.get("NOTES_ENCRYPTION_KEYS", ""))
    origins = _split(env.get("CORS_ORIGINS", "http://localhost:5173"))

    if not url.startswith(("https://", "http://localhost", "http://127.0.0.1")):
        raise ConfigError("SUPABASE_URL is missing or wrong. Copy the Project URL from Supabase (https://<ref>.supabase.co) into backend/.env.")
    if not key:
        raise ConfigError("SUPABASE_PUBLISHABLE_KEY is missing. Copy the publishable key from Supabase's Project Settings -> API into backend/.env.")
    if "secret" in key.lower() or key.startswith("sb_secret_"):
        raise ConfigError("SUPABASE_PUBLISHABLE_KEY looks like a secret key. Use the publishable key: this server does not need the secret one.")
    if not keys:
        raise ConfigError(
            "NOTES_ENCRYPTION_KEYS is empty. Generate a key with:\n"
            '  python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"\n'
            "and put it in backend/.env (and keep a copy somewhere safe)."
        )
    for index, candidate in enumerate(keys, start=1):
        try:
            Fernet(candidate.encode())
        except (ValueError, TypeError) as error:
            raise ConfigError(f"Encryption key #{index} in NOTES_ENCRYPTION_KEYS is not a valid Fernet key. Generate one with the command in .env.example.") from error

    return Settings(supabase_url=url, supabase_key=key, encryption_keys=keys, cors_origins=origins)


@lru_cache
def get_settings() -> Settings:
    return load_settings()
