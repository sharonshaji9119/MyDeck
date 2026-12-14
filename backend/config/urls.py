from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("core.urls")),
    path("api/", include("accounts.urls")),
    path("api/", include("inbox.urls")),
    path("api/", include("apps_sites.urls")),
    path("api/", include("work.urls")),
    path("api/", include("learning.urls")),
    # Login API used by the React app (browser) and later the Android app.
    path("_allauth/", include("allauth.headless.urls")),
    # Google / GitHub send people back here after they approve the login.
    path("accounts/", include("allauth.urls")),
]
