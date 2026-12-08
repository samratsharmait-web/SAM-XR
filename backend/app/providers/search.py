
import asyncio
import hashlib
import html
import logging
import re
from abc import ABC, abstractmethod
from urllib.parse import quote, urlparse

import httpx
from fastapi import HTTPException
from sqlalchemy import or_, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config.settings import get_settings
from app.database.session import engine
from app.models.entities import IndexedPage
from app.schemas.contracts import SearchResult

def build_query_snippet(page: dict, query: str, limit: int = 240) -> str:
    """Choose a relevant excerpt from actual indexed content."""

    sources = [
        ("description", page.get("description") or ""),
        ("content", page.get("content") or ""),
    ]

    terms = list(
        dict.fromkeys(re.findall(r"[^\W_]+", query.lower()))
    )[:10]

    best_score = -1.0
    best_source = ""
    best_start = 0

    for source_name, raw_text in sources:
        content = re.sub(r"\s+", " ", raw_text).strip()

        if not content:
            continue

        positions = {0}

        for term in terms:
            pattern = re.compile(
                rf"(?<!\w){re.escape(term)}(?!\w)",
                re.IGNORECASE,
            )

            for index, match in enumerate(pattern.finditer(content)):
                positions.add(max(0, match.start() - 55))

                if index >= 14:
                    break

        for start in positions:
            excerpt = content[start:start + limit]

            score = sum(
                bool(
                    re.search(
                        rf"(?<!\w){re.escape(term)}(?!\w)",
                        excerpt,
                        re.IGNORECASE,
                    )
                )
                for term in terms
            ) * 5

            if len(terms) > 1 and query.lower().strip() in excerpt.lower():
                score += 20

            if source_name == "description":
                score += 0.5

            if score > best_score:
                best_score = score
                best_source = content
                best_start = start

    if not best_source:
        return ""

    start = best_start

    if start > 0:
        next_space = best_source.find(" ", start)
        if 0 <= next_space - start <= 20:
            start = next_space + 1

    end = min(len(best_source), start + limit)

    if end < len(best_source):
        last_space = best_source.rfind(" ", start, end)
        if last_space > start + limit // 2:
            end = last_space

    excerpt = best_source[start:end].strip()

    return (
        ("…" if start > 0 else "")
        + excerpt
        + ("…" if end < len(best_source) else "")
    )


class SearchProvider(ABC):
    @abstractmethod
    async def search(
        self, query: str, mode: str, focus: str
    ) -> list[SearchResult]: ...


class MockSearchProvider(SearchProvider):
    """Fixtures, not retrieved pages. No live results invented."""

    async def search(self, query, mode, focus):
        rows = [
            (
                "A starting point",
                "web",
                "An overview would introduce the topic, define its scope, and link to further reading.",
            ),
            (
                "Research and evidence",
                "academic",
                "A research source would describe its methodology, findings, and limitations. Inspect the full paper before drawing conclusions.",
            ),
            (
                "A practical guide",
                "documentation",
                "Documentation would cover prerequisites, implementation steps, and technical constraints.",
            ),
            (
                "The wider conversation",
                "forums",
                "Community discussion would add practical experiences. Individual experiences do not establish general facts.",
            ),
            (
                "Policy and public information",
                "government",
                "An official publication would add public policy context. Verify jurisdiction and publication date.",
            ),
            (
                "Recent developments",
                "news",
                "A news source would report a dated development and identify the people or organizations involved.",
            ),
            (
                "Video explanations",
                "videos",
                "A video source would offer a visual explanation. Check its sources and creator credentials.",
            ),
            (
                "Products and options",
                "shopping",
                "A shopping source would list specifications and prices. Prices and availability require live verification.",
            ),
            (
                "Research paper",
                "papers",
                "A paper would include an abstract, methods, and citations. Peer review and evidence quality would need inspection.",
            ),
        ]

        selected = (
            focus
            if focus != "web"
            else {
                "academic": "academic",
                "code": "documentation",
                "news": "news",
                "shopping": "shopping",
            }.get(mode, "web")
        )

        if mode == "images":
            return []

        if selected != "web":
            rows = [r for r in rows if r[1] == selected]

        return [
            SearchResult(
                id=str(i + 1),
                title=f"{query}: {title}",
                url=f"https://example.com/sam-xr-demo/{quote(kind)}",
                domain="example.com",
                description=description,
                source_type=kind,
                relevance="Illustrative — not ranked",
                is_demo=True,
            )
            for i, (title, kind, description) in enumerate(rows[:6])
        ]


