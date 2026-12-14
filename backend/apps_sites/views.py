from django.db.models import Count, F
from django.utils import timezone
from rest_framework.decorators import action
from rest_framework.response import Response

from core.api import OwnedViewSet

from .models import App, AppOpen, Folder
from .serializers import AppSerializer, FolderSerializer


class FolderViewSet(OwnedViewSet):
    queryset = Folder.objects.all()
    serializer_class = FolderSerializer

    def get_queryset(self):
        return super().get_queryset().annotate(app_count=Count("apps"))


class AppViewSet(OwnedViewSet):
    queryset = App.objects.all()
    serializer_class = AppSerializer

    def get_queryset(self):
        qs = super().get_queryset().select_related("folder")
        params = self.request.query_params
        folder = params.get("folder")
        if folder == "none":
            qs = qs.filter(folder__isnull=True)
        elif folder and folder.isdigit():
            qs = qs.filter(folder_id=int(folder))
        if params.get("kind") in App.Kind.values:
            qs = qs.filter(kind=params["kind"])
        if params.get("pinned") == "true":
            qs = qs.filter(pinned=True)
        return qs

    @action(detail=True, methods=["post"])
    def open(self, request, pk=None):
        """Count one open (clicks inside MyDeck only)."""
        app = self.get_object()
        now = timezone.now()
        App.objects.filter(pk=app.pk).update(open_count=F("open_count") + 1, last_opened_at=now)
        AppOpen.objects.create(owner=request.user, app=app)
        app.refresh_from_db()
        return Response(self.get_serializer(app).data)
