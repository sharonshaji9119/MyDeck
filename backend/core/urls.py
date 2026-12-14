from django.urls import path

from . import views
from .activity import activity, activity_csv
from .backup import download_backup, restore_backup
from .file_views import download
from .search import search
from .home import home_summary

urlpatterns = [
    path("health/", views.health, name="health"),
    path("home/", home_summary, name="home"),
    path("files/<str:kind>/<int:pk>/", download, name="file"),
    path("search/", search, name="search"),
    path("activity/", activity, name="activity"),
    path("activity/export/", activity_csv, name="activity-csv"),
    path("backup/", download_backup, name="backup"),
    path("backup/restore/", restore_backup, name="backup-restore"),
]
