"""
Read-only client for the Gridar public blog API.

The blog content is authored in Gridar (https://api.gridar.app) and only READ
here. Every call is cached for 5 minutes (``_CACHE_TTL``) so the blog refreshes
on its own shortly after Gridar publishes, without redeploying, and without
hammering the upstream API. All functions degrade gracefully: on any network or
parse error they return an empty result rather than raising, so a Gridar outage
never takes down a page.
"""
import json
import urllib.error
import urllib.parse
import urllib.request

from django.core.cache import cache

GRIDAR_BASE = "https://api.gridar.app"
GRIDAR_SITE = "11"
_TIMEOUT = 4           # seconds; a healthy public API answers well under 1s
_CACHE_TTL = 300       # 5 min, matches the intended ISR window
_ERROR_TTL = 15        # short TTL for failures so a blip does not stick for 5 min

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Turn 3xx into an HTTPError instead of following it.

    The "slug changed" case is a 301 whose JSON body carries
    {"redirect_to": ...}; we must read that body, not follow a Location header.
    """
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


# Do not auto-follow redirects (see _NoRedirect).
_opener = urllib.request.build_opener(_NoRedirect())


def _request(path, params=None):
    """
    GET {GRIDAR_BASE}{path} with optional query params.

    Returns a (status_code, data) tuple. status_code is the HTTP status (int) or
    None on a transport error; data is the parsed JSON (dict) or None. Cached.
    """
    query = ""
    if params:
        clean = {k: v for k, v in params.items() if v not in (None, "")}
        if clean:
            query = "?" + urllib.parse.urlencode(clean)
    url = f"{GRIDAR_BASE}{path}{query}"

    cache_key = "gridar:" + url
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    req = urllib.request.Request(url, headers={
        "Accept": "application/json",
        "User-Agent": "fdkbois-blog/1.0",
    })
    try:
        with _opener.open(req, timeout=_TIMEOUT) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
            result = (resp.status, payload)
    except urllib.error.HTTPError as exc:
        # 301 (redirect_to) and 404 arrive here; try to read their JSON body.
        try:
            payload = json.loads(exc.read().decode("utf-8"))
        except Exception:
            payload = None
        result = (exc.code, payload)
    except Exception:
        result = (None, None)

    # Cache authoritative answers for the full window; cache failures briefly so
    # a transient Gridar outage does not pin a live article at 404 for 5 minutes.
    ttl = _CACHE_TTL if result[0] in (200, 301, 404) else _ERROR_TTL
    cache.set(cache_key, result, ttl)
    return result


def get_posts(page=1, page_size=12, category=None, language="fr",
              search=None, featured=None):
    """
    List published posts. Always returns a dict shaped like the API response;
    on error returns an empty page so callers never crash.
    """
    status, data = _request(
        f"/api/public/sites/{GRIDAR_SITE}/posts/",
        {
            "page": page,
            "page_size": page_size,
            "category": category,
            "language": language,
            "search": search,
            "featured": "true" if featured else None,
        },
    )
    if status == 200 and isinstance(data, dict):
        data.setdefault("results", [])
        data.setdefault("count", len(data["results"]))
        data.setdefault("next", None)
        data.setdefault("previous", None)
        return data
    return {"count": 0, "next": None, "previous": None, "results": []}


def get_post(slug, language="fr"):
    """
    Fetch one post by slug.

    Returns one of:
      ("ok", post_dict)            -> render the article
      ("redirect", "<new-slug>")   -> issue a 301 to /blog/<new-slug>
      ("notfound", None)           -> render the blog 404
      ("error", None)              -> upstream/transport failure (treat as 404-ish)
    """
    status, data = _request(
        f"/api/public/sites/{GRIDAR_SITE}/posts/{slug}/",
        {"language": language},
    )
    if status == 200 and isinstance(data, dict):
        return ("ok", data)
    if status == 301 and isinstance(data, dict) and data.get("redirect_to"):
        return ("redirect", data["redirect_to"])
    if status == 404:
        return ("notfound", None)
    return ("error", None)


def get_translations(slug):
    """Return the list of translation dicts ({slug, language, title, url}) or []."""
    status, data = _request(
        f"/api/public/sites/{GRIDAR_SITE}/posts/{slug}/translations/"
    )
    if status == 200 and isinstance(data, dict):
        translations = data.get("translations")
        if isinstance(translations, list):
            return translations
    return []
