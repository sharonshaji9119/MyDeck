from rest_framework.routers import SimpleRouter

from .views import AppViewSet, FolderViewSet

router = SimpleRouter()
router.register("folders", FolderViewSet, basename="folder")
router.register("apps", AppViewSet, basename="app")
urlpatterns = router.urls
