import pytest
from django.core.exceptions import ImproperlyConfigured

from config.env import database_config, env_bool, env_list


def test_database_required_in_production():
    with pytest.raises(ImproperlyConfigured):
        database_config({}, debug=False)


def test_sqlite_allowed_in_debug():
    assert database_config({}, debug=True)["ENGINE"] == "django.db.backends.sqlite3"


def test_database_url_parsed():
    cfg = database_config({"DATABASE_URL": "postgres://u:p@h:5432/d"}, debug=False)
    assert cfg["NAME"] == "d"
    assert cfg["ENGINE"] == "django.db.backends.postgresql"


def test_env_bool_and_list():
    env = {"A": "true", "B": "0", "L": "a.com, b.com ,"}
    assert env_bool(env, "A", False) is True
    assert env_bool(env, "B", True) is False
    assert env_bool(env, "MISSING", True) is True
    assert env_list(env, "L", []) == ["a.com", "b.com"]
    assert env_list(env, "MISSING", ["x"]) == ["x"]
