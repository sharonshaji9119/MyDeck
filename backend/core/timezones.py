from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.utils import timezone


def zone_from(request):
    """The browser's time zone (?tz=Asia/Kolkata), so "today" matches the person's clock."""
    name = request.query_params.get("tz", "")
    try:
        return ZoneInfo(name) if name else timezone.get_current_timezone()
    except (ZoneInfoNotFoundError, ValueError):
        return timezone.get_current_timezone()
