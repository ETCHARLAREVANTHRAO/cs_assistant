from unittest.mock import Mock

from app.core import discovery


def test_home_serves_cached_items_while_refreshing_once(monkeypatch):
    monkeypatch.setattr(discovery, "_cache", discovery._curated.copy())
    monkeypatch.setattr(discovery, "_refresh_at", 0)
    worker = Mock()
    monkeypatch.setattr(discovery, "Thread", worker)
    fresh = {"id": "updated-repo"}
    monkeypatch.setattr(discovery, "_repos", lambda: [fresh])
    monkeypatch.setattr(discovery, "_news", lambda: [])
    monkeypatch.setattr(discovery, "_papers", lambda: [])

    first = discovery.discover()
    try:
        assert first and discovery.discover() == first
        worker.return_value.start.assert_called_once()
    finally:
        worker.call_args.kwargs["target"]()

    updated = discovery.discover()
    assert fresh in updated
    assert discovery._curated["paper"][0] in updated
    assert discovery._curated["news"][0] in updated
    worker.assert_called_once()
