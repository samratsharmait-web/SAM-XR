
"""Create indexed pages table.

Revision ID: a83e29c4501b
Revises: bff2cab03220
"""

from alembic import op
import sqlalchemy as sa

revision = "a83e29c4501b"
down_revision = "bff2cab03220"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "indexed_pages",
        sa.Column("url", sa.Text(), nullable=False),
        sa.Column("url_hash", sa.String(64), nullable=False),
        sa.Column("domain", sa.String(255), nullable=False),
        sa.Column("title", sa.String(500), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("source_type", sa.String(30), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id")
    )

    op.create_index(
        "ix_indexed_pages_domain",
        "indexed_pages",
        ["domain"],
        unique=False
    )

    op.create_index(
        "ix_indexed_pages_source_type",
        "indexed_pages",
        ["source_type"],
        unique=False
    )

    op.create_index(
        "ix_indexed_pages_url_hash",
        "indexed_pages",
        ["url_hash"],
        unique=True
    )


def downgrade():
    op.drop_index(
        "ix_indexed_pages_url_hash",
        table_name="indexed_pages"
    )

    op.drop_index(
        "ix_indexed_pages_source_type",
        table_name="indexed_pages"
    )

    op.drop_index(
        "ix_indexed_pages_domain",
        table_name="indexed_pages"
    )

    op.drop_table("indexed_pages")
