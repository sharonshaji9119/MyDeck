from django.core.files.storage import FileSystemStorage
from django.http import FileResponse, Http404, HttpResponseRedirect
from rest_framework.decorators import api_view

from inbox.models import InboxItem
from learning.models import LearningItem

from .files import is_inline

MODELS = {"inbox": InboxItem, "learning": LearningItem}


@api_view(["GET"])
def download(request, kind, pk):
    """Your own uploaded file. Anyone else's id is "not found"."""
    model = MODELS.get(kind)
    if model is None:
        raise Http404
    item = model.objects.filter(owner=request.user, pk=pk).first()
    if item is None or not item.file:
        raise Http404
    if not isinstance(item.file.storage, FileSystemStorage):
        # Cloud storage: a short-lived private link straight to the file.
        return HttpResponseRedirect(item.file.url)
    inline = is_inline(item.file_type) and request.query_params.get("download") != "1"
    response = FileResponse(
        item.file.open("rb"),
        as_attachment=not inline,
        filename=item.file_name or "file",
        content_type=item.file_type or "application/octet-stream",
    )
    response["X-Content-Type-Options"] = "nosniff"
    response["Cache-Control"] = "private, max-age=3600"
    response["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'"
    return response
