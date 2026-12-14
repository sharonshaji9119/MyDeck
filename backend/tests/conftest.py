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
