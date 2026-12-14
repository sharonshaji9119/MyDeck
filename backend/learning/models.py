from django.db import models
from django.db.models.functions import Lower

from core.files import WithFile
from core.models import OwnedModel


class Topic(OwnedModel):
    """A folder for learning items, e.g. "Django" or "Networking"."""

    name = models.CharField(max_length=60)

    class Meta:
        ordering = ["name"]
        constraints = [models.UniqueConstraint("owner", Lower("name"), name="unique_topic_name_per_owner")]

    def __str__(self):
        return self.name


class Tag(OwnedModel):
    name = models.CharField(max_length=40)

    class Meta:
        ordering = ["name"]
        constraints = [models.UniqueConstraint("owner", Lower("name"), name="unique_tag_name_per_owner")]

    def __str__(self):
        return self.name


class LearningItem(WithFile, OwnedModel):
    class Kind(models.TextChoices):
        WORD = "word", "Word"
        CONCEPT = "concept", "Concept"
        NOTE = "note", "Note"
        VIDEO = "video", "Video"
        ARTICLE = "article", "Article"
        SCREENSHOT = "screenshot", "Screenshot"
        DOCUMENT = "document", "Document"
        CODE = "code", "Code"

    kind = models.CharField(max_length=12, choices=Kind.choices, default=Kind.NOTE, db_index=True)
    title = models.CharField(max_length=200)
    body = models.TextField(blank=True)
    url = models.URLField(max_length=2000, blank=True)
    language = models.CharField(max_length=40, blank=True)
    topic = models.ForeignKey(Topic, on_delete=models.SET_NULL, null=True, blank=True, related_name="items")
    tags = models.ManyToManyField(Tag, blank=True, related_name="items")
    preview_title = models.CharField(max_length=200, blank=True)
    preview_description = models.CharField(max_length=400, blank=True)
    preview_image = models.URLField(max_length=1000, blank=True)
    # Flashcards: the title is the front, the body is the back.
    flashcard = models.BooleanField(default=False)
    box = models.PositiveSmallIntegerField(default=0)
    next_review = models.DateField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.title


class ReviewLog(OwnedModel):
    """One flashcard answer (feeds the learning streak)."""

    item = models.ForeignKey(LearningItem, on_delete=models.CASCADE, related_name="reviews")
    knew = models.BooleanField()

    class Meta:
        ordering = ["-created_at"]
