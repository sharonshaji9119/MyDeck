from rest_framework.routers import SimpleRouter

from .views import MilestoneViewSet, ProjectViewSet, TaskViewSet, TimeEntryViewSet

router = SimpleRouter()
router.register("projects", ProjectViewSet, basename="project")
router.register("milestones", MilestoneViewSet, basename="milestone")
router.register("tasks", TaskViewSet, basename="task")
router.register("time", TimeEntryViewSet, basename="time")
urlpatterns = router.urls