class LocalSearchProvider(SearchProvider):
    """Search SAM-XR's crawled pages with FTS5 and text ranking."""

    async def search(
        self, query: str, mode: str, focus: str
    ) -> list[SearchResult]:

        # Image indexing is not implemented yet.
        if mode == "images":
            return []

        # Extract unique query terms.
        # This also prevents FTS5 operator injection.
        words = list(
            dict.fromkeys(
                re.findall(r"[^\W_]+", query.lower())
            )
        )[:10]

        if not words:
            return []

        source_filter = (
            focus
            if focus != "web"
            else {
                "academic": "academic",
                "code": "documentation",
                "news": "news",
                "shopping": "shopping",
            }.get(mode, "web")
        )

        def fetch_candidates():

            # ---------------------------------
            # PRIMARY SEARCH: SQLite FTS5
            # ---------------------------------

            if engine.dialect.name == "sqlite":

                fts_query = " OR ".join(
                    f'"{word}"' for word in words
                )

                try:
                    with Session(engine) as db:

                        rows = db.execute(
                            text(
                                """
                                SELECT
                                    p.id,
                                    p.title,
                                    p.url,
                                    p.domain,
                                    p.description,
                                    p.content,
                                    p.source_type,
                                    bm25(
                                        indexed_pages_fts,
                                        8.0, 3.0, 1.0
                                    ) AS fts_rank
                                FROM indexed_pages_fts
                                JOIN indexed_pages AS p
                                  ON p.id = indexed_pages_fts.rowid
                                WHERE indexed_pages_fts MATCH :fts_query
                                  AND (
                                    :source_filter = 'web'
                                    OR p.source_type = :source_filter
                                  )
                                ORDER BY fts_rank ASC
                                LIMIT 250
                                """
                            ),
                            {
                                "fts_query": fts_query,
                                "source_filter": source_filter,
                            },
                        ).mappings().all()

                        if rows:
                            return [dict(row) for row in rows], True

                except SQLAlchemyError as exc:
                    logging.getLogger(__name__).warning(
                        "FTS5 unavailable, using text-search fallback (%s)",
                        type(exc).__name__,
                    )

            # ---------------------------------
            # FALLBACK SEARCH: SQL text matching
            # ---------------------------------

            conditions = []

            for word in words:
                pattern = f"%{word}%"

                conditions.extend(
                    [
                        IndexedPage.title.ilike(
                            pattern, escape="\\"
                        ),
                        IndexedPage.description.ilike(
                            pattern, escape="\\"
                        ),
                        IndexedPage.content.ilike(
                            pattern, escape="\\"
                        ),
                    ]
                )

            statement = (
                select(IndexedPage)
                .where(or_(*conditions))
                .order_by(IndexedPage.id.desc())
                .limit(250)
            )

            if source_filter != "web":
                statement = statement.where(
                    IndexedPage.source_type == source_filter
                )

            with Session(engine) as db:
                pages = db.scalars(statement).all()

                return [
                    {
                        "id": page.id,
                        "title": page.title,
                        "url": page.url,
                        "domain": page.domain,
                        "description": page.description,
                        "content": page.content,
                        "source_type": page.source_type,
                    }
                    for page in pages
                ], False

        # Run database operations without blocking FastAPI.
        pages, used_fts = await asyncio.to_thread(
            fetch_candidates
        )

        # ---------------------------------
        # HYBRID RELEVANCE RANKING
        # ---------------------------------

        def calculate_score(page):

            title = (page["title"] or "").lower()
            description = (
                page["description"] or ""
            ).lower()
            content = (page["content"] or "").lower()

            phrase = " ".join(
                query.lower().split()
            )

            score = 0.0
            matched_words = 0

            for word in words:

                pattern = re.compile(
                    rf"(?<!\w){re.escape(word)}(?!\w)"
                )

                title_count = len(
                    pattern.findall(title)
                )

                description_count = len(
                    pattern.findall(description)
                )

                content_count = len(
                    pattern.findall(content)
                )

                if (
                    title_count
                    or description_count
                    or content_count
                ):
                    matched_words += 1

                # Higher importance for matching titles.
                score += min(title_count, 3) * 15

                # Medium importance for descriptions.
                score += min(description_count, 3) * 6

                # Lower importance for page content.
                score += min(content_count, 8)

            # Reward exact multi-word phrases.
            if len(words) > 1:

                if phrase in title:
                    score += 35

                elif phrase in description:
                    score += 18

                elif phrase in content:
                    score += 5

            # Reward pages covering all query terms.
            if matched_words == len(words):
                score += 25
            else:
                score -= 8 * (
                    len(words) - matched_words
                )

            # Add a bounded BM25 relevance boost.
            # Lower BM25 scores mean better matches.
            if used_fts:
                bm25_rank = float(
                    page.get("fts_rank") or 0.0
                )

                bm25_boost = min(
                    20.0,
                    max(
                        0.0,
                        -bm25_rank * 10.0
                    ),
                )

                score += bm25_boost

            return score

        # Sort by final hybrid relevance score.
        ranked = sorted(
            pages,
            key=lambda page: (
                calculate_score(page),
                -page["id"],
            ),
            reverse=True,
        )[:10]

        return [
            SearchResult(
                id=str(page["id"]),
                title=page["title"],
                url=page["url"],
                domain=page["domain"],
                description=build_query_snippet(page, query),
                source_type=page["source_type"],
                relevance=(
                    "Ranked by BM25 and text relevance"
                    if used_fts
                    else "Ranked by local text relevance"
                ),
                is_demo=False,
            )
            for page in ranked
        ]


