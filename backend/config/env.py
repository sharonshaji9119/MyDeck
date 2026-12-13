"""Small helpers that turn environment variables into Django settings.

Kept separate from settings.py so they can be tested on their own.
"""

from collections.abc import Mapping
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

TRUE_VALUES = {"1", "true", "yes", "on"}


def env_bool(env: Mapping[str, str], key: str, default: bool) -> bool:
    value = env.get(key)
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in TRUE_VALUES


def env_list(env: Mapping[str, str], key: str, default: list[str]) -> list[str]:
    value = env.get(key)
    if value is None or value.strip() == "":
        return list(default)
    return [item.strip() for item in value.split(",") if item.strip()]


SOCIAL_PROVIDERS = {
    "google": ("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"),
    "github": ("GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"),
}


def social_providers(env: Mapping[str, str]) -> dict:
    """SOCIALACCOUNT_PROVIDERS for Google and GitHub.

    A provider only gets an app (and so only shows a login button) when both
    its client id and secret are set.
    """
    providers: dict = {
        "google": {"SCOPE": ["profile", "email"], "AUTH_PARAMS": {"access_type": "online"}},
        "github": {"SCOPE": ["user:email"]},
    }
    for name, (id_key, secret_key) in SOCIAL_PROVIDERS.items():
        client_id = (env.get(id_key) or "").strip()
        secret = (env.get(secret_key) or "").strip()
        providers[name]["APPS"] = (
            [{"client_id": client_id, "secret": secret, "key": ""}] if client_id and secret else []
        )
    return providers


def database_config(env: Mapping[str, str], debug: bool) -> dict:
    """Return the DATABASES["default"] dict.

    Production (debug=False) must have a real PostgreSQL DATABASE_URL. Falling
    back to SQLite there would quietly lose all data on the next deploy.
    """
    url = (env.get("DATABASE_URL") or "").strip()
    if url:
        return dj_database_url.parse(url, conn_max_age=60, conn_health_checks=True)
    if not debug:
        raise ImproperlyConfigured(
            "DATABASE_URL is not set. MyDeck needs a PostgreSQL database in production."
        )
    return {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
