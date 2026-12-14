from datetime import timedelta

from django.core.validators import MaxValueValidator
from django.db import models
from django.utils import timezone

from core.models import OwnedModel


class Project(OwnedModel):
    class Status(models.TextChoices):
        IDEA = "idea", "Idea"
        ACTIVE = "active", "In progress"
        PAUSED = "paused", "Paused"
        DONE = "done", "Done"

    name = models.CharField(max_length=100)
    description = models.CharField(max_length=300, blank=True)
    notes = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE, db_index=True)
    progress = models.PositiveSmallIntegerField(default=0, validators=[MaxValueValidator(100)])
    tech = models.CharField("tech used", max_length=200, blank=True)
    # A short list of {"label": "...", "url": "https://..."}.
    links = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["-updated_at", "-id"]

    def __str__(self):
        return self.name

    def progress_now(self) -> tuple[int, bool]:
        """(percent, counted?) - ticked milestones and tasks out of all of them.

        With nothing to count, the percent is the one you set by hand.
        """
        ticks = [m.done for m in self.milestones.all()] + [t.status == "done" for t in self.tasks.all()]
        if not ticks:
            return self.progress, False
        return sum(ticks) * 100 // len(ticks), True  # 100 only when everything is ticked


class Milestone(OwnedModel):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="milestones")
    title = models.CharField(max_length=200)
    done = models.BooleanField(default=False)
    due_date = models.DateField(null=True, blank=True)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["position", "id"]

    def __str__(self):
        return self.title


class Task(OwnedModel):
    class Status(models.TextChoices):
        TODO = "todo", "To do"
        DOING = "doing", "In progress"
        REVIEW = "review", "In review"
        DONE = "done", "Done"

    class Priority(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        HIGH = "high", "High"

    class Repeat(models.TextChoices):
        NONE = "", "Does not repeat"
        DAILY = "daily", "Every day"
        WEEKLY = "weekly", "Every week"
        MONTHLY = "monthly", "Every month"

    title = models.CharField(max_length=200)
    notes = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.TODO, db_index=True)
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)
    project = models.ForeignKey(Project, on_delete=models.SET_NULL, null=True, blank=True, related_name="tasks")
    due_date = models.DateField(null=True, blank=True, db_index=True)
    due_time = models.TimeField(null=True, blank=True)
    remind_at = models.DateTimeField(null=True, blank=True)
    repeat = models.CharField(max_length=10, choices=Repeat.choices, default=Repeat.NONE, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True, db_index=True)
    position = models.IntegerField(default=0)

    class Meta:
        ordering = ["position", "due_date", "id"]

    def __str__(self):
        return self.title

    def next_due(self):
        """The due date of the next copy of a repeating task."""
        if not self.due_date or not self.repeat:
            return None
        if self.repeat == self.Repeat.DAILY:
            return self.due_date + timedelta(days=1)
        if self.repeat == self.Repeat.WEEKLY:
            return self.due_date + timedelta(days=7)
        # Monthly: same day next month, or the month's last day (31 Jan -> 28 Feb).
        year = self.due_date.year + (self.due_date.month // 12)
        month = self.due_date.month % 12 + 1
        for day in (self.due_date.day, 30, 29, 28):
            try:
                return self.due_date.replace(year=year, month=month, day=day)
            except ValueError:
                continue
        return None


class TimeEntry(OwnedModel):
    """Time spent on a project, from the timer. A running timer has no end yet."""

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="time_entries")
    started_at = models.DateTimeField()
    ended_at = models.DateTimeField(null=True, blank=True)
    note = models.CharField(max_length=200, blank=True)

    class Meta:
        ordering = ["-started_at"]

    @property
    def seconds(self):
        end = self.ended_at or timezone.now()
        return max(0, int((end - self.started_at).total_seconds()))