class BraveSearchProvider(SearchProvider):

    async def search(self, query, mode, focus):

        if mode == "images":
            return []

        focus = (
            focus
            if focus != "web"
            else {
                "code": "documentation",
                "academic": "academic",
                "news": "news",
                "shopping": "shopping",
            }.get(mode, "web")
        )

        filters = {
            "academic": "(site:arxiv.org OR site:scholar.google.com OR site:pubmed.ncbi.nlm.nih.gov)",
            "papers": "(site:arxiv.org OR site:pubmed.ncbi.nlm.nih.gov)",
            "documentation": "(site:docs.python.org OR site:developer.mozilla.org OR site:readthedocs.io OR site:fastapi.tiangolo.com)",
            "forums": "(site:reddit.com OR site:stackoverflow.com)",
            "government": "site:gov",
            "videos": "(site:youtube.com OR site:vimeo.com)",
            "shopping": "buy price",
        }

        endpoint = (
            "news" if focus == "news" else "web"
        )

        settings = get_settings()

        try:
            async with httpx.AsyncClient(
                timeout=20
            ) as client:

                response = await client.get(
                    f"https://api.search.brave.com/res/v1/{endpoint}/search",
                    params={
                        "q": query + " " + filters.get(focus, ""),
                        "count": 10,
                    },
                    headers={
                        "X-Subscription-Token": settings.brave_api_key,
                        "Accept": "application/json",
                    },
                )

                response.raise_for_status()
                data = response.json()

        except (httpx.HTTPError, ValueError):
            raise HTTPException(
                502,
                "Search provider is temporarily unavailable. Please try again.",
            )

        rows = (
            data.get("results", [])
            if endpoint == "news"
            else data.get("web", {}).get("results", [])
        )

        results = []

        for row in rows:

            url = row.get("url", "")
            parsed = urlparse(url)

            if (
                parsed.scheme not in ("http", "https")
                or not parsed.netloc
            ):
                continue

            domain = parsed.hostname or ""

            results.append(
                SearchResult(
                    id=hashlib.sha256(
                        url.encode()
                    ).hexdigest()[:16],
                    title=html.unescape(
                        re.sub(
                            r"<[^>]*>",
                            "",
                            row.get("title", domain),
                        )
                    ),
                    url=url,
                    domain=domain,
                    description=html.unescape(
                        re.sub(
                            r"<[^>]*>",
                            "",
                            row.get("description", ""),
                        )
                    ),
                    source_type=focus,
                    published_at=row.get("page_age"),
                    official=domain.endswith(".gov"),
                )
            )

        return results


def get_search_provider():

    provider = get_settings().search_provider

    if provider == "local":
        return LocalSearchProvider()

    if provider == "brave":
        return BraveSearchProvider()

    return MockSearchProvider()
