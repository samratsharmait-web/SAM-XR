from datetime import datetime, timezone
from sqlalchemy import String, Text, ForeignKey, Boolean, DateTime, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database.session import Base


def now():
    return datetime.now(timezone.utc)


class Record:
    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class User(Record, Base):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    password_hash: Mapped[str] = mapped_column(String(255))
    remember_history: Mapped[bool] = mapped_column(Boolean, default=True)
    sessions: Mapped[list["AuthSession"]] = relationship(cascade="all, delete-orphan")
    histories: Mapped[list["SearchHistory"]] = relationship(
        cascade="all, delete-orphan"
    )
    saved_searches: Mapped[list["SavedSearch"]] = relationship(
        cascade="all, delete-orphan"
    )
    favorites: Mapped[list["Favorite"]] = relationship(cascade="all, delete-orphan")
    journeys: Mapped[list["SearchJourney"]] = relationship(cascade="all, delete-orphan")
    workspaces: Mapped[list["Workspace"]] = relationship(cascade="all, delete-orphan")


class Owned:
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )


class AuthSession(Record, Owned, Base):
    __tablename__ = "auth_sessions"
    jti: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class SearchHistory(Record, Owned, Base):
    __tablename__ = "search_history"
    query: Mapped[str] = mapped_column(String(500))
    mode: Mapped[str] = mapped_column(String(30), default="ai")
    focus: Mapped[str] = mapped_column(String(30), default="web")


class SavedSearch(Record, Owned, Base):
    __tablename__ = "saved_searches"
    query: Mapped[str] = mapped_column(String(500))
    mode: Mapped[str] = mapped_column(String(30), default="ai")
    focus: Mapped[str] = mapped_column(String(30), default="web")


class Favorite(Record, Owned, Base):
    __tablename__ = "favorites"
    title: Mapped[str] = mapped_column(String(500))
    url: Mapped[str] = mapped_column(String(2048))
    description: Mapped[str] = mapped_column(Text, default="")


class SearchJourney(Record, Owned, Base):
    __tablename__ = "search_journeys"
    name: Mapped[str] = mapped_column(String(120))
    items: Mapped[list["JourneyItem"]] = relationship(
        cascade="all, delete-orphan", order_by="JourneyItem.id"
    )


class JourneyItem(Record, Base):
    __tablename__ = "journey_items"
    journey_id: Mapped[int] = mapped_column(
        ForeignKey("search_journeys.id", ondelete="CASCADE"), index=True
    )
    parent_id: Mapped[int | None] = mapped_column(
        ForeignKey("journey_items.id", ondelete="SET NULL"), nullable=True
    )
    query: Mapped[str] = mapped_column(String(500))
    mode: Mapped[str] = mapped_column(String(30), default="ai")
    focus: Mapped[str] = mapped_column(String(30), default="web")


class Workspace(Record, Owned, Base):
    __tablename__ = "workspaces"
    name: Mapped[str] = mapped_column(String(120))
    items: Mapped[list["WorkspaceItem"]] = relationship(
        cascade="all, delete-orphan", order_by="WorkspaceItem.id"
    )


class WorkspaceItem(Record, Base):
    __tablename__ = "workspace_items"
    workspace_id: Mapped[int] = mapped_column(
        ForeignKey("workspaces.id", ondelete="CASCADE"), index=True
    )
    kind: Mapped[str] = mapped_column(String(30))
    title: Mapped[str] = mapped_column(String(500))
    content: Mapped[dict] = mapped_column(JSON)

# ==========================================
# SAM-XR LOCAL SEARCH ENGINE
# Indexed webpages collected by our crawler
# ==========================================

class IndexedPage(Record, Base):
    __tablename__ = "indexed_pages"

    # Original webpage URL
    url: Mapped[str] = mapped_column(
        Text, nullable=False
    )

    # Unique SHA-256 hash of the URL
    url_hash: Mapped[str] = mapped_column(
        String(64), unique=True, index=True
    )

    # Website domain
    domain: Mapped[str] = mapped_column(
        String(255), index=True
    )

    # Actual webpage title
    title: Mapped[str] = mapped_column(
        String(500)
    )

    # Page summary or meta description
    description: Mapped[str] = mapped_column(
        Text, default=""
    )

    # Extracted searchable webpage content
    content: Mapped[str] = mapped_column(
        Text, default=""
    )

    # Web, academic, documentation, news, etc.
    source_type: Mapped[str] = mapped_column(
        String(30), default="web", index=True
    )

    # Most recent successful crawl
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now
    )
