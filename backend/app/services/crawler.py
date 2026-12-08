
import asyncio
import hashlib
import ipaddress
import socket
import sys
from collections import deque
from datetime import datetime, timezone
from urllib.parse import urljoin, urlsplit, urlunsplit
from urllib.robotparser import RobotFileParser

import httpx
from bs4 import BeautifulSoup
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import Base, engine
from app.models.entities import IndexedPage


USER_AGENT = "SAM-XRBot/0.1 (educational search crawler)"

MAX_PAGE_BYTES = 1_500_000
MAX_ROBOTS_BYTES = 100_000

# Crawl up to 20 pages per run.
MAX_PAGES = 20

# Follow links up to 2 levels from the starting pages.
MAX_DEPTH = 2

# Maximum number of URLs in the discovery queue.
MAX_QUEUED_URLS = 200

MIN_DELAY_SECONDS = 2.0
MAX_CRAWL_DELAY_SECONDS = 30.0


def normalize_url(
    raw_url: str,
    base_url: str | None = None,
) -> str | None:
    """Normalize HTTPS links and remove fragments."""
    try:
        absolute = (
            urljoin(base_url, raw_url)
            if base_url
            else raw_url
        )

        parsed = urlsplit(absolute)

        if (
            parsed.scheme != "https"
            or not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.port not in (None, 443)
            or len(absolute) > 2048
            or parsed.query
        ):
            return None

        # Do not accept direct IP-address URLs.
        try:
            ipaddress.ip_address(parsed.hostname)
            return None
        except ValueError:
            pass

        return urlunsplit((
            "https",
            parsed.netloc.lower(),
            parsed.path or "/",
            "",
            "",
        ))

    except ValueError:
        return None


async def is_public_url(url: str) -> bool:
    """Reject hosts resolving to private network addresses."""
    try:
        host = urlsplit(url).hostname

        if not host:
            return False

        addresses = await asyncio.to_thread(
            socket.getaddrinfo,
            host,
            443,
            type=socket.SOCK_STREAM,
        )

        return bool(addresses) and all(
            ipaddress.ip_address(
                entry[4][0]
            ).is_global
            for entry in addresses
        )

    except (OSError, ValueError):
        return False


async def load_robots(
    client: httpx.AsyncClient,
    url: str,
):
    """Load robots.txt and its crawl-delay rules."""
    parsed = urlsplit(url)

    robots_url = (
        f"https://{parsed.netloc}/robots.txt"
    )

    try:
        async with client.stream(
            "GET",
            robots_url,
        ) as response:

            if response.status_code == 404:
                parser = RobotFileParser()
                parser.parse([])
                return parser, MIN_DELAY_SECONDS

            if response.status_code != 200:
                return None

            data = bytearray()

            async for chunk in response.aiter_bytes():
                data.extend(chunk)

                if len(data) > MAX_ROBOTS_BYTES:
                    return None

        parser = RobotFileParser()

        parser.parse(
            data.decode(
                "utf-8",
                errors="replace",
            ).splitlines()
        )

        declared_delay = parser.crawl_delay(
            "SAM-XRBot"
        )

        if declared_delay is None:
            declared_delay = parser.crawl_delay("*")

        delay = max(
            MIN_DELAY_SECONDS,
            float(declared_delay or 0),
        )

        if delay > MAX_CRAWL_DELAY_SECONDS:
            return None

        return parser, delay

    except (httpx.HTTPError, ValueError):
        return None


