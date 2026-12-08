from datetime import datetime, timezone, timedelta
import jwt
import pytest
from app.config.settings import get_settings
from app.database.session import SessionLocal
from app.models.entities import User
from sqlalchemy import select


def test_registration_hashing_and_duplicate(client, account):
    profile = client.get("/auth/profile", headers=account)
    assert profile.status_code == 200
    assert "password" not in profile.text and "password_hash" not in profile.text
    with SessionLocal() as db:
        row = db.scalar(select(User))
        assert (
            row.password_hash.startswith("$argon2")
            and row.password_hash != "Nail-test-pass-123"
        )
    assert (
        client.post(
            "/auth/register",
            json={
                "name": "Other",
                "email": "RESEARCHER@example.com",
                "password": "Nail-test-pass-123",
            },
        ).status_code
        == 409
    )


def test_login_and_revocation(client, account):
    assert (
        client.post(
            "/auth/login", json={"email": "researcher@example.com", "password": "wrong"}
        ).status_code
        == 401
    )
    result = client.post(
        "/auth/login",
        json={"email": "RESEARCHER@example.com", "password": "Nail-test-pass-123"},
    )
    assert result.status_code == 200
    assert client.post("/auth/logout", headers=account).status_code == 204
    assert client.get("/history", headers=account).status_code == 401
    assert (
        client.get(
            "/history",
            headers={"Authorization": "Bearer " + result.json()["access_token"]},
        ).status_code
        == 200
    )


@pytest.mark.parametrize(
    "path",
    [
        "/history",
        "/favorites",
        "/saved-searches",
        "/journeys",
        "/workspaces",
        "/auth/profile",
        "/usage",
    ],
)
def test_protected_endpoints(client, path):
    assert client.get(path).status_code == 401


def test_expired_and_tampered_jwt(client, account):
    assert (
        client.get(
            "/history", headers={"Authorization": account["Authorization"] + "x"}
        ).status_code
        == 401
    )
    s = get_settings()
    token = jwt.encode(
        {
            "sub": "1",
            "jti": "x",
            "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
            "iat": datetime.now(timezone.utc) - timedelta(minutes=2),
            "iss": s.jwt_issuer,
            "aud": s.jwt_audience,
        },
        s.jwt_secret,
        algorithm="HS256",
    )
    assert (
        client.get("/history", headers={"Authorization": "Bearer " + token}).status_code
        == 401
    )


def test_search_and_lens_and_followup(client):
    result = client.get("/search", params={"q": "FastAPI", "mode": "ai"})
    assert result.status_code == 200
    data = result.json()
    assert (
        data["is_demo"] and data["results"] and data["confidence"]["source_count"] == 0
    )
    assert all(r["is_demo"] and r["published_at"] is None for r in data["results"])
    body = {"context_id": data["context_id"], "lens": "Beginner Explanation"}
    answer = client.post("/ai/answer", json=body)
    assert answer.status_code == 200 and answer.json()["is_mock"]
    assert "demonstration" in answer.json()["text"]
    followup = client.post(
        "/ai/answer", json={**body, "question": "Why instead of Flask?"}
    )
    assert followup.status_code == 200 and "Flask" in followup.json()["text"]
    assert len(data["suggestions"]) == 5 and len(data["map"]) == 6


@pytest.mark.parametrize(
    "mode",
    [
        "quick",
        "ai",
        "research",
        "academic",
        "code",
        "news",
        "images",
        "shopping",
        "local",
    ],
)
def test_modes(client, mode):
    response = client.get("/search", params={"q": "Design", "mode": mode})
    assert response.status_code == 200
    if mode == "images":
        assert response.json()["results"] == []


@pytest.mark.parametrize(
    "focus",
    [
        "academic",
        "documentation",
        "news",
        "forums",
        "government",
        "papers",
        "videos",
        "shopping",
    ],
)
def test_focus(client, focus):
    response = client.get("/search", params={"q": "Design", "focus": focus})
    assert response.status_code == 200
    assert all(r["source_type"] == focus for r in response.json()["results"])


