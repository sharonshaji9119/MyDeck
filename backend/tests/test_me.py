import pytest
from django.contrib.auth import get_user_model


@pytest.fixture
def user(db):
    return get_user_model().objects.create_user(email="a@x.com", password="long-pass-123!xyz")


@pytest.fixture
def auth_client(client, user):
    client.force_login(user)
    return client


@pytest.mark.django_db
def test_me_requires_login(client):
    assert client.get("/api/me/").status_code == 403


def test_me_returns_own_profile(auth_client, user):
    data = auth_client.get("/api/me/").json()
    assert data == {
        "id": user.id,
        "email": "a@x.com",
        "display_name": "",
        "theme": "dark",
        "palette": "coral",
    }


def test_patch_me_updates_theme(auth_client, user):
    response = auth_client.patch(
        "/api/me/", {"theme": "light", "palette": "violet"}, content_type="application/json"
    )
    assert response.status_code == 200
    user.refresh_from_db()
    assert (user.theme, user.palette) == ("light", "violet")


def test_patch_me_rejects_bad_palette(auth_client):
    response = auth_client.patch("/api/me/", {"palette": "pink"}, content_type="application/json")
    assert response.status_code == 400


def test_patch_me_cannot_change_email(auth_client, user):
    auth_client.patch("/api/me/", {"email": "b@x.com"}, content_type="application/json")
    user.refresh_from_db()
    assert user.email == "a@x.com"


def test_put_not_allowed(auth_client):
    response = auth_client.put("/api/me/", {"theme": "light"}, content_type="application/json")
    assert response.status_code == 405


def test_patch_requires_csrf_for_session_login(user):
    from django.test import Client

    strict = Client(enforce_csrf_checks=True)
    strict.force_login(user)
    response = strict.patch("/api/me/", {"theme": "light"}, content_type="application/json")
    assert response.status_code == 403
