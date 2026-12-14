from rest_framework.routers import SimpleRouter

from .views import LearningItemViewSet, TagViewSet, TopicViewSet

router = SimpleRouter()
router.register("topics", TopicViewSet, basename="topic")
router.register("tags", TagViewSet, basename="tag")
router.register("learning", LearningItemViewSet, basename="learning")
urlpatterns = router.urls
