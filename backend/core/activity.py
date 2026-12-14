"""The Activity page: tasks done, focus time, learning and app use over 7, 30 or 90 days."""

import csv
from collections import Counter, defaultdict
from datetime import datetime, time, timedelta

from django.http import HttpResponse
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response

from apps_sites.models import AppOpen
from learning.models import LearningItem, ReviewLog
from work.models import Task, TimeEntry

from .timezones import zone_from

RANGES = (7, 30, 90)


def _window(request):
    days = request.query_params.get("range", "7")
    days = int(days) if days.isdigit() and int(days) in RANGES else 7
    tz = zone_from(request)
    today = timezone.localtime(timezone.now(), tz).date()
    first = today - timedelta(days=days - 1)
    start = datetime.combine(first, time.min, tzinfo=tz)
    return days, tz, today, first, start


def _by_day(datetimes, tz):
    return Counter(timezone.localtime(d, tz).date() for d in datetimes)


def _streaks(user, tz, today):
    """(current, best) runs of days with something learned or reviewed, over the last year."""
    since = datetime.combine(today - timedelta(days=366), time.min, tzinfo=tz)
    stamps = list(LearningItem.objects.filter(owner=user, created_at__gte=since).values_list("created_at", flat=True))
    stamps += list(ReviewLog.objects.filter(owner=user, created_at__gte=since).values_list("created_at", flat=True))
    days = {timezone.localtime(d, tz).date() for d in stamps}
    current = 0
    day = today if today in days else today - timedelta(days=1)
    while day in days:
        current += 1
        day -= timedelta(days=1)
    best = run = 0
    prev = None
    for d in sorted(days):
        run = run + 1 if prev and d - prev == timedelta(days=1) else 1
        best = max(best, run)
        prev = d
    return current, best


def collect(request):
    user = request.user
    days, tz, today, first, start = _window(request)
    prev_start = start - timedelta(days=days)
    dates = [first + timedelta(days=i) for i in range(days)]

    done = list(Task.objects.filter(owner=user, completed_at__gte=prev_start).values_list("completed_at", flat=True))
    learned = list(LearningItem.objects.filter(owner=user, created_at__gte=prev_start).values_list("created_at", flat=True))
    opens = list(AppOpen.objects.filter(owner=user, created_at__gte=prev_start).select_related("app"))
    entries = list(TimeEntry.objects.filter(owner=user, started_at__gte=prev_start).select_related("project"))

    def split(stamps):
        now_part = [d for d in stamps if d >= start]
        return now_part, len(stamps) - len(now_part)

    done_now, done_prev = split(done)
    learned_now, learned_prev = split(learned)
    opens_now = [o for o in opens if o.created_at >= start]
    entries_now = [e for e in entries if e.started_at >= start]
    minutes_prev = sum(e.seconds for e in entries if e.started_at < start) // 60

    done_day = _by_day(done_now, tz)
    learned_day = _by_day(learned_now, tz)
    opens_day = _by_day([o.created_at for o in opens_now], tz)
    minutes_day = defaultdict(int)
    per_project = defaultdict(lambda: {"seconds": 0})
    for e in entries_now:
        minutes_day[timezone.localtime(e.started_at, tz).date()] += e.seconds
        row = per_project[e.project_id]
        row.update(id=e.project_id, name=e.project.name)
        row["seconds"] += e.seconds
    apps = defaultdict(lambda: {"opens": 0})
    for o in opens_now:
        row = apps[o.app_id]
        row.update(id=o.app_id, name=o.app.name, url=o.app.url)
        row["opens"] += 1

    current, best = _streaks(user, tz, today)
    return {
        "range": days,
        "from": first.isoformat(),
        "to": today.isoformat(),
        "kpis": {
            "tasks_completed": {"value": len(done_now), "previous": done_prev},
            "focus_minutes": {"value": sum(e.seconds for e in entries_now) // 60, "previous": minutes_prev},
            "learning_added": {"value": len(learned_now), "previous": learned_prev},
            "apps_opened": {"value": len(opens_now), "previous": len(opens) - len(opens_now)},
        },
        "daily": [
            {
                "date": d.isoformat(),
                "tasks_completed": done_day.get(d, 0),
                "focus_minutes": minutes_day.get(d, 0) // 60,
                "learning_added": learned_day.get(d, 0),
                "apps_opened": opens_day.get(d, 0),
            }
            for d in dates
        ],
        "time_by_project": sorted(
            ({"id": r["id"], "name": r["name"], "minutes": r["seconds"] // 60} for r in per_project.values()),
            key=lambda r: -r["minutes"],
        ),
        "top_apps": sorted(apps.values(), key=lambda r: (-r["opens"], r["name"].lower()))[:8],
        "streak": {"current": current, "best": best},
    }


@api_view(["GET"])
def activity(request):
    return Response(collect(request))


@api_view(["GET"])
def activity_csv(request):
    data = collect(request)
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="mydeck-activity-{data["from"]}-to-{data["to"]}.csv"'
    writer = csv.writer(response)
    writer.writerow(["Date", "Tasks completed", "Focus minutes", "Learning items added", "Apps opened"])
    for d in data["daily"]:
        writer.writerow([d["date"], d["tasks_completed"], d["focus_minutes"], d["learning_added"], d["apps_opened"]])
    return response
