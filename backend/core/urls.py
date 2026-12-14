from django.urls import path

from . import views
from .file_views import download
from .home import home_summary

urlpatterns = [
    path("health/", views.health, name="health"),
    path("home/", home_summary, name="home"),
    path("files/<str:kind>/<int:pk>/", download, name="file"),
]
