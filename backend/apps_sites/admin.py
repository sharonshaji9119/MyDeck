from django.contrib import admin

from .models import App, Folder


@admin.register(Folder)
class FolderAdmin(admin.ModelAdmin):
    list_display = ["name", "owner", "position"]


@admin.register(App)
class AppAdmin(admin.ModelAdmin):
    list_display = ["name", "kind", "folder", "open_count", "pinned", "owner"]
    list_filter = ["kind", "pinned"]
