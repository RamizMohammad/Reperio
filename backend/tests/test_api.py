"""End-to-end API behaviour against a seeded SQLite database."""
import copy

from tests.conftest import login


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_home_and_categories(client):
    home = client.get("/api/home").json()
    assert len(home["categories"]) == 10
    cats = client.get("/api/categories").json()
    assert any(c["slug"] == "electronics" for c in cats)


def test_manual_detail_includes_assets_and_tools(client):
    r = client.get("/api/manuals/thinkpad-t480-replace-memory")
    assert r.status_code == 200
    d = r.json()
    assert d["content"]["steps"][0]["title"]
    assert "sodimm-socket" in d["assets"]
    assert any(t["slug"] == "phillips-1" for t in d["tools"])


def test_manual_list_filters(client):
    r = client.get("/api/manuals", params={"category": "laptops"}).json()
    slugs = [i["slug"] for i in r["items"]]
    assert slugs == ["thinkpad-t480-replace-memory"]
    r = client.get("/api/manuals", params={"difficulty": "beginner", "sort": "quickest"}).json()
    assert r["total"] >= 3


def test_search_is_typo_tolerant_and_grouped(client):
    r = client.get("/api/search", params={"q": "thinkpd t480 memmory"}).json()
    assert r["total"] > 0
    assert "manuals" in r["groups"] or "products" in r["groups"]
    r = client.get("/api/search", params={"q": "washer not draining"}).json()
    assert "troubleshooting" in r["groups"]
    assert client.get("/api/search/suggest", params={"q": "chain"}).json()


def test_troubleshooting_flow(client):
    r = client.get("/api/troubleshooting/laptop-wont-turn-on").json()
    assert r["spec"]["start"] in r["spec"]["nodes"]
    assert "not a confirmed diagnosis" in r["spec"]["disclaimer"]


def test_auth_required_for_dashboard(client, user):
    assert client.get("/api/me/dashboard").status_code == 401
    assert client.get("/api/me/dashboard", headers=user).status_code == 200


def test_progress_and_saving(client, user):
    slug = "bicycle-measure-chain-wear"
    assert client.put(f"/api/me/saved/{slug}", headers=user).status_code == 204
    assert slug in client.get("/api/me/saved", headers=user).json()
    r = client.put(f"/api/me/progress/{slug}", headers=user,
                   json={"completed_steps": [1, 2], "current_step": 3, "status": "in_progress"})
    assert r.status_code == 200 and r.json()["completed_steps"] == [1, 2]
    r = client.put(f"/api/me/progress/{slug}", headers=user,
                   json={"completed_steps": [1], "current_step": 2, "status": "completed"})
    assert r.status_code == 422
    r = client.put(f"/api/me/progress/{slug}", headers=user,
                   json={"completed_steps": [1, 2, 3, 4], "current_step": 5, "status": "completed"})
    assert r.status_code == 200 and r.json()["status"] == "completed"


def test_admin_requires_editor(client, user):
    assert client.get("/api/admin/overview", headers=user).status_code == 403


def test_draft_revision_publish_cycle(client, editor, admin):
    base = client.get("/api/admin/manuals/clean-battery-leak-remote", headers=editor).json()
    content = copy.deepcopy(base["latest"]["content"])
    content["title"] = "Clean battery leakage from a TV remote"
    new = dict(slug="test-draft-manual", product_slug="ir-remote-control-aa", category_slug="remotes-small-devices",
               content=content)
    r = client.post("/api/admin/manuals", headers=editor, json=new)
    assert r.status_code == 201, r.text
    assert client.get("/api/manuals/test-draft-manual").status_code == 404

    content["summary"] = "Updated summary for revision two."
    r = client.put("/api/admin/manuals/test-draft-manual", headers=editor,
                   json={"content": content, "change_note": "Clarify summary"})
    assert r.status_code == 200, r.text

    r = client.post("/api/admin/manuals/test-draft-manual/status", headers=editor,
                    json={"status": "published", "verification": "verified"})
    assert r.status_code == 403, "only admins mark content verified"
    r = client.post("/api/admin/manuals/test-draft-manual/status", headers=admin,
                    json={"status": "published", "verification": "verified"})
    assert r.status_code == 200, r.text
    pub = client.get("/api/manuals/test-draft-manual").json()
    assert pub["revision"]["number"] == 2
    assert pub["content"]["summary"] == "Updated summary for revision two."


def test_invalid_manual_is_rejected_with_errors(client, editor):
    r = client.post("/api/admin/manuals/validate", headers=editor, json={"title": "x"})
    assert r.status_code in (200, 422)
    body = r.json()
    assert body.get("valid") is False or "errors" in body or "detail" in body


def test_contribution_moderation(client, user, editor):
    r = client.post("/api/contributions", headers=user, json={
        "kind": "experience", "title": "Worked on my remote", "body": "Vinegar cleaned it in two passes.",
        "manual_slug": "clean-battery-leak-remote"})
    assert r.status_code == 201, r.text
    cid = r.json()["id"]
    assert all(c["id"] != cid for c in client.get("/api/contributions/public").json())
    r = client.post(f"/api/admin/contributions/{cid}/review", headers=editor,
                    json={"status": "approved", "review_note": "Thanks"})
    assert r.status_code == 200, r.text
    assert any(c["id"] == cid for c in client.get("/api/contributions/public").json())


def test_login_rejects_bad_password(client):
    r = client.post("/api/auth/login", json={"email": "editor@example.com", "password": "wrong-password"})
    assert r.status_code == 401
