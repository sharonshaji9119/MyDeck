from rest_framework import serializers, viewsets


class OwnedViewSet(viewsets.ModelViewSet):
    """CRUD that only ever sees the logged-in person's own rows.

    Another person's id simply isn't found (404), so nobody can read or
    change someone else's data by guessing ids.
    """

    def get_queryset(self):
        return super().get_queryset().filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class OwnerScopedPrimaryKeyField(serializers.PrimaryKeyRelatedField):
    """A link to another of your own rows (e.g. an app's folder)."""

    def get_queryset(self):
        request = self.context.get("request")
        if request is None or not request.user.is_authenticated:
            return super().get_queryset().none()
        return super().get_queryset().filter(owner=request.user)


def with_scheme(url: str) -> str:
    """'youtube.com/x' -> 'https://youtube.com/x' (leave real schemes alone)."""
    url = (url or "").strip()
    if url and "://" not in url and not url.startswith(("mailto:", "tel:")):
        url = "https://" + url
    return url
