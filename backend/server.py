"""Start with:  uvicorn server:app --reload --port 8000"""
from app.main import create_app

try:
    app = create_app()
except Exception as error:  # a bad .env should say what to fix, not show a stack trace
    raise SystemExit(f"\nCould not start: {error}\n")
