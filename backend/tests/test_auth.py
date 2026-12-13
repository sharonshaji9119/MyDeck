import pytest
from django.contrib.auth import get_user_model

from config.env import social_providers

APP = "/_allauth/app/v1"
PASSWORD = "long-pass-123!xyz"


@pytest.fixture
def no_social(settings):
    settings.SOCIALACCOUNT_PROVIDERS = social_providers({})


def signup(client, email="a@x.com", password=PASSWORD):
    return client.post(
        f"{APP}/auth/signup",
        {"email": email, "password": password},
        content_type="application/json",
    )


@pytest.mark.django_db
def test_signup_then_session(client, no_social):
    response = signup(client)
    assert response.status_code == 200, response.content
    token = response.json()["meta"]["session_token"]
    session = client.get(f"{APP}/auth/session", HTTP_X_SESSION_TOKEN=token)
    assert session.status_code == 200
    assert session.json()["data"]["user"]["email"] == "a@x.com"


@pytest.mark.django_db
def test_login_wrong_password_400(client, no_social):
    get_user_model().objects.create_user(email="a@x.com", password=PASSWORD)
    response = client.post(
        f"{APP}/auth/login",
        {"email": "a@x.com", "password": "wrong-password-1"},
        content_type="application/json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_login_right_password_200(client, no_social):
    get_user_model().objects.create_user(email="a@x.com", password=PASSWORD)
    response = client.post(
        f"{APP}/auth/login",
        {"email": "a@x.com", "password": PASSWORD},
        content_type="application/json",
    )
    assert response.status_code == 200


@pytest.mark.django_db
def test_duplicate_email_rejected(client, no_social):
    assert signup(client).status_code == 200
    client.cookies.clear()
    assert signup(client).status_code == 400


@pytest.mark.django_db
def test_signup_closed_returns_403(client, settings, no_social):
    settings.SIGNUP_OPEN = False
    assert signup(client).status_code == 403
    assert not get_user_model().objects.exists()


@pytest.mark.django_db
def test_providers_listed_only_when_configured(client, settings):
    settings.SOCIALACCOUNT_PROVIDERS = social_providers(
        {"GOOGLE_CLIENT_ID": "gid", "GOOGLE_CLIENT_SECRET": "gsecret"}
    )
    data = client.get("/_allauth/browser/v1/config").json()["data"]
    ids = [p["id"] for p in data["socialaccount"]["providers"]]
    assert ids == ["google"]


@pytest.mark.django_db
def test_user_defaults():
    user = get_user_model().objects.create_user(email="a@x.com", password=PASSWORD)
    assert user.theme == "dark"
    assert user.palette == "coral"
    assert user.display_name == ""


@pytest.mark.django_db
def test_superuser_by_email():
    admin = get_user_model().objects.create_superuser(email="boss@x.com", password=PASSWORD)
    assert admin.is_staff and admin.is_superuser
    assert get_user_model().USERNAME_FIELD == "email"
