import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .auth import JwksKeyResolver, TokenVerifier
from .config import Settings, get_settings
from .crypto import NoteCipher
from .errors import ApiError
from .routes import router

log = logging.getLogger("health-api")


def create_app(settings: Settings | None = None, key_resolver=None, db_factory=None) -> FastAPI:
    """`key_resolver` and `db_factory` exist so tests can swap in fakes. Normal runs leave them out."""
    settings = settings or get_settings()
    app = FastAPI(title="Health Tracker API", docs_url="/docs", redoc_url=None)
    app.state.settings = settings
    app.state.cipher = NoteCipher(settings.encryption_keys)
    app.state.verifier = TokenVerifier(settings.issuer, key_resolver or JwksKeyResolver(settings.jwks_url))
    if db_factory:
        app.state.db_factory = db_factory

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.exception_handler(ApiError)
    async def api_error(_: Request, error: ApiError):
        return JSONResponse({"detail": error.message}, status_code=error.status)

    @app.exception_handler(RequestValidationError)
    async def invalid(_: Request, error: RequestValidationError):
        problems = [f"{'.'.join(str(p) for p in e['loc'] if p != 'body')}: {e['msg']}" for e in error.errors()[:5]]
        return JSONResponse({"detail": "That data is not valid. " + "; ".join(problems)}, status_code=422)

    @app.exception_handler(Exception)
    async def unexpected(_: Request, error: Exception):
        log.exception("Unhandled error")  # details stay in this terminal, never sent to the browser
        return JSONResponse({"detail": "Something went wrong on the server."}, status_code=500)

    app.include_router(router)
    return app
