"""One-click backup: everything you saved, in one .zip file, and restoring it.

The zip holds data.json (every row, by type) and files/ (your uploads).
Restoring adds the backup's things to your account ("add"), or first clears
your account and then restores ("replace"). Passwords are never in a backup.
"""

import json
import tempfile
import zipfile
from pathlib import PurePosixPath

from django.core.files.base import ContentFile
from django.core.serializers.json import DjangoJSONEncoder
from django.db import models, transaction
from django.http import FileResponse
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime, parse_time
from rest_framework import serializers
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response

from apps_sites.models import App, AppOpen, Folder
from inbox.models import InboxItem
from learning.models import LearningItem, ReviewLog, Tag, Topic
from work.models import Milestone, Project, Task, TimeEntry

FORMAT = "mydeck-backup"
VERSION = 1
# In dependency order: a row only points at rows listed before it.
MODELS = [
    ("folders", Folder),
    ("apps", App),
    ("app_opens", AppOpen),
    ("inbox", InboxItem),
    ("projects", Project),
    ("milestones", Milestone),
    ("tasks", Task),
    ("time_entries", TimeEntry),
    ("topics", Topic),
    ("tags", Tag),
    ("learning", LearningItem),
    ("reviews", ReviewLog),
]
BY_NAME = {Folder, Topic, Tag}  # names are unique per person: reuse instead of duplicating
PREFS = ["display_name", "theme", "palette"]
MAX_UNPACKED = 2 * 1024 * 1024 * 1024  # 2 GB
MAX_UPLOAD = 1024 * 1024 * 1024  # 1 GB


def _fields(model):
    return [f for f in model._meta.concrete_fields if f.name not in ("id", "owner")]


def _dump_row(obj, zf, seen_files):
    row = {"id": obj.pk}
    for f in _fields(obj.__class__):
        value = f.value_from_object(obj)
        if isinstance(f, models.FileField):
            if value:
                arc = f"files/{obj.__class__.__name__.lower()}-{obj.pk}/{PurePosixPath(value.name).name}"
                if arc not in seen_files:
                    try:
                        with value.open("rb") as fh:
                            zf.writestr(arc, fh.read())
                        seen_files.add(arc)
                    except (FileNotFoundError, OSError):
                        arc = None
                row[f.name] = arc
            else:
                row[f.name] = None
        elif isinstance(f, models.ForeignKey):
            row[f.attname] = value
        else:
            row[f.name] = value
    if isinstance(obj, LearningItem):
        row["tag_ids"] = [t.pk for t in obj.tags.all()]
    return row


@api_view(["GET"])
def download_backup(request):
    user = request.user
    spool = tempfile.SpooledTemporaryFile(max_size=50 * 1024 * 1024)
    with zipfile.ZipFile(spool, "w", zipfile.ZIP_DEFLATED) as zf:
        seen = set()
        data = {
            "format": FORMAT,
            "version": VERSION,
            "made_at": timezone.now(),
            "account": {k: getattr(user, k) for k in PREFS},
        }
        for key, model in MODELS:
            qs = model.objects.filter(owner=user).order_by("pk")
            if model is LearningItem:
                qs = qs.prefetch_related("tags")
            data[key] = [_dump_row(obj, zf, seen) for obj in qs]
        zf.writestr("data.json", json.dumps(data, cls=DjangoJSONEncoder, indent=1))
    spool.seek(0)
    name = f"mydeck-backup-{timezone.localdate().isoformat()}.zip"
    return FileResponse(spool, as_attachment=True, filename=name, content_type="application/zip")


def _parse(field, value):
    if value is None:
        return None
    if isinstance(field, models.DateTimeField):
        return parse_datetime(value) if isinstance(value, str) else value
    if isinstance(field, models.DateField):
        return parse_date(value) if isinstance(value, str) else value
    if isinstance(field, models.TimeField):
        return parse_time(value) if isinstance(value, str) else value
    return value


