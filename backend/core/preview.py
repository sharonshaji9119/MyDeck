"""Link previews (title, description, picture) fetched safely from the web.

Only public http(s) addresses are fetched: private, local and internal
addresses are refused so a link can't make the server poke at its own network.
"""

import ipaddress
import json
import re
import socket
from html import unescape
from html.parser import HTMLParser
from urllib.parse import parse_qs, quote, urljoin, urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

MAX_BYTES = 512 * 1024
TIMEOUT = 5


def youtube_id(url):
    parts = urlparse(url)
    host = (parts.hostname or "").lower().removeprefix("www.").removeprefix("m.")
    if host == "youtu.be":
        return parts.path.strip("/").split("/")[0] or None
    if host == "youtube.com":
        if parts.path == "/watch":
            return (parse_qs(parts.query).get("v") or [None])[0]
        match = re.match(r"^/(shorts|embed|live)/([\w-]+)", parts.path)
        if match:
            return match.group(2)
    return None


def is_public_host(host):
    try:
        infos = socket.getaddrinfo(host, None)
    except (socket.gaierror, UnicodeError):
        return False
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global or ip.is_multicast:
            return False
    return True


class _NoRedirectToPrivate(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        parts = urlparse(newurl)
        if parts.scheme not in ("http", "https") or not is_public_host(parts.hostname or ""):
            return None
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class _Meta(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.title = ""
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta":
            key = (a.get("property") or a.get("name") or "").lower()
            if key and a.get("content"):
                self.meta.setdefault(key, a["content"])
        elif tag == "title":
            self._in_title = True

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data


def _youtube(vid):
    """Title and channel from YouTube's public oEmbed address (its pages are too big to read)."""
    image = f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
    watch = f"https://www.youtube.com/watch?v={vid}"
    try:
        with build_opener().open(
            Request(f"https://www.youtube.com/oembed?format=json&url={quote(watch, safe='')}", headers={"User-Agent": "MyDeck link preview"}),
            timeout=TIMEOUT,
        ) as response:
            data = json.loads(response.read(64 * 1024))
    except Exception:  # noqa: BLE001
        return {"image": image}
    return {
        "title": str(data.get("title", ""))[:200],
        "description": f"Video by {data['author_name']}"[:400] if data.get("author_name") else "",
        "image": image,
    }


def fetch_preview(url):
    """{"title", "description", "image"} for a web page, or {} if it can't be read safely."""
    vid = youtube_id(url)
    if vid and re.fullmatch(r"[\w-]{6,20}", vid):
        return _youtube(vid)
    image = ""
    parts = urlparse(url)
    if parts.scheme not in ("http", "https") or not is_public_host(parts.hostname or ""):
        return {"image": image} if image else {}
    try:
        opener = build_opener(_NoRedirectToPrivate)
        request = Request(url, headers={"User-Agent": "MyDeck link preview", "Accept": "text/html"})
        with opener.open(request, timeout=TIMEOUT) as response:
            if "html" not in response.headers.get("Content-Type", ""):
                return {"image": image} if image else {}
            raw = response.read(MAX_BYTES)
            charset = response.headers.get_content_charset() or "utf-8"
    except Exception:  # noqa: BLE001 - previews are a nice-to-have
        return {"image": image} if image else {}
    parser = _Meta()
    try:
        parser.feed(raw.decode(charset, errors="ignore"))
    except Exception:  # noqa: BLE001
        pass
    m = parser.meta
    title = m.get("og:title") or m.get("twitter:title") or parser.title
    description = m.get("og:description") or m.get("twitter:description") or m.get("description") or ""
    found = m.get("og:image") or m.get("twitter:image") or ""
    if found:
        found = urljoin(url, found)
        if not found.startswith(("http://", "https://")):
            found = ""
    return {
        "title": unescape(title).strip()[:200],
        "description": unescape(description).strip()[:400],
        "image": (image or found)[:1000],
    }
