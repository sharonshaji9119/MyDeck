from django.contrib import admin

from .models import Milestone, Project, Task

admin.site.register(Project)
admin.site.register(Milestone)


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ["title", "status", "priority", "due_date", "project", "owner"]
    list_filter = ["status", "priority"]
