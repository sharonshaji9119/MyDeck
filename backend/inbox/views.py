from core.api import OwnedViewSet

from .models import InboxItem
from .serializers import InboxItemSerializer


class InboxItemViewSet(OwnedViewSet):
    queryset = InboxItem.objects.all()
    serializer_class = InboxItemSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        status = self.request.query_params.get("status")
        kind = self.request.query_params.get("kind")
        if status in InboxItem.Status.values:
            qs = qs.filter(status=status)
        if kind in InboxItem.Kind.values:
            qs = qs.filter(kind=kind)
        return qs

    def perform_destroy(self, instance):
        if instance.file:
            instance.file.delete(save=False)
        instance.delete()
