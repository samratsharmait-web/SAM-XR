
from sqlalchemy import text

from app.database.session import engine


def initialize_fts_index():
    """
    Create and synchronize SAM-XR's SQLite FTS5 index.
    """

    if engine.dialect.name != "sqlite":
        raise RuntimeError(
            "FTS5 setup currently supports SQLite only."
        )

    print("\nSAM-XR Full-Text Search Index")
    print("=============================")

    with engine.begin() as connection:

        # 1. Create the full-text search table.
        connection.execute(text("""
            CREATE VIRTUAL TABLE IF NOT EXISTS indexed_pages_fts
            USING fts5(
                title,
                description,
                content,
                content='indexed_pages',
                content_rowid='id',
                tokenize='unicode61 remove_diacritics 2'
            )
        """))

        # 2. Automatically index newly crawled pages.
        connection.execute(text("""
            CREATE TRIGGER IF NOT EXISTS indexed_pages_ai
            AFTER INSERT ON indexed_pages
            BEGIN
                INSERT INTO indexed_pages_fts(
                    rowid, title, description, content
                )
                VALUES(
                    new.id,
                    new.title,
                    new.description,
                    new.content
                );
            END
        """))

        # 3. Remove deleted webpages from the index.
        connection.execute(text("""
            CREATE TRIGGER IF NOT EXISTS indexed_pages_ad
            AFTER DELETE ON indexed_pages
            BEGIN
                INSERT INTO indexed_pages_fts(
                    indexed_pages_fts,
                    rowid,
                    title,
                    description,
                    content
                )
                VALUES(
                    'delete',
                    old.id,
                    old.title,
                    old.description,
                    old.content
                );
            END
        """))

        # 4. Update the index when webpage content changes.
        connection.execute(text("""
            CREATE TRIGGER IF NOT EXISTS indexed_pages_au
            AFTER UPDATE ON indexed_pages
            BEGIN
                INSERT INTO indexed_pages_fts(
                    indexed_pages_fts,
                    rowid,
                    title,
                    description,
                    content
                )
                VALUES(
                    'delete',
                    old.id,
                    old.title,
                    old.description,
                    old.content
                );

                INSERT INTO indexed_pages_fts(
                    rowid,
                    title,
                    description,
                    content
                )
                VALUES(
                    new.id,
                    new.title,
                    new.description,
                    new.content
                );
            END
        """))

        # 5. Index all existing crawled webpages.
        connection.execute(text("""
            INSERT INTO indexed_pages_fts(
                indexed_pages_fts
            )
            VALUES ('rebuild')
        """))

        total = connection.execute(text("""
            SELECT COUNT(*) FROM indexed_pages
        """)).scalar_one()

        print("FTS5 table created successfully.")
        print("Automatic synchronization triggers ready.")
        print(f"Stored webpages processed: {total}")

        # 6. Test full-text relevance ranking.
        rows = connection.exec_driver_sql("""
            SELECT
                p.title,
                ROUND(
                    bm25(indexed_pages_fts, 8.0, 3.0, 1.0),
                    6
                ) AS score
            FROM indexed_pages_fts
            JOIN indexed_pages AS p
                ON p.id = indexed_pages_fts.rowid
            WHERE indexed_pages_fts MATCH ?
            ORDER BY score ASC
            LIMIT 5
        """, ("Python data structures",)).all()

        print("\nBM25 Search Test")
        print("----------------")

        if not rows:
            print("No matching indexed pages found.")

        for position, row in enumerate(rows, start=1):
            print(f"{position}. {row.title}")
            print(f"   BM25 score: {row.score}")

    print("\nSAM-XR FTS5 initialization complete.")


if __name__ == "__main__":
    initialize_fts_index()
