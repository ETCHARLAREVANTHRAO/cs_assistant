"""Public discovery sources for Home. Keep a last good result for each provider."""

import logging
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from hashlib import sha256
from threading import Lock, Thread
from time import monotonic
from urllib.parse import urlsplit
from xml.etree import ElementTree

import httpx

logger = logging.getLogger(__name__)


def _item(category, author, title, content, url, created_at, topic, **metadata):
    # The same link always opens the same discussion, even after a ranking change.
    return {
        "id": category + "-" + sha256(url.encode()).hexdigest()[:32],
        "author_id": "", "author": author, "created_at": created_at or date.today().isoformat(),
        "title": title, "content": content, "category": category, "topic": topic,
        "url": url, **metadata,
    }


_curated = {
    "paper": [
        _item("paper", "arXiv", "Attention Is All You Need",
              "Which part of self-attention would you explain first to someone building a Transformer?",
              "https://arxiv.org/abs/1706.03762", "2017-06-12", "Machine Learning"),
        _item("paper", "arXiv", "Deep Residual Learning for Image Recognition",
              "How do shortcut connections affect the training of very deep networks?",
              "https://arxiv.org/abs/1512.03385", "2015-12-10", "Computer Vision"),
    ],
    "repo": [
        _item("repo", "GitHub picks", "karpathy/micrograd",
              "Trace one backward pass through a tiny automatic differentiation engine.",
              "https://github.com/karpathy/micrograd", "", "Machine Learning", language="Python"),
        _item("repo", "GitHub picks", "facebook/react",
              "Explore the code that turns a change in component state into a browser update.",
              "https://github.com/facebook/react", "", "Web Development", language="JavaScript"),
        _item("repo", "GitHub picks", "TheAlgorithms/Python",
              "Compare implementations of graph search, sorting and dynamic programming.",
              "https://github.com/TheAlgorithms/Python", "", "Algorithms", language="Python"),
    ],
    "news": [
        _item("news", "Python", "Python 3.13 release",
              "What changes when a Python interpreter can run without the global interpreter lock?",
              "https://www.python.org/downloads/release/python-3130/", "2024-10-07", "Systems"),
        _item("news", "Chrome Developers", "WebGPU arrives in Chrome",
              "Which computations would you move to the GPU in a browser-based project?",
              "https://developer.chrome.com/blog/webgpu-release/", "2023-04-06", "Web Development"),
    ],
}


def _get(url, **params):
    response = httpx.get(url, params=params, timeout=2.5, headers={"User-Agent": "MyCSAssistant/1.0"})
    response.raise_for_status()
    return response


def _papers():
    response = _get("https://export.arxiv.org/api/query", search_query="cat:cs.*",
                    sortBy="submittedDate", sortOrder="descending", max_results=6)
    topics = {"cs.CV": "Computer Vision", "cs.RO": "Robotics", "cs.DS": "Algorithms",
              "cs.AI": "Machine Learning", "cs.LG": "Machine Learning", "cs.DB": "Data Science"}
    for entry in ElementTree.fromstring(response.content).findall("{*}entry"):
        identifier = entry.findtext("{*}id", "").split("/abs/")[-1].split("v")[0]
        if not identifier.replace(".", "").isdigit():
            continue
        title = " ".join(entry.findtext("{*}title", "").split())
        summary = " ".join(entry.findtext("{*}summary", "").split())
        category = entry.find("{*}category")
        topic = topics.get(category.get("term") if category is not None else "", "Computer Science")
        if title and summary:
            yield _item("paper", "arXiv", title, summary, "https://arxiv.org/abs/" + identifier,
                        entry.findtext("{*}published", ""), topic)


def _repos():
    since = date.today() - timedelta(days=90)
    results = _get("https://api.github.com/search/repositories",
                   q=f"created:>={since} stars:>100 archived:false", sort="stars",
                   order="desc", per_page=6).json()
    for repo in results["items"]:
        name = repo["full_name"]
        labels = set(repo.get("topics") or [])
        topic = "Systems"
        for label, value in (("machine-learning", "Machine Learning"), ("robotics", "Robotics"),
                             ("computer-vision", "Computer Vision"), ("data-science", "Data Science"),
                             ("web-development", "Web Development")):
            if label in labels:
                topic = value
                break
        yield _item("repo", "GitHub", name, repo.get("description") or "Explore this repository.",
                    "https://github.com/" + name, repo["created_at"], topic,
                    stars=repo["stargazers_count"], language=repo.get("language") or "")


def _news():
    results = _get("https://hn.algolia.com/api/v1/search", tags="front_page", hitsPerPage=15).json()
    for story in results["hits"]:
        url = story.get("url") or ""
        link = urlsplit(url)
        if link.scheme not in ("http", "https") or not link.hostname or not story.get("title"):
            continue
        yield _item("news", "Hacker News", story["title"],
                    f"From {link.hostname}. What stands out to you about this story?",
                    url, story["created_at"], "Computer Science")


_cache = _curated.copy()
_refresh_at = 0.0
_lock = Lock()


def _fetch(source):
    try:
        return list(source())[:6]
    except (httpx.HTTPError, ElementTree.ParseError, ValueError, TypeError, KeyError, AttributeError) as exc:
        logger.info("Discovery source %s unavailable: %s", source.__name__, exc)
        return []


def _refresh():
    """Publish a single snapshot, keeping the last good rows for unavailable sources."""
    global _cache, _refresh_at
    try:
        with ThreadPoolExecutor(max_workers=3) as pool:
            results = pool.map(_fetch, (_papers, _repos, _news))
            updated = {category: rows or _cache[category] for category, rows in zip(_curated, results)}
        _cache = updated
    finally:
        _refresh_at = monotonic() + 900
        _lock.release()


def discover() -> list[dict]:
    """Serve Home from cache even on the first request after expiry."""
    if monotonic() >= _refresh_at and _lock.acquire(blocking=False):
        if monotonic() < _refresh_at:
            _lock.release()
        else:
            try:
                Thread(target=_refresh, name="refresh-discovery", daemon=True).start()
            except RuntimeError:
                _lock.release()
                logger.warning("Discovery refresh could not start", exc_info=True)
    # Interleave categories so the first screen always offers a mix.
    papers, repos, news = _cache.values()
    return [rows[i] for i in range(max(map(len, (papers, repos, news))))
            for rows in (papers, repos, news) if i < len(rows)]