def extract_page(
    html_content: bytes,
    page_url: str,
) -> dict | None:
    """Extract text, metadata, and discovered links."""

    soup = BeautifulSoup(
        html_content,
        "html.parser",
    )

    title = (
        soup.title.get_text(" ", strip=True)
        if soup.title
        else "Untitled Page"
    )

    meta = soup.find(
        "meta",
        attrs={"name": "description"},
    )

    description = (
        str(meta.get("content", "")).strip()
        if meta
        else ""
    )

    # Respect page-level indexing directives.
    robot_directives = " ".join(
        str(tag.get("content", "")).lower()
        for tag in soup.find_all(
            "meta",
            attrs={"name": True},
        )
        if str(tag.get("name", "")).lower()
        in {"robots", "sam-xrbot"}
    )

    noindex = "noindex" in robot_directives
    nofollow = "nofollow" in robot_directives

    # Discover links before removing navigation elements.
    links = []

    for anchor in soup.find_all(
        "a",
        href=True,
    ):
        if "nofollow" in [
            str(rel).lower()
            for rel in anchor.get("rel", [])
        ]:
            continue

        candidate = normalize_url(
            str(anchor["href"]),
            page_url,
        )

        if candidate:
            links.append(candidate)

        if len(links) >= MAX_QUEUED_URLS:
            break


    # Remove navigation, sidebars and irrelevant HTML.
    for element in soup.select(
        "script, style, nav, footer, header, "
        "noscript, svg, iframe, "
        ".related, .sphinxsidebar, "
        ".toctree-wrapper, .wy-breadcrumbs, "
        ".rst-footer-buttons, "
        ".bd-sidebar-primary, .bd-sidebar-secondary, "
        "[role='navigation'], "
        "[aria-label='breadcrumbs']"
    ):
        element.decompose()

    # Prefer the actual article body over the page layout.
    main = (
        soup.select_one("main article")
        or soup.select_one("article")
        or soup.select_one("div.body[role='main']")
        or soup.select_one("[role='main']")
        or soup.select_one("main")
        or soup.body
    )


    if main is None:
        return None

    content = " ".join(
        " ".join(main.stripped_strings).split()
    )

    if len(content) < 60:
        return None

    if not description:
        description = content[:300]

    return {
        "title": title[:500],
        "description": description[:1000],
        "content": content[:50000],
        "links": list(dict.fromkeys(links)),
        "noindex": noindex,
        "nofollow": nofollow,
    }


async def download_page(
    client: httpx.AsyncClient,
    url: str,
) -> dict | None:
    """Download a bounded HTML page."""

    async with client.stream(
        "GET",
        url,
    ) as response:

        if response.status_code != 200:
            print(
                f"Skipped HTTP {response.status_code}: {url}"
            )
            return None

        content_type = response.headers.get(
            "content-type", ""
        ).lower()

        if "text/html" not in content_type:
            print(f"Skipped non-HTML: {url}")
            return None

        data = bytearray()

        async for chunk in response.aiter_bytes():
            data.extend(chunk)

            if len(data) > MAX_PAGE_BYTES:
                print(f"Skipped oversized page: {url}")
                return None

        page = extract_page(bytes(data), url)

        if page:
            robots_header = response.headers.get(
                "x-robots-tag", ""
            ).lower()

            if "noindex" in robots_header:
                page["noindex"] = True

            if "nofollow" in robots_header:
                page["nofollow"] = True

        return page


def save_page(
    db: Session,
    url: str,
    page: dict,
) -> None:
    """Save or update a real indexed webpage."""

    domain = urlsplit(url).hostname or ""

    url_hash = hashlib.sha256(
        url.encode()
    ).hexdigest()

    record = db.scalar(
        select(IndexedPage).where(
            IndexedPage.url_hash == url_hash
        )
    )

    source_type = (
        "documentation"
        if domain.startswith(
            ("docs.", "developer.")
        )
        or domain == "fastapi.tiangolo.com"
        else "web"
    )

    if record is None:
        record = IndexedPage(
            url=url,
            url_hash=url_hash,
            domain=domain,
        )
        db.add(record)

    record.title = page["title"]
    record.description = page["description"]
    record.content = page["content"]
    record.source_type = source_type
    record.fetched_at = datetime.now(
        timezone.utc
    )

    db.commit()


