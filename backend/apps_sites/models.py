from django.db import models
from django.db.models.functions import Lower

from core.models import OwnedModel


class Folder(OwnedModel):
    name = models.CharField(max_length=60)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["position", "name"]
        constraints = [
            models.UniqueConstraint("owner", Lower("name"), name="unique_folder_name_per_owner"),
        ]

    def __str__(self):
        return self.name


class App(OwnedModel):
    """A website or a piece of laptop software you use. Never a password."""

    class Kind(models.TextChoices):
        WEBSITE = "website", "Website"
        SOFTWARE = "software", "Software"

    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.WEBSITE)
    name = models.CharField(max_length=100)
    url = models.URLField(max_length=2000, blank=True)
    download_url = models.URLField(max_length=2000, blank=True)
    usage = models.CharField("what I use it for", max_length=200, blank=True)
    note = models.TextField(blank=True)
    folder = models.ForeignKey(Folder, on_delete=models.SET_NULL, null=True, blank=True, related_name="apps")
    pinned = models.BooleanField(default=False)
    open_count = models.PositiveIntegerField(default=0)
    last_opened_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-open_count", "name"]

    def __str__(self):
        return self.name


class AppOpen(OwnedModel):
    """One click on an app inside MyDeck (used for most-used and Activity)."""

    app = models.ForeignKey(App, on_delete=models.CASCADE, related_name="opens")

    class Meta:
        ordering = ["-created_at"]