def test_input_validation(client):
    for query in ["", "   ", "a" * 501]:
        assert client.get("/search", params={"q": query}).status_code == 422
    assert client.get("/search?q=hello&mode=invalid").status_code == 422
    assert (
        client.post(
            "/auth/register", json={"name": "T", "email": "bad", "password": "short"}
        ).status_code
        == 422
    )


def test_history_privacy_and_clear(client, account):
    client.get("/search?q=First", headers=account)
    assert len(client.get("/history", headers=account).json()) == 1
    assert (
        client.patch(
            "/auth/profile",
            headers=account,
            json={"name": "Test", "remember_history": False},
        ).status_code
        == 200
    )
    context = client.get("/search?q=Private", headers=account).json()["context_id"]
    assert len(client.get("/history", headers=account).json()) == 1
    assert client.delete("/history", headers=account).status_code == 204
    assert client.get("/history", headers=account).json() == []
    assert (
        client.post(
            "/ai/answer", headers=account, json={"context_id": context}
        ).status_code
        == 404
    )


def test_saved_search_crud_and_isolation(client, account):
    saved = client.post(
        "/saved-searches",
        headers=account,
        json={"query": "Python", "mode": "code", "focus": "documentation"},
    )
    assert saved.status_code == 201
    row = saved.json()
    assert len(client.get("/saved-searches", headers=account).json()) == 1
    other = client.post(
        "/auth/register",
        json={
            "name": "Other",
            "email": "other@example.com",
            "password": "Other-pass-123",
        },
    ).json()
    h = {"Authorization": "Bearer " + other["access_token"]}
    assert client.get("/saved-searches", headers=h).json() == []
    assert (
        client.delete("/saved-searches/" + str(row["id"]), headers=h).status_code == 404
    )
    assert (
        client.delete("/saved-searches/" + str(row["id"]), headers=account).status_code
        == 204
    )
    assert client.get("/saved-searches", headers=account).json() == []


def test_favorite_safe_urls(client, account):
    assert (
        client.post(
            "/favorites",
            headers=account,
            json={"title": "Unsafe", "url": "javascript:alert(1)"},
        ).status_code
        == 422
    )
    response = client.post(
        "/favorites",
        headers=account,
        json={"title": "Docs", "url": "https://example.com", "description": "Demo"},
    )
    assert response.status_code == 201
    id = response.json()["id"]
    assert client.get("/favorites", headers=account).json()[0]["id"] == id
    assert client.delete(f"/favorites/{id}", headers=account).status_code == 204


def test_journey_branching_and_workspace(client, account):
    j = client.post("/journeys", headers=account, json={"name": "Career"}).json()["id"]
    a = client.post(
        f"/journeys/{j}/items", headers=account, json={"query": "Python"}
    ).json()["id"]
    b = client.post(
        f"/journeys/{j}/items",
        headers=account,
        json={"query": "FastAPI", "parent_id": a},
    )
    assert b.status_code == 201
    assert (
        client.patch(
            f"/journeys/{j}", headers=account, json={"name": "Backend career"}
        ).status_code
        == 200
    )
    detail = client.get(f"/journeys/{j}", headers=account).json()
    assert detail["name"] == "Backend career" and len(detail["items"]) == 2
    j2 = client.post(
        "/journeys", headers=account, json={"name": "Other journey"}
    ).json()["id"]
    assert (
        client.post(
            f"/journeys/{j2}/items",
            headers=account,
            json={"query": "Bad parent", "parent_id": a},
        ).status_code
        == 422
    )
    assert client.delete(f"/journeys/{j}/items/{a}", headers=account).status_code == 204
    assert (
        client.get(f"/journeys/{j}", headers=account).json()["items"][0]["parent_id"]
        is None
    )
    w = client.post("/workspaces", headers=account, json={"name": "Research"}).json()[
        "id"
    ]
    for kind in ["note", "ai_note", "query", "comparison", "link"]:
        r = client.post(
            f"/workspaces/{w}/items",
            headers=account,
            json={"kind": kind, "title": "Item", "content": {"text": "Research note"}},
        )
        assert r.status_code == 201
    assert len(client.get(f"/workspaces/{w}", headers=account).json()["items"]) == 5
    assert (
        client.post(
            f"/workspaces/{w}/items",
            headers=account,
            json={
                "kind": "link",
                "title": "Bad",
                "content": {"url": "javascript:evil()"},
            },
        ).status_code
        == 422
    )
    assert client.delete(f"/workspaces/{w}", headers=account).status_code == 204
    assert client.get(f"/workspaces/{w}", headers=account).status_code == 404


