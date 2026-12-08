from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from app.config.settings import get_settings


class Base(DeclarativeBase):
    pass


settings = get_settings()
args = (
    {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
)
if settings.database_ssl_ca and not settings.database_url.startswith("sqlite"):
    args["ssl"] = {"ca": settings.database_ssl_ca, "check_hostname": True}
engine = create_engine(settings.database_url, pool_pre_ping=True, connect_args=args)
if settings.database_url.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def get_db():
    with SessionLocal() as db:
        try:
            yield db
        except Exception:
            db.rollback()
            raise
