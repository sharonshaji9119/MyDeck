"""One search box across everything: titles, notes, tags and text inside files.

On PostgreSQL it uses full-text search (whole words, any order, with ranking)
plus a plain "contains" match so half-typed words still find things.
Elsewhere (tests, SQLite) it uses the "contains" match alone.
"""

import re

from django.db import connection
from django.db.models import Q
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps_sites.models import App
from inbox.models import InboxItem
from learning.models import LearningItem
from work.models import Project, Task

LIMIT = 8


def _contains(fields, words):
    q = Q()
    for word in words:
        any_field = Q()
        for f in fields:
            any_field |= Q(**{f"{f}__icontains": word})
        q &= any_field
    return q


def _find(qs, fields, text, words):
    found = qs.filter(_contains(fields, words))
    if connection.vendor == "postgresql":
        from django.contrib.postgres.search import SearchQuery, SearchRank, SearchVector

        vector = SearchVector(*[f for f in fields if "__" not in f], config="simple")
        query = SearchQuery(text, search_type="websearch", config="simple")
        ranked = qs.annotate(rank=SearchRank(vector, query)).filter(rank__gt=0)
        ids = set(found.values_list("id", flat=True)[:200]) | set(ranked.values_list("id", flat=True)[:200])
        return qs.filter(id__in=ids).distinct()
    return found.distinct()


def snippet(text, words, width=140):
    """A short piece of text around the first word that matched."""
    text = " ".join((text or "").split())
    if not text:
        return ""
    lower = text.lower()
    hits = [lower.find(w.lower()) for w in words if lower.find(w.lower()) >= 0]
    at = min(hits) if hits else 0
    start = max(0, at - width // 3)
    piece = text[start : start + width]
    return ("…" if start else "") + piece + ("…" if start + width < len(text) else "")


@api_view(["GET"])
def search(request):
    text = request.query_params.get("q", "").strip()[:200]
    words = [w for w in re.split(r"\s+", text) if w][:8]
    if not words:
        return Response({"q": "", "total": 0, "groups": []})
    user = request.user
    groups = []

    def add(kind, label, rows):
        if rows:
            groups.append({"kind": kind, "label": label, "items": rows})

    projects = _find(Project.objects.filter(owner=user), ["name", "description", "notes", "tech"], text, words)
    add("project", "Projects", [
        {"id": p.id, "title": p.name, "snippet": snippet(p.description or p.notes or p.tech, words), "to": f"/projects/{p.id}"}
        for p in projects.order_by("-updated_at")[:LIMIT]
    ])
    tasks = _find(Task.objects.filter(owner=user).select_related("project"), ["title", "notes"], text, words)
    add("task", "Tasks", [
        {"id": t.id, "title": t.title, "snippet": snippet(t.notes, words), "meta": t.project.name if t.project else "",
         "done": t.status == Task.Status.DONE, "to": "/tasks"}
        for t in tasks.order_by("status", "-updated_at")[:LIMIT]
    ])
    learning = _find(
        LearningItem.objects.filter(owner=user).prefetch_related("tags"),
        ["title", "body", "url", "preview_title", "file_name", "file_text", "tags__name"], text, words,
    )
    add("learning", "Learning", [
        {"id": i.id, "title": i.title, "meta": i.get_kind_display(), "tags": [t.name for t in i.tags.all()],
         "snippet": snippet(i.body or i.file_text or i.preview_description, words),
         "in_file": bool(i.file_text) and not any(w.lower() in (i.title + i.body).lower() for w in words),
         "url": i.url, "file_url": f"/api/files/learning/{i.id}/" if i.file else None, "to": "/learning"}
        for i in learning.order_by("-created_at")[:LIMIT]
    ])
    apps = _find(App.objects.filter(owner=user), ["name", "note", "url", "usage"], text, words)
    add("app", "Apps & sites", [
        {"id": a.id, "title": a.name, "snippet": snippet(a.note or a.usage, words), "url": a.url, "to": "/apps"}
        for a in apps[:LIMIT]
    ])
    inbox = _find(InboxItem.objects.filter(owner=user), ["text", "title", "url", "file_name", "file_text"], text, words)
    add("inbox", "Inbox", [
        {"id": i.id, "title": str(i), "meta": i.get_kind_display(), "snippet": snippet(i.text or i.file_text, words),
         "url": i.url, "file_url": f"/api/files/inbox/{i.id}/" if i.file else None, "to": "/inbox"}
        for i in inbox.exclude(status=InboxItem.Status.ARCHIVED)[:LIMIT]
    ])
    return Response({"q": text, "total": sum(len(g["items"]) for g in groups), "groups": groups})
