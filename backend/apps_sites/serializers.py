from rest_framework import serializers

from core.api import OwnerScopedPrimaryKeyField, with_scheme

from .models import App, Folder


class FolderSerializer(serializers.ModelSerializer):
    app_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Folder
        fields = ["id", "name", "position", "app_count"]
        read_only_fields = ["id", "app_count"]

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Give the folder a name.")
        user = self.context["request"].user
        clash = Folder.objects.filter(owner=user, name__iexact=value)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("You already have a folder with this name.")
        return value


class SchemeURLField(serializers.CharField):
    """A web address that may be typed without https://."""

    def __init__(self, **kwargs):
        kwargs.setdefault("max_length", 2000)
        kwargs.setdefault("required", False)
        kwargs.setdefault("allow_blank", True)
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        value = with_scheme(super().to_internal_value(data))
        if value:
            serializers.URLField().run_validation(value)
        return value


class AppSerializer(serializers.ModelSerializer):
    folder = OwnerScopedPrimaryKeyField(queryset=Folder.objects.all(), allow_null=True, required=False)
    url = SchemeURLField()
    download_url = SchemeURLField()

    class Meta:
        model = App
        fields = [
            "id", "kind", "name", "url", "download_url", "usage", "note", "folder",
            "pinned", "open_count", "last_opened_at", "created_at",
        ]
        read_only_fields = ["id", "open_count", "last_opened_at", "created_at"]

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Give it a name.")
        return value
