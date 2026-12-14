from django.db import models

from core.files import WithFile
from core.models import OwnedModel


class InboxItem(WithFile, OwnedModel):
    """Anything captured quickly, to be sorted later."""

    class Kind(models.TextChoices):
        NOTE = "note", "Note"
        LINK = "link", "Link"
        IDEA = "idea", "Idea"
        TASK = "task", "Task"
        FILE = "file", "File"
        VOICE = "voice", "Voice note"

    class Status(models.TextChoices):
        NEW = "new", "To sort"
        SORTED = "sorted", "Sorted"
        ARCHIVED = "archived", "Archived"

    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.NOTE)
    text = models.TextField(blank=True)
    url = models.URLField(max_length=2000, blank=True)
    title = models.CharField(max_length=200, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.NEW, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.title or self.url or self.file_name or self.text[:60]
