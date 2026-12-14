from apps_sites.models import App, AppOpen, Folder

APPS = "/api/apps/"
FOLDERS = "/api/folders/"


def make_app(api, **kw):
    data = {"name": "Claude", "url": "https://claude.ai", **kw}
    res = api.post(APPS, data, format="json")
    assert res.status_code == 201, res.data
    return res.data


def test_create_website(api, alice):
    data = make_app(api)
    assert data["kind"] == "website"
    assert data["open_count"] == 0
    assert App.objects.get().owner == alice


def test_app_url_gets_scheme(api):
    assert make_app(api, url="github.com")["url"] == "https://github.com"


def test_name_required(api):
    assert api.post(APPS, {"url": "x.com"}, format="json").status_code == 400


def test_open_counts_and_logs(api):
    app = make_app(api)
    api.post(f"{APPS}{app['id']}/open/")
    res = api.post(f"{APPS}{app['id']}/open/")
    assert res.status_code == 200
    assert res.data["open_count"] == 2
    assert res.data["last_opened_at"] is not None
    assert AppOpen.objects.count() == 2


def test_open_count_is_read_only(api):
    app = make_app(api)
    api.patch(f"{APPS}{app['id']}/", {"open_count": 99}, format="json")
    assert App.objects.get().open_count == 0


def test_list_most_used_first(api):
    a = make_app(api, name="Alpha")
    b = make_app(api, name="Beta")
    api.post(f"{APPS}{b['id']}/open/")
    assert [x["name"] for x in api.get(APPS).data] == ["Beta", "Alpha"]
    assert a["id"]


def test_filter_by_folder_and_none_and_pinned(api):
    folder = api.post(FOLDERS, {"name": "AI tools"}, format="json").data
    make_app(api, name="In", folder=folder["id"], pinned=True)
    make_app(api, name="Out")
    assert [x["name"] for x in api.get(APPS, {"folder": folder["id"]}).data] == ["In"]
    assert [x["name"] for x in api.get(APPS, {"folder": "none"}).data] == ["Out"]
    assert [x["name"] for x in api.get(APPS, {"pinned": "true"}).data] == ["In"]


def test_cannot_use_other_users_folder(api, bob_api):
    bobs = bob_api.post(FOLDERS, {"name": "Bob's"}, format="json").data
    res = api.post(APPS, {"name": "X", "folder": bobs["id"]}, format="json")
    assert res.status_code == 400


def test_delete_folder_keeps_apps(api):
    folder = api.post(FOLDERS, {"name": "Work"}, format="json").data
    make_app(api, folder=folder["id"])
    assert api.delete(f"{FOLDERS}{folder['id']}/").status_code == 204
    assert App.objects.get().folder is None


def test_folder_name_unique_per_user(api, bob_api):
    assert api.post(FOLDERS, {"name": "Work"}, format="json").status_code == 201
    assert api.post(FOLDERS, {"name": "work"}, format="json").status_code == 400
    assert bob_api.post(FOLDERS, {"name": "Work"}, format="json").status_code == 201


def test_folders_list_has_app_counts(api):
    folder = api.post(FOLDERS, {"name": "Work"}, format="json").data
    make_app(api, folder=folder["id"])
    assert api.get(FOLDERS).data[0]["app_count"] == 1


def test_other_user_cannot_open_or_see(api, bob_api):
    app = make_app(api)
    assert bob_api.post(f"{APPS}{app['id']}/open/").status_code == 404
    assert bob_api.get(APPS).data == []
    assert bob_api.get(FOLDERS).data == []
    assert Folder.objects.count() == 0