def test_container_ownership_and_context(client, account):
    j = client.post("/journeys", headers=account, json={"name": "Private"}).json()["id"]
    w = client.post("/workspaces", headers=account, json={"name": "Private"}).json()[
        "id"
    ]
    ctx = client.get("/search?q=Private", headers=account).json()["context_id"]
    other = client.post(
        "/auth/register",
        json={
            "name": "Other",
            "email": "other@example.com",
            "password": "Other-pass-123",
        },
    ).json()
    h = {"Authorization": "Bearer " + other["access_token"]}
    for prefix, id in [("journeys", j), ("workspaces", w)]:
        assert client.get(f"/{prefix}/{id}", headers=h).status_code == 404
        assert (
            client.patch(
                f"/{prefix}/{id}", headers=h, json={"name": "steal"}
            ).status_code
            == 404
        )
        assert client.delete(f"/{prefix}/{id}", headers=h).status_code == 404
    assert (
        client.post("/ai/answer", headers=h, json={"context_id": ctx}).status_code
        == 404
    )
    assert client.post("/ai/answer", json={"context_id": ctx}).status_code == 404


def test_source_compare_validation(client):
    d = client.get("/search?q=Architecture").json()
    body = {
        "context_id": d["context_id"],
        "result_ids": [r["id"] for r in d["results"][:2]],
    }
    r = client.post("/search/compare", json=body)
    assert r.status_code == 200 and len(r.json()["sources"]) == 2
    assert "Not assessed" in r.json()["contradictions"]
    for ids in [["1"], ["1", "1"], ["1", "unknown"], ["1", "2", "3", "4", "5", "6"]]:
        assert (
            client.post("/search/compare", json={**body, "result_ids": ids}).status_code
            == 422
        )


def test_password_change_revokes_all_sessions(client, account):
    assert (
        client.post(
            "/auth/change-password",
            headers=account,
            json={"current_password": "wrong", "new_password": "new-password-123"},
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/auth/change-password",
            headers=account,
            json={
                "current_password": "Nail-test-pass-123",
                "new_password": "new-password-123",
            },
        ).status_code
        == 204
    )
    assert client.get("/auth/profile", headers=account).status_code == 401
    assert (
        client.post(
            "/auth/login",
            json={"email": "researcher@example.com", "password": "Nail-test-pass-123"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/auth/login",
            json={"email": "researcher@example.com", "password": "new-password-123"},
        ).status_code
        == 200
    )


def test_cors_and_security_headers(client):
    response = client.options(
        "/search",
        headers={
            "Origin": "http://localhost:4173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.headers["access-control-allow-origin"] == "http://localhost:4173"
    rejected = client.options(
        "/search",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in rejected.headers
    assert client.get("/health").headers["x-content-type-options"] == "nosniff"


def test_rate_limit(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "auth_rate_limit_per_minute", 1)
    body = {"email": "nobody@example.com", "password": "unknown"}
    assert client.post("/auth/login", json=body).status_code == 401
    response = client.post("/auth/login", json=body)
    assert response.status_code == 429 and response.headers["retry-after"] == "60"


def test_validation_does_not_echo_password(client):
    secret = "sensitive-short"
    response = client.post(
        "/auth/register",
        json={
            "name": "Tester",
            "email": "not-an-email",
            "password": secret,
            "extra": secret,
        },
    )
    assert response.status_code == 422
    assert secret not in response.text


def test_password_whitespace_is_preserved(client):
    body = {
        "name": "Whitespace",
        "email": "whitespace@example.com",
        "password": "  a-valid-password  ",
    }
    assert client.post("/auth/register", json=body).status_code == 201
    assert (
        client.post(
            "/auth/login", json={"email": body["email"], "password": "a-valid-password"}
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/auth/login", json={"email": body["email"], "password": body["password"]}
        ).status_code
        == 200
    )
