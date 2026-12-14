from django.urls import path

from . import views
from .home import home_summary

urlpatterns = [
    path("health/", views.health, name="health"),
    path("home/", home_summary, name="home"),
]
