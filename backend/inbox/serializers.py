from rest_framework import serializers

from django.urls import reverse

from core.api import with_scheme
from core.files import check_upload

from .models import InboxItem


class InboxItemSerializer(serializers.ModelSerializer):
    # Accept addresses without https:// and fix them before URL validation.
    url = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    upload = serializers.FileField(write_only=True, required=False)
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = InboxItem
        fields = [
            "id", "kind", "text", "url", "title", "status", "upload", "file_url", "file_name", "file_size",
            "file_type", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "file_name", "file_size", "file_type", "created_at", "updated_at"]

    def get_file_url(self, obj):
        return reverse("file", args=["inbox", obj.pk]) if obj.file else None

    def validate_upload(self, value):
        return check_upload(value)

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
        has_file = bool(attrs.get("upload") or (instance and instance.file))
        if kind == InboxItem.Kind.LINK and not url:
            raise serializers.ValidationError({"url": "Add the link's address."})
        if kind in (InboxItem.Kind.FILE, InboxItem.Kind.VOICE) and not has_file:
            raise serializers.ValidationError({"upload": "Add a file first."})
        if not text and not url and not has_file:
            raise serializers.ValidationError({"text": "Write something first."})
        return attrs

    def create(self, validated):
        upload = validated.pop("upload", None)
        item = InboxItem(**validated)
        if upload:
            item.attach(upload)
        item.save()
        return item

    def update(self, instance, validated):
        upload = validated.pop("upload", None)
        if upload:
            if instance.file:
                instance.file.delete(save=False)
            instance.attach(upload)
        return super().update(instance, validated)
