import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient


def make_user(email):
    return get_user_model().objects.create_user(email=email, password="long-pass-123!xyz")


@pytest.fixture
def alice(db):
    return make_user("alice@x.com")


@pytest.fixture
def bob(db):
    return make_user("bob@x.com")


@pytest.fixture
def api(alice):
    client = APIClient()
    client.force_authenticate(alice)
    return client


@pytest.fixture
def bob_api(bob):
    client = APIClient()
    client.force_authenticate(bob)
    return client


@pytest.fixture(autouse=True)
def media_in_temp(settings, tmp_path):
    """Uploaded files in tests go to a throwaway folder."""
    settings.MEDIA_ROOT = tmp_path / "media"


@pytest.fixture(autouse=True)
def no_web_previews(monkeypatch):
    """Tests never reach the internet for link previews."""
    monkeypatch.setattr("learning.views.fetch_preview", lambda url: {"title": "Preview " + url[-10:], "image": ""})
