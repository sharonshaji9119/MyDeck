from django.utils import timezone
from rest_framework import serializers

from core.api import OwnerScopedPrimaryKeyField, with_scheme

from .models import Milestone, Project, Task, TimeEntry


class MilestoneSerializer(serializers.ModelSerializer):
    project = OwnerScopedPrimaryKeyField(queryset=Project.objects.all())

    class Meta:
        model = Milestone
        fields = ["id", "project", "title", "done", "due_date", "position"]
        read_only_fields = ["id"]

    def validate_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Give the milestone a name.")
        return value


class ProjectSerializer(serializers.ModelSerializer):
    milestones = MilestoneSerializer(many=True, read_only=True)
    open_tasks = serializers.IntegerField(read_only=True, default=0)
    total_tasks = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Project
        fields = [
            "id", "name", "description", "notes", "status", "progress", "tech", "links",
            "milestones", "open_tasks", "total_tasks", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def to_representation(self, project):
        data = super().to_representation(project)
        data["progress"], data["auto_progress"] = project.progress_now()
        return data

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Give the project a name.")
        return value

    def validate_links(self, value):
        if not isinstance(value, list) or len(value) > 20:
            raise serializers.ValidationError("Add up to 20 links.")
        clean = []
        for item in value:
            if not isinstance(item, dict):
                raise serializers.ValidationError("Each link needs an address.")
            url = with_scheme(str(item.get("url", "")))
            label = str(item.get("label", "")).strip()[:80]
            if not url:
                continue
            serializers.URLField().run_validation(url)
            clean.append({"label": label, "url": url})
        return clean


class TaskSerializer(serializers.ModelSerializer):
    project = OwnerScopedPrimaryKeyField(queryset=Project.objects.all(), allow_null=True, required=False)
    project_name = serializers.CharField(source="project.name", read_only=True, default=None)

    class Meta:
        model = Task
        fields = [
            "id", "title", "notes", "status", "priority", "project", "project_name", "due_date", "due_time",
            "remind_at", "repeat", "completed_at", "position", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "completed_at", "created_at", "updated_at"]

    def validate_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Give the task a name.")
        return value

    def validate(self, attrs):
        repeat = attrs.get("repeat", self.instance.repeat if self.instance else "")
        due = attrs.get("due_date", self.instance.due_date if self.instance else None)
        if repeat and not due:
            raise serializers.ValidationError({"due_date": "A repeating task needs a due date."})
        return attrs

    def save(self, **kwargs):
        """Keep completed_at in step with Done, and make the next copy of a repeating task."""
        was_done = bool(self.instance and self.instance.status == Task.Status.DONE)
        status = self.validated_data.get("status", self.instance.status if self.instance else Task.Status.TODO)
        if status == Task.Status.DONE and not was_done:
            kwargs["completed_at"] = timezone.now()
        elif status != Task.Status.DONE:
            kwargs["completed_at"] = None
        task = super().save(**kwargs)
        if status == Task.Status.DONE and not was_done and task.repeat and task.next_due():
            Task.objects.create(
                owner=task.owner, title=task.title, notes=task.notes, priority=task.priority,
                project=task.project, due_date=task.next_due(), due_time=task.due_time, repeat=task.repeat,
                position=task.position,
            )
        return task


class TimeEntrySerializer(serializers.ModelSerializer):
    project = OwnerScopedPrimaryKeyField(queryset=Project.objects.all())
    project_name = serializers.CharField(source="project.name", read_only=True)
    seconds = serializers.IntegerField(read_only=True)

    class Meta:
        model = TimeEntry
        fields = ["id", "project", "project_name", "started_at", "ended_at", "note", "seconds"]
        read_only_fields = ["id"]

    def validate(self, attrs):
        start = attrs.get("started_at", self.instance.started_at if self.instance else None)
        end = attrs.get("ended_at", self.instance.ended_at if self.instance else None)
        if start is None:
            raise serializers.ValidationError({"started_at": "Say when you started."})
        if end and end <= start:
            raise serializers.ValidationError({"ended_at": "The end must be after the start."})
        if end and (end - start).total_seconds() > 24 * 3600:
            raise serializers.ValidationError({"ended_at": "One entry can be at most 24 hours."})
        return attrs
