from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy import text
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from app.config.settings import get_settings
from app.database.session import Base, engine, get_db
from app.routes import auth, search, memory
from app.utils.rate_limit import RateLimitMiddleware

settings = get_settings()


@asynccontextmanager
async def lifespan(app):
    # Production schema changes are exclusively managed with Alembic.
    if settings.environment != "production":
        Base.metadata.create_all(engine)
    yield


app = FastAPI(
    title="SAM-XR API",
    version="1.0.0",
    description="Search aggregation and research workspace. Default providers are explicitly labeled mocks.",
    lifespan=lifespan,
)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(SQLAlchemyError)
async def database_error(request, exc):
    logging.getLogger("nail").error("Database operation failed: %s", type(exc).__name__)
    return JSONResponse(
        {"detail": "Data service is temporarily unavailable."}, status_code=503
    )


@app.exception_handler(Exception)
async def unexpected_error(request, exc):
    logging.getLogger("nail").error(
        "Unexpected request failure: %s", type(exc).__name__
    )
    return JSONResponse(
        {"detail": "Something went wrong. Please try again."}, status_code=500
    )


@app.get("/health", tags=["Operations"])
def health():
    return {
        "status": "ok",
        "search_provider": settings.search_provider,
        "ai_provider": settings.ai_provider,
        "demo": settings.search_provider == "mock",
    }


@app.get("/ready", tags=["Operations"])
def ready(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1 FROM users LIMIT 1"))
    return {"status": "ready"}


app.include_router(auth.router)
app.include_router(search.router)
app.include_router(memory.router)


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    # Pydantic's default error body may echo submitted passwords.
    errors = [
        {"loc": list(e["loc"]), "msg": e["msg"], "type": e["type"]}
        for e in exc.errors()
    ]
    return JSONResponse({"detail": errors}, status_code=422)
