import os

os.environ["ENVIRONMENT"] = "test"
os.environ["JWT_SECRET"] = "test-only-not-a-production-secret-123456789"
os.environ["SEARCH_PROVIDER"] = "mock"
os.environ["AI_PROVIDER"] = "mock"
os.environ["RATE_LIMIT_PER_MINUTE"] = "10000"
os.environ["AUTH_RATE_LIMIT_PER_MINUTE"] = "10000"
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "sqlite:///./test-nail.db"
)
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database.session import Base, engine


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app) as c:
        layer = app.middleware_stack
        while layer is not None:
            if hasattr(layer, "buckets"):
                layer.buckets.clear()
            layer = getattr(layer, "app", None)
        yield c
    Base.metadata.drop_all(engine)


@pytest.fixture()
def account(client):
    response = client.post(
        "/auth/register",
        json={
            "name": "Test Researcher",
            "email": "researcher@example.com",
            "password": "Nail-test-pass-123",
        },
    )
    assert response.status_code == 201, response.text
    return {"Authorization": "Bearer " + response.json()["access_token"]}
