from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.response import Response

from core.api import OwnedViewSet
from core.timezones import zone_from

from .models import Milestone, Project, Task, TimeEntry
from .serializers import MilestoneSerializer, ProjectSerializer, TaskSerializer, TimeEntrySerializer


class ProjectViewSet(OwnedViewSet):
    queryset = Project.objects.all()
    serializer_class = ProjectSerializer

    def get_queryset(self):
        qs = super().get_queryset().prefetch_related("milestones", "tasks").annotate(
            total_tasks=Count("tasks", distinct=True),
            open_tasks=Count("tasks", filter=~Q(tasks__status=Task.Status.DONE), distinct=True),
        )
        status = self.request.query_params.get("status")
        if status in Project.Status.values:
            qs = qs.filter(status=status)
        return qs


class MilestoneViewSet(OwnedViewSet):
    queryset = Milestone.objects.all()
    serializer_class = MilestoneSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        project = self.request.query_params.get("project")
        if project and project.isdigit():
            qs = qs.filter(project_id=int(project))
        return qs


class TaskViewSet(OwnedViewSet):
    queryset = Task.objects.all()
    serializer_class = TaskSerializer

    def get_queryset(self):
        qs = super().get_queryset().select_related("project")
        p = self.request.query_params
        if p.get("status") in Task.Status.values:
            qs = qs.filter(status=p["status"])
        if p.get("open") == "true":
            qs = qs.exclude(status=Task.Status.DONE)
        if p.get("priority") in Task.Priority.values:
            qs = qs.filter(priority=p["priority"])
        project = p.get("project")
        if project == "none":
            qs = qs.filter(project__isnull=True)
        elif project and project.isdigit():
            qs = qs.filter(project_id=int(project))
        today = timezone.localtime(timezone.now(), zone_from(self.request)).date()
        due = p.get("due")
        if due == "today":
            # Today's list also keeps overdue tasks that are not done yet.
            qs = qs.filter(Q(due_date=today) | Q(due_date__lt=today, completed_at__isnull=True))
        elif due == "week":
            monday = today - timedelta(days=today.weekday())
            qs = qs.filter(due_date__gte=monday, due_date__lte=monday + timedelta(days=6))
        elif due == "overdue":
            qs = qs.filter(due_date__lt=today).exclude(status=Task.Status.DONE)
        if p.get("reminders") == "upcoming":
            # Open tasks with a reminder from 12 hours ago to 8 days ahead (for notifications).
            now = timezone.now()
            qs = qs.exclude(status=Task.Status.DONE).filter(
                remind_at__gte=now - timedelta(hours=12), remind_at__lte=now + timedelta(days=8)
            ).order_by("remind_at")
        try:
            if p.get("from"):
                qs = qs.filter(due_date__gte=serializers.DateField().to_internal_value(p["from"]))
            if p.get("to"):
                qs = qs.filter(due_date__lte=serializers.DateField().to_internal_value(p["to"]))
        except serializers.ValidationError:
            qs = qs.none()
        return qs


class TimeEntryViewSet(OwnedViewSet):
    """The project timer. Only one timer runs at a time: starting one stops the other."""

    queryset = TimeEntry.objects.select_related("project")
    serializer_class = TimeEntrySerializer

    def get_queryset(self):
        qs = super().get_queryset()
        project = self.request.query_params.get("project")
        if project and project.isdigit():
            qs = qs.filter(project_id=int(project))
        return qs[:200] if self.action == "list" else qs

    def _stop_running(self):
        now = timezone.now()
        for entry in TimeEntry.objects.filter(owner=self.request.user, ended_at__isnull=True):
            entry.ended_at = min(now, entry.started_at + timedelta(hours=24))
            entry.save(update_fields=["ended_at", "updated_at"])

    @action(detail=False, methods=["get"])
    def running(self, request):
        entry = super().get_queryset().filter(ended_at__isnull=True).first()
        return Response(self.get_serializer(entry).data if entry else None)

    @action(detail=False, methods=["post"])
    def start(self, request):
        serializer = self.get_serializer(
            data={"project": request.data.get("project"), "note": request.data.get("note", ""), "started_at": timezone.now()}
        )
        serializer.is_valid(raise_exception=True)
        self._stop_running()
        entry = serializer.save(owner=request.user)
        return Response(self.get_serializer(entry).data, status=201)

    @action(detail=False, methods=["post"])
    def stop(self, request):
        self._stop_running()
        return Response(None, status=204)
