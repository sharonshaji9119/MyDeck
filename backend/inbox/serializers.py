from rest_framework import serializers

from core.api import with_scheme

from .models import InboxItem


class InboxItemSerializer(serializers.ModelSerializer):
    # Accept addresses without https:// and fix them before URL validation.
    url = serializers.CharField(max_length=2000, required=False, allow_blank=True)

    class Meta:
        model = InboxItem
        fields = ["id", "kind", "text", "url", "title", "status", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_url(self, value):
        value = with_scheme(value)
        if value:
            serializers.URLField().run_validation(value)
        return value

    def validate(self, attrs):
        instance = self.instance
        text = attrs.get("text", instance.text if instance else "").strip()
        url = attrs.get("url", instance.url if instance else "")
        kind = attrs.get("kind", instance.kind if instance else InboxItem.Kind.NOTE)
        if "text" in attrs:
            attrs["text"] = text
        if kind == InboxItem.Kind.LINK and not url:
            raise serializers.ValidationError({"url": "Add the link's address."})
        if not text and not url:
            raise serializers.ValidationError({"text": "Write something first."})
        return attrs
