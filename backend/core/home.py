from datetime import timedelta

from django.db.models.functions import TruncDate
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps_sites.models import App, AppOpen
from apps_sites.serializers import AppSerializer
from inbox.models import InboxItem
from inbox.serializers import InboxItemSerializer
from learning.models import LearningItem
from work.models import Project, Task
from work.serializers import TaskSerializer

from .activity import _streaks
from .timezones import zone_from


def week_start(now, tz):
    """Monday 00:00 of the current week, in the given time zone."""
    local = timezone.localtime(now, tz)
    monday = local - timedelta(days=local.weekday())
    return monday.replace(hour=0, minute=0, second=0, microsecond=0)


def per_day(qs, since, tz):
    rows = (
        qs.filter(created_at__gte=since)
        .annotate(day=TruncDate("created_at", tzinfo=tz))
        .values("day")
        .annotate(n=Count("id"))
    )
    return {row["day"]: row["n"] for row in rows}


@api_view(["GET"])
def home_summary(request):
    """Everything the Home dashboard and Overview need, in one call."""
    user = request.user
    tz = zone_from(request)
    start = week_start(timezone.now(), tz)

    inbox = InboxItem.objects.filter(owner=user)
    apps = App.objects.filter(owner=user)
    opens = AppOpen.objects.filter(owner=user)
    tasks = Task.objects.filter(owner=user).select_related("project")
    projects = Project.objects.filter(owner=user)
    today = timezone.localtime(timezone.now(), tz).date()
    due_today = tasks.exclude(status=Task.Status.DONE).filter(due_date__lte=today)

    captured = per_day(inbox, start, tz)
    opened = per_day(opens, start, tz)
    done_rows = (
        tasks.filter(completed_at__gte=start)
        .annotate(day=TruncDate("completed_at", tzinfo=tz))
        .values("day")
        .annotate(n=Count("id"))
    )
    done = {row["day"]: row["n"] for row in done_rows}
    days = [(start + timedelta(days=i)).date() for i in range(7)]

    context = {"request": request}
    return Response(
        {
            "inbox_new": inbox.filter(status=InboxItem.Status.NEW).count(),
            "captured_this_week": inbox.filter(created_at__gte=start).count(),
            "apps_saved": apps.count(),
            "app_opens_this_week": opens.filter(created_at__gte=start).count(),
            "tasks_due_today": due_today.count(),
            "tasks_done_this_week": tasks.filter(completed_at__gte=start).count(),
            "active_projects": projects.filter(status=Project.Status.ACTIVE).count(),
            "learning_streak": _streaks(user, tz, today)[0],
            "learning_items": LearningItem.objects.filter(owner=user).count(),
            "cards_due": LearningItem.objects.filter(owner=user, flashcard=True)
            .filter(Q(next_review__isnull=True) | Q(next_review__lte=today))
            .count(),
            "week": [
                {
                    "date": d.isoformat(),
                    "captured": captured.get(d, 0),
                    "opens": opened.get(d, 0),
                    "done": done.get(d, 0),
                } for d in days
            ],
            "pinned_apps": AppSerializer(apps.filter(pinned=True)[:8], many=True, context=context).data,
            "projects": [
                {
                    "id": p.id, "name": p.name, "description": p.description, "status": p.status,
                    "progress": p.progress_now()[0], "tech": p.tech, "updated_at": p.updated_at,
                    "open_tasks": p.open_tasks,
                }
                for p in projects.exclude(status=Project.Status.DONE)
                .annotate(open_tasks=Count("tasks", filter=~Q(tasks__status=Task.Status.DONE)))
                .prefetch_related("milestones", "tasks")
                .order_by("-updated_at")[:5]
            ],
            "today_tasks": TaskSerializer(
                due_today.order_by("due_date", "due_time", "id")[:8], many=True, context=context
            ).data,
            "recent_inbox": InboxItemSerializer(
                inbox.filter(status=InboxItem.Status.NEW)[:5], many=True, context=context
            ).data,
        }
    )
