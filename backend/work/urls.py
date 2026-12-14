from rest_framework.routers import SimpleRouter

from .views import MilestoneViewSet, ProjectViewSet, TaskViewSet

router = SimpleRouter()
router.register("projects", ProjectViewSet, basename="project")
router.register("milestones", MilestoneViewSet, basename="milestone")
router.register("tasks", TaskViewSet, basename="task")
urlpatterns = router.urls