def _restore(user, zf, data, replace):
    if replace:
        for _, model in reversed(MODELS):
            for f in _fields(model):
                if isinstance(f, models.FileField):
                    for obj in model.objects.filter(owner=user).exclude(**{f.name: ""}):
                        stored = getattr(obj, f.name)
                        # Old files go only once the restore has fully worked.
                        transaction.on_commit(lambda s=stored.storage, n=stored.name: s.delete(n))
            model.objects.filter(owner=user).delete()
    ids = {model: {} for _, model in MODELS}
    counts = {}
    names = set(zf.namelist())
    for key, model in MODELS:
        added = 0
        for row in data.get(key, []):
            if not isinstance(row, dict):
                continue
            kwargs, stamps, files, skip = {}, {}, {}, False
            for f in _fields(model):
                if isinstance(f, models.ForeignKey):
                    old = row.get(f.attname)
                    new = ids[f.related_model].get(old) if old is not None else None
                    if old is not None and new is None and not f.null:
                        skip = True  # points at something that isn't in the backup
                        break
                    kwargs[f.attname] = new
                elif isinstance(f, models.FileField):
                    arc = row.get(f.name)
                    if arc and arc in names and arc.startswith("files/"):
                        files[f.name] = arc
                elif f.name in ("created_at", "updated_at"):
                    stamps[f.name] = _parse(f, row.get(f.name))
                elif f.name in row:
                    kwargs[f.name] = _parse(f, row[f.name])
            if skip:
                continue
            if model in BY_NAME:
                existing = model.objects.filter(owner=user, name__iexact=kwargs.get("name", "")).first()
                if existing:
                    ids[model][row.get("id")] = existing.pk
                    continue
            obj = model(owner=user, **kwargs)
            for fname, arc in files.items():
                getattr(obj, fname).save(PurePosixPath(arc).name, ContentFile(zf.read(arc)), save=False)
            obj.save()
            stamps = {k: v for k, v in stamps.items() if v}
            if stamps:
                model.objects.filter(pk=obj.pk).update(**stamps)
            if model is LearningItem:
                obj.tags.set([t for t in (ids[Tag].get(i) for i in row.get("tag_ids", [])) if t])
            ids[model][row.get("id")] = obj.pk
            added += 1
        counts[key] = added
    account = data.get("account") or {}
    changed = []
    for k in PREFS:
        value = account.get(k)
        field = user._meta.get_field(k)
        if isinstance(value, str) and (not field.choices or value in dict(field.choices)):
            setattr(user, k, value[: field.max_length])
            changed.append(k)
    if changed:
        user.save(update_fields=changed)
    return counts


@api_view(["POST"])
@parser_classes([MultiPartParser])
def restore_backup(request):
    upload = request.FILES.get("file")
    replace = request.data.get("mode") == "replace"
    if not upload:
        raise serializers.ValidationError({"file": "Choose a MyDeck backup file (.zip)."})
    if upload.size > MAX_UPLOAD:
        raise serializers.ValidationError({"file": "That file is too big for a backup."})
    try:
        zf = zipfile.ZipFile(upload)
        if sum(i.file_size for i in zf.infolist()) > MAX_UNPACKED:
            raise serializers.ValidationError({"file": "That backup is too big to restore."})
        data = json.loads(zf.read("data.json"))
    except (zipfile.BadZipFile, KeyError, ValueError):
        raise serializers.ValidationError({"file": "That isn't a MyDeck backup file."}) from None
    if data.get("format") != FORMAT or not isinstance(data.get("version"), int):
        raise serializers.ValidationError({"file": "That isn't a MyDeck backup file."})
    if data["version"] > VERSION:
        raise serializers.ValidationError({"file": "This backup is from a newer MyDeck. Update MyDeck first."})
    try:
        with transaction.atomic():
            counts = _restore(request.user, zf, data, replace)
    except Exception:  # noqa: BLE001 - nothing is half-restored: the transaction rolls back
        raise serializers.ValidationError({"file": "That backup couldn't be restored. Nothing was changed."}) from None
    return Response({"restored": counts, "total": sum(counts.values()), "mode": "replace" if replace else "add"})
