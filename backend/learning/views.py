from datetime import timedelta

from django.db.models import Count, F, Q
from django.utils import timezone
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from core.api import OwnedViewSet
from core.preview import fetch_preview
from core.timezones import zone_from

from .models import LearningItem, ReviewLog, Tag, Topic
from .serializers import LearningItemSerializer, TopicSerializer

# Days until a card comes back, by box (Leitner system): knew it -> next box.
INTERVALS = [1, 2, 4, 8, 16, 32]


class TopicViewSet(OwnedViewSet):
    queryset = Topic.objects.all()
    serializer_class = TopicSerializer

    def get_queryset(self):
        return super().get_queryset().annotate(item_count=Count("items"))


class TagViewSet(mixins.ListModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """Your tags with how many items use each (made by tagging items)."""

    queryset = Tag.objects.all()

    class _Out(serializers.ModelSerializer):
        item_count = serializers.IntegerField(read_only=True)

        class Meta:
            model = Tag
            fields = ["id", "name", "item_count"]

    serializer_class = _Out

    def get_queryset(self):
        return Tag.objects.filter(owner=self.request.user).annotate(item_count=Count("items")).filter(item_count__gt=0)


def add_preview(item):
    if not item.url:
        return
    preview = fetch_preview(item.url)
    item.preview_title = preview.get("title", "")[:200]
    item.preview_description = preview.get("description", "")[:400]
    item.preview_image = preview.get("image", "")[:1000]
    fields = ["preview_title", "preview_description", "preview_image"]
    if item.preview_title and item.title == item.url[:200]:
        # Saved with only a link: use the page's own title.
        item.title = item.preview_title
        fields.append("title")
    item.save(update_fields=fields)


class LearningItemViewSet(OwnedViewSet):
    queryset = LearningItem.objects.all()
    serializer_class = LearningItemSerializer

    def get_queryset(self):
        qs = super().get_queryset().select_related("topic").prefetch_related("tags")
        p = self.request.query_params
        if p.get("kind") in LearningItem.Kind.values:
            qs = qs.filter(kind=p["kind"])
        topic = p.get("topic")
        if topic == "none":
            qs = qs.filter(topic__isnull=True)
        elif topic and topic.isdigit():
            qs = qs.filter(topic_id=int(topic))
        if p.get("tag"):
            qs = qs.filter(tags__name__iexact=p["tag"])
        if p.get("q"):
            q = p["q"].strip()
            qs = qs.filter(Q(title__icontains=q) | Q(body__icontains=q) | Q(tags__name__icontains=q)).distinct()
        return qs

    def perform_create(self, serializer):
        item = serializer.save(owner=self.request.user)
        add_preview(item)

    def perform_update(self, serializer):
        old_url = serializer.instance.url
        item = serializer.save()
        if item.url != old_url:
            add_preview(item)

    def perform_destroy(self, instance):
        if instance.file:
            instance.file.delete(save=False)
        instance.delete()

    def _today(self):
        return timezone.localtime(timezone.now(), zone_from(self.request)).date()

    @action(detail=False, methods=["get"])
    def review(self, request):
        """Flashcards due today (new cards first)."""
        today = self._today()
        due = (
            self.get_queryset()
            .filter(flashcard=True)
            .filter(Q(next_review__isnull=True) | Q(next_review__lte=today))
            .order_by(F("next_review").asc(nulls_first=True), "box", "id")[:50]
        )
        return Response(self.get_serializer(due, many=True).data)

    @action(detail=True, methods=["post"], url_path="review")
    def answer(self, request, pk=None):
        """{"knew": true} moves the card up a box; false sends it back to the start."""
        item = self.get_object()
        knew = request.data.get("knew") in (True, "true", "1", 1)
        item.box = min(item.box + 1, len(INTERVALS) - 1) if knew else 0
        item.next_review = self._today() + timedelta(days=INTERVALS[item.box] if knew else 1)
        item.save(update_fields=["box", "next_review", "updated_at"])
        ReviewLog.objects.create(owner=request.user, item=item, knew=knew)
        return Response(self.get_serializer(item).data)

