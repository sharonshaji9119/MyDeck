from unittest import mock

from core.preview import fetch_preview, is_public_host, youtube_id


def test_youtube_ids():
    assert youtube_id("https://www.youtube.com/watch?v=abc123XYZ_-") == "abc123XYZ_-"
    assert youtube_id("https://youtu.be/abc123XYZ") == "abc123XYZ"
    assert youtube_id("https://youtube.com/shorts/abc123XYZ") == "abc123XYZ"
    assert youtube_id("https://example.com/watch?v=1") is None


def test_private_addresses_are_never_fetched():
    assert not is_public_host("127.0.0.1")
    assert not is_public_host("10.0.0.5")
    assert not is_public_host("169.254.169.254")
    with mock.patch("core.preview.build_opener") as opener:
        assert fetch_preview("http://127.0.0.1:8000/admin/") == {}
        assert fetch_preview("file:///etc/passwd") == {}
        opener.assert_not_called()


def test_reads_open_graph_tags():
    html = b'<html><head><title>Fallback</title><meta property="og:title" content="Real &amp; title">' \
           b'<meta name="description" content="About it"><meta property="og:image" content="/pic.png"></head></html>'
    response = mock.MagicMock()
    response.__enter__.return_value = response
    response.headers.get.return_value = "text/html; charset=utf-8"
    response.headers.get_content_charset.return_value = "utf-8"
    response.read.return_value = html
    with mock.patch("core.preview.is_public_host", return_value=True), mock.patch("core.preview.build_opener") as opener:
        opener.return_value.open.return_value = response
        got = fetch_preview("https://example.com/post")
    assert got == {"title": "Real & title", "description": "About it", "image": "https://example.com/pic.png"}


def test_youtube_uses_oembed():
    response = mock.MagicMock()
    response.__enter__.return_value = response
    response.read.return_value = b'{"title": "A talk", "author_name": "PyCon"}'
    with mock.patch("core.preview.build_opener") as opener:
        opener.return_value.open.return_value = response
        got = fetch_preview("https://youtu.be/abcdefgh")
    assert got == {"title": "A talk", "description": "Video by PyCon", "image": "https://i.ytimg.com/vi/abcdefgh/hqdefault.jpg"}
    assert "oembed" in opener.return_value.open.call_args[0][0].full_url
