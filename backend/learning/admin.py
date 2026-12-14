from django.contrib import admin

from .models import LearningItem, Tag, Topic

admin.site.register(Topic)
admin.site.register(Tag)


@admin.register(LearningItem)
class LearningItemAdmin(admin.ModelAdmin):
    list_display = ["title", "kind", "topic", "flashcard", "owner"]
    list_filter = ["kind", "flashcard"]
