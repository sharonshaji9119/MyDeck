from django.urls import reverse
from rest_framework import serializers

from core.api import OwnerScopedPrimaryKeyField, with_scheme
from core.files import check_upload

from .models import LearningItem, Tag, Topic

FLASHCARD_KINDS = {LearningItem.Kind.WORD, LearningItem.Kind.CONCEPT}


class TopicSerializer(serializers.ModelSerializer):
    item_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Topic
        fields = ["id", "name", "item_count"]
        read_only_fields = ["id"]

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Give the topic a name.")
        clash = Topic.objects.filter(owner=self.context["request"].user, name__iexact=value)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("You already have a topic with this name.")
        return value


class LearningItemSerializer(serializers.ModelSerializer):
    topic = OwnerScopedPrimaryKeyField(queryset=Topic.objects.all(), allow_null=True, required=False)
    topic_name = serializers.CharField(source="topic.name", read_only=True, default=None)
    tags = serializers.ListField(child=serializers.CharField(max_length=40), required=False, max_length=20, write_only=True)
    url = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    title = serializers.CharField(max_length=200, required=False, allow_blank=True)
    upload = serializers.FileField(write_only=True, required=False)
    remove_file = serializers.BooleanField(write_only=True, required=False, default=False)
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = LearningItem
        fields = [
            "id", "kind", "title", "body", "url", "language", "topic", "topic_name", "tags",
            "preview_title", "preview_description", "preview_image",
            "flashcard", "box", "next_review",
            "file_url", "file_name", "file_size", "file_type", "upload", "remove_file",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "preview_title", "preview_description", "preview_image", "box", "next_review",
            "file_name", "file_size", "file_type", "created_at", "updated_at",
        ]

    def get_file_url(self, obj):
        return reverse("file", args=["learning", obj.pk]) if obj.file else None

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["tags"] = sorted(t.name for t in instance.tags.all())
        return data

    def validate_url(self, value):
        value = with_scheme(value)
        if value:
            serializers.URLField().run_validation(value)
        return value

    def validate_upload(self, value):
        return check_upload(value)

    def validate_tags(self, value):
        seen = {}
        for name in value:
            clean = " ".join(name.strip().lstrip("#").split())[:40]
            if clean:
                seen.setdefault(clean.lower(), clean)
        return list(seen.values())

    def validate(self, attrs):
        inst = self.instance
        title = attrs.get("title", inst.title if inst else "").strip()
        upload = attrs.get("upload")
        url = attrs.get("url", inst.url if inst else "")
        if not title:
            if upload:
                title = upload.name.rsplit("/", 1)[-1][:200]
            elif url:
                title = url[:200]
            else:
                raise serializers.ValidationError({"title": "Give it a title."})
        attrs["title"] = title
        if not inst and "flashcard" not in attrs:
            attrs["flashcard"] = attrs.get("kind", LearningItem.Kind.NOTE) in FLASHCARD_KINDS
        return attrs

    def _apply(self, item, tags, upload, remove_file):
        user = self.context["request"].user
        if upload:
            if item.file:
                item.file.delete(save=False)
            item.attach(upload)
            item.save()
        elif remove_file and item.file:
            item.file.delete(save=False)
            item.file_name, item.file_size, item.file_type, item.file_text = "", 0, "", ""
            item.save()
        if tags is not None:
            objs = []
            for name in tags:
                tag = Tag.objects.filter(owner=user, name__iexact=name).first() or Tag.objects.create(owner=user, name=name)
                objs.append(tag)
            item.tags.set(objs)
        return item

    def create(self, validated):
        tags = validated.pop("tags", None)
        upload = validated.pop("upload", None)
        validated.pop("remove_file", None)
        item = super().create(validated)
        return self._apply(item, tags, upload, False)

    def update(self, instance, validated):
        tags = validated.pop("tags", None)
        upload = validated.pop("upload", None)
        remove_file = validated.pop("remove_file", False)
        if validated.get("flashcard") and not instance.flashcard:
            validated["box"], validated["next_review"] = 0, None
        item = super().update(instance, validated)
        return self._apply(item, tags, upload, remove_file)
