"""The new React frontend is served at "/", the original page at "/legacy"."""

from fastapi.testclient import TestClient

from app import main

client = TestClient(main.app)


def test_legacy_page_moved_to_legacy():
    res = client.get("/legacy")
    assert res.status_code == 200
    assert "/static/script.js" in res.text          # the original page and its assets
    assert client.get("/static/script.js").status_code == 200


def test_root_serves_built_frontend(monkeypatch, tmp_path):
    (tmp_path / "index.html").write_text('<div id="root"></div><script src="/assets/app.js"></script>', encoding="utf-8")
    monkeypatch.setattr(main, "DIST_DIR", str(tmp_path))
    res = client.get("/")
    assert res.status_code == 200
    assert '<div id="root"></div>' in res.text


def test_root_explains_when_frontend_not_built(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "DIST_DIR", str(tmp_path / "missing"))
    res = client.get("/")
    assert res.status_code == 200
    assert "npm run build" in res.text and 'href="/legacy"' in res.text


def test_api_still_works_alongside_frontend():
    assert client.get("/api/health").json() == {"status": "ok"}
