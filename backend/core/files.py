"""Uploads: size limit, where files go, and pulling text out for Search."""

import io
import mimetypes
import uuid
from pathlib import PurePath

from django.conf import settings
from django.db import models
from rest_framework import serializers

TEXT_LIMIT = 200_000
TEXT_TYPES = {".txt", ".md", ".py", ".js", ".ts", ".tsx", ".jsx", ".json", ".csv", ".html", ".css", ".sql", ".java",
              ".c", ".cpp", ".go", ".rs", ".sh", ".yml", ".yaml", ".toml", ".ini", ".xml"}
# Shown in the browser; anything else always downloads (so an uploaded web page can't run).
INLINE_TYPES = ("image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf", "audio/", "video/", "text/plain")


def upload_to(instance, filename):
    name = PurePath(filename).name[-120:] or "file"
    return f"u{instance.owner_id}/{uuid.uuid4().hex}/{name}"


class WithFile(models.Model):
    """An optional attached file (up to MAX_UPLOAD_MB) plus its text for Search."""

    file = models.FileField(upload_to=upload_to, max_length=300, blank=True)
    file_name = models.CharField(max_length=200, blank=True)
    file_size = models.PositiveIntegerField(default=0)
    file_type = models.CharField(max_length=100, blank=True)
    file_text = models.TextField(blank=True)

    class Meta:
        abstract = True

    def attach(self, upload):
        self.file = upload
        self.file_name = PurePath(upload.name).name[:200]
        self.file_size = upload.size
        self.file_type = (getattr(upload, "content_type", "") or mimetypes.guess_type(upload.name)[0] or "")[:100]
        self.file_text = extract_text(upload, self.file_name)


def check_upload(upload):
    limit = settings.MAX_UPLOAD_MB * 1024 * 1024
    if upload.size > limit:
        raise serializers.ValidationError(f"That file is too big. The limit is {settings.MAX_UPLOAD_MB} MB.")
    if upload.size == 0:
        raise serializers.ValidationError("That file is empty.")
    return upload


def extract_text(upload, name):
    """Best effort: text from PDFs, Word files and plain-text files. Never fails the upload."""
    suffix = PurePath(name).suffix.lower()
    try:
        upload.seek(0)
        data = upload.read()
        upload.seek(0)
        if suffix == ".pdf":
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(data))
            text = "\n".join((page.extract_text() or "") for page in reader.pages[:200])
        elif suffix == ".docx":
            from docx import Document

            text = "\n".join(p.text for p in Document(io.BytesIO(data)).paragraphs)
        elif suffix in TEXT_TYPES:
            text = data.decode("utf-8", errors="ignore")
        else:
            return ""
    except Exception:  # noqa: BLE001 - a broken file still uploads, it just isn't searchable
        return ""
    return text.replace("\x00", "")[:TEXT_LIMIT]


def is_inline(content_type):
    return any(content_type.startswith(t) for t in INLINE_TYPES)