async def crawl(urls: list[str]) -> None:
    """Discover and index pages using breadth-first crawling."""

    seeds = list(
        dict.fromkeys(
            filter(
                None,
                (
                    normalize_url(url)
                    for url in urls
                ),
            )
        )
    )

    if not seeds:
        print(
            "Provide at least one valid HTTPS page URL "
            "without a query string."
        )
        return

    # Only crawl hosts explicitly provided as seeds.
    allowed_hosts = {
        urlsplit(url).hostname
        for url in seeds
    }

    # Breadth-first search queue.
    queue = deque(
        (url, 0)
        for url in seeds[:MAX_QUEUED_URLS]
    )

    queued = {
        url
        for url, _ in queue
    }

    visited = set()
    robots_cache = {}
    last_request_at = {}

    indexed = 0
    last_host = None

    Base.metadata.create_all(engine)

    print("\nSAM-XR Discovery Crawler")
    print(
        f"Maximum pages: {MAX_PAGES} "
        f"| Link depth: {MAX_DEPTH}"
    )

    async with httpx.AsyncClient(
        timeout=20.0,
        follow_redirects=False,
        trust_env=False,
        headers={
            "User-Agent": USER_AGENT
        },
    ) as client:

        with Session(engine) as db:

            while (
                queue
                and len(visited) < MAX_PAGES
            ):

                # Prefer a different website when possible.
                offset = 0

                if last_host is not None:
                    offset = next(
                        (
                            i
                            for i, (candidate, _) in enumerate(queue)
                            if urlsplit(candidate).hostname != last_host
                        ),
                        0,
                    )

                # Select the URL without losing queue order.
                queue.rotate(-offset)
                url, depth = queue.popleft()
                queue.rotate(offset)

                last_host = urlsplit(url).hostname


                if url in visited:
                    continue

                visited.add(url)

                host = urlsplit(url).hostname

                print(
                    f"\nChecking (depth {depth}): {url}"
                )

                if (
                    host not in allowed_hosts
                    or not await is_public_url(url)
                ):
                    print(
                        "Skipped: URL is outside "
                        "the approved public hosts"
                    )
                    continue

                if host not in robots_cache:
                    robots_cache[host] = (
                        await load_robots(
                            client,
                            url,
                        )
                    )

                    last_request_at[host] = (
                        asyncio.get_running_loop().time()
                    )

                policy = robots_cache[host]

                if policy is None:
                    print(
                        "Skipped: could not verify "
                        "robots.txt or crawl delay"
                    )
                    continue

                parser, delay = policy

                if not parser.can_fetch(
                    "SAM-XRBot",
                    url,
                ):
                    print(
                        "Skipped: robots.txt "
                        "disallows this URL"
                    )
                    continue

                elapsed = (
                    asyncio.get_running_loop().time()
                    - last_request_at[host]
                )

                await asyncio.sleep(
                    max(0.0, delay - elapsed)
                )

                last_request_at[host] = (
                    asyncio.get_running_loop().time()
                )

                try:
                    page = await download_page(
                        client,
                        url,
                    )

                    if page is None:
                        continue

                    if not page["noindex"]:
                        save_page(
                            db,
                            url,
                            page,
                        )

                        indexed += 1

                        print(
                            f"Indexed: {page['title']}"
                        )
                    else:
                        print(
                            "Skipped indexing: "
                            "noindex directive"
                        )

                    # Follow discovered links if depth allows.
                    if (
                        depth < MAX_DEPTH
                        and not page["nofollow"]
                    ):
                        added = 0

                        for link in page["links"]:
                            if (
                                urlsplit(link).hostname
                                not in allowed_hosts
                                or link in queued
                                or len(queued)
                                >= MAX_QUEUED_URLS
                            ):
                                continue

                            queue.append(
                                (link, depth + 1)
                            )

                            queued.add(link)
                            added += 1

                        print(
                            f"Discovered {added} "
                            "new in-scope links"
                        )

                except (
                    httpx.HTTPError,
                    OSError,
                    ValueError,
                ) as exc:
                    print(
                        "Skipped due to "
                        f"{type(exc).__name__}"
                    )

                except Exception:
                    db.rollback()
                    raise

    print("\nCrawler finished.")
    print(f"Pages checked: {len(visited)}")
    print(f"Pages indexed this run: {indexed}")
    print(
        "URLs discovered/queued: "
        f"{len(queued)}"
    )


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(
            "Usage: python -m app.services.crawler "
            "https://docs.python.org/3/tutorial/"
        )
        sys.exit(1)

    asyncio.run(crawl(sys.argv[1:]))
