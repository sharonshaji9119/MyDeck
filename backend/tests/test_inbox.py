import pytest
from rest_framework.test import APIClient

from inbox.models import InboxItem

URL = "/api/inbox/"


def test_create_note(api, alice):
    res = api.post(URL, {"text": "buy milk"}, format="json")
    assert res.status_code == 201, res.data
    assert res.data["kind"] == "note"
    assert res.data["status"] == "new"
    assert InboxItem.objects.get().owner == alice


def test_link_gets_scheme(api):
    res = api.post(URL, {"kind": "link", "url": "youtube.com/watch?v=abc"}, format="json")
    assert res.status_code == 201, res.data
    assert res.data["url"] == "https://youtube.com/watch?v=abc"


def test_link_requires_url(api):
    res = api.post(URL, {"kind": "link", "text": "no url"}, format="json")
    assert res.status_code == 400
    assert "url" in res.data


def test_empty_capture_rejected(api):
    res = api.post(URL, {"text": "   "}, format="json")
    assert res.status_code == 400
    assert "Write something first." in str(res.data)
    assert not InboxItem.objects.exists()


def test_filter_new_and_kind(api):
    api.post(URL, {"text": "a"}, format="json")
    second = api.post(URL, {"kind": "idea", "text": "b"}, format="json").data
    api.patch(f"{URL}{second['id']}/", {"status": "sorted"}, format="json")
    assert [i["text"] for i in api.get(URL, {"status": "new"}).data] == ["a"]
    assert [i["text"] for i in api.get(URL, {"kind": "idea"}).data] == ["b"]


def test_patch_status_sorted(api):
    item = api.post(URL, {"text": "a"}, format="json").data
    res = api.patch(f"{URL}{item['id']}/", {"status": "sorted"}, format="json")
    assert res.data["status"] == "sorted"


def test_list_newest_first(api):
    for t in ["one", "two", "three"]:
        api.post(URL, {"text": t}, format="json")
    assert [i["text"] for i in api.get(URL).data] == ["three", "two", "one"]


@pytest.mark.django_db
def test_anonymous_403():
    assert APIClient().get(URL).status_code == 403


def test_owned_viewset_hides_other_users_rows(api, bob_api):
    item = api.post(URL, {"text": "secret"}, format="json").data
    detail = f"{URL}{item['id']}/"
    assert bob_api.get(URL).data == []
    assert bob_api.get(detail).status_code == 404
    assert bob_api.patch(detail, {"text": "hacked"}, format="json").status_code == 404
    assert bob_api.delete(detail).status_code == 404
    assert InboxItem.objects.get().text == "secret"


def test_owner_cannot_be_posted(api, alice, bob):
    api.post(URL, {"text": "x", "owner": bob.id}, format="json")
    assert InboxItem.objects.get().owner == alice
