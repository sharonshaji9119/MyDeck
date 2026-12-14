from django.contrib import admin

from .models import InboxItem


@admin.register(InboxItem)
class InboxItemAdmin(admin.ModelAdmin):
    list_display = ["__str__", "kind", "status", "owner", "created_at"]
    list_filter = ["kind", "status"]
