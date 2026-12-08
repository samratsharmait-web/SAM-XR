import asyncio
import httpx
import pytest
from fastapi import HTTPException
from app.providers.search import BraveSearchProvider
from app.providers.ai import OpenAIProvider
from app.schemas.contracts import SearchResult
from app.services.context import SearchContextStore


def mock_client(monkeypatch, handler):
    original = httpx.AsyncClient
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kwargs: original(transport=httpx.MockTransport(handler), **kwargs),
    )


def test_brave_normalizes_results_and_rejects_unsafe_links(monkeypatch):
    def handler(request):
        assert request.url.path == "/res/v1/web/search"
        assert request.url.params["q"].startswith("Python")
        return httpx.Response(
            200,
            json={
                "web": {
                    "results": [
                        {
                            "title": "<b>Python</b> &amp; web",
                            "url": "https://docs.python.org/",
                            "description": "<strong>Documentation</strong>",
                        },
                        {"title": "Bad", "url": "javascript:alert(1)"},
                    ]
                }
            },
        )

    mock_client(monkeypatch, handler)
    rows = asyncio.run(BraveSearchProvider().search("Python", "code", "web"))
    assert (
        len(rows) == 1
        and rows[0].title == "Python & web"
        and rows[0].description == "Documentation"
    )
    assert not rows[0].is_demo and rows[0].published_at is None


def test_provider_error_is_safe(monkeypatch):
    mock_client(
        monkeypatch,
        lambda request: httpx.Response(429, json={"private": "do not expose"}),
    )
    with pytest.raises(HTTPException) as exc:
        asyncio.run(BraveSearchProvider().search("Python", "ai", "web"))
    assert exc.value.status_code == 502 and "private" not in exc.value.detail


def test_openai_adapter_and_valid_citations(monkeypatch):
    def handler(request):
        assert request.url.path == "/v1/responses"
        assert b'"store":false' in request.content
        return httpx.Response(
            200,
            json={
                "output": [
                    {
                        "content": [
                            {
                                "type": "output_text",
                                "text": "A source-based statement [a1].",
                            }
                        ]
                    }
                ]
            },
        )

    mock_client(monkeypatch, handler)
    source = SearchResult(
        id="a1",
        title="Source",
        url="https://example.com",
        domain="example.com",
        description="Example excerpt",
        source_type="web",
    )
    answer = asyncio.run(OpenAIProvider().answer("Question", [source], "Quick Answer"))
    assert answer["source_ids"] == ["a1"] and not answer["is_mock"]


def test_openai_does_not_turn_demo_into_facts(monkeypatch):
    def handler(request):
        raise AssertionError("Must not send demo results to a factual synthesis")

    mock_client(monkeypatch, handler)
    source = SearchResult(
        id="1",
        title="Demo",
        url="https://example.com",
        domain="example.com",
        description="Fixture",
        source_type="web",
        is_demo=True,
    )
    answer = asyncio.run(OpenAIProvider().answer("Question", [source], "Quick Answer"))
    assert answer["is_mock"] and "demonstration" in answer["text"]


def test_context_bound_expiry_and_ownership():
    cache = SearchContextStore(max_entries=1)
    first = cache.put("First", [], 1)
    second = cache.put("Second", [], 1)
    with pytest.raises(HTTPException):
        cache.get(first, 1)
    with pytest.raises(HTTPException):
        cache.get(second, 2)
    cache.entries[second]["expires"] = 0
    with pytest.raises(HTTPException):
        cache.get(second, 1)
