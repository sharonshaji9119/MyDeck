from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response


@api_view(["GET"])
@authentication_classes([])
@permission_classes([])
@ensure_csrf_cookie
def health(request):
    """Cheap "are you awake?" check.

    The front end calls this first: free hosts sleep when unused, so the app
    shows a wake-up screen until this answers. It also hands out the CSRF cookie.
    """
    return Response({"status": "ok"})
