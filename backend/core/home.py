from datetime import timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.db.models.functions import TruncDate
from django.db.models import Count
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps_sites.models import App, AppOpen
from apps_sites.serializers import AppSerializer
from inbox.models import InboxItem
from inbox.serializers import InboxItemSerializer


def zone_from(request):
    """The browser's time zone (?tz=Asia/Kolkata), so "today" matches the person's clock."""
    name = request.query_params.get("tz", "")
    try:
        return ZoneInfo(name) if name else timezone.get_current_timezone()
    except (ZoneInfoNotFoundError, ValueError):
        return timezone.get_current_timezone()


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

    captured = per_day(inbox, start, tz)
    opened = per_day(opens, start, tz)
    days = [(start + timedelta(days=i)).date() for i in range(7)]

    context = {"request": request}
    return Response(
        {
            "inbox_new": inbox.filter(status=InboxItem.Status.NEW).count(),
            "captured_this_week": inbox.filter(created_at__gte=start).count(),
            "apps_saved": apps.count(),
            "app_opens_this_week": opens.filter(created_at__gte=start).count(),
            "week": [
                {"date": d.isoformat(), "captured": captured.get(d, 0), "opens": opened.get(d, 0)} for d in days
            ],
            "pinned_apps": AppSerializer(apps.filter(pinned=True)[:8], many=True, context=context).data,
            "recent_inbox": InboxItemSerializer(
                inbox.filter(status=InboxItem.Status.NEW)[:5], many=True, context=context
            ).data,
        }
    )
