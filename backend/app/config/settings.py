from functools import lru_cache
from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator
import secrets


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    environment: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite:///./nail-dev.db"
    database_ssl_ca: str | None = None
    jwt_secret: str = ""
    jwt_issuer: str = "nail-api"
    jwt_audience: str = "nail-web"
    jwt_expire_minutes: int = 60
    cors_origins: str = (
        "http://localhost:4173,http://127.0.0.1:4173,http://terminal.local:4173"
    )
    search_provider: Literal["mock", "brave", "local"] = "mock"
    brave_api_key: str = ""
    ai_provider: Literal["mock", "openai"] = "mock"
    openai_api_key: str = ""
    openai_model: str = "gpt-4.1-mini"
    rate_limit_per_minute: int = 90
    auth_rate_limit_per_minute: int = 10

    @model_validator(mode="after")
    def validate_configuration(self):
        if self.environment == "production":
            if len(self.jwt_secret) < 32:
                raise ValueError(
                    "Production requires a random JWT_SECRET of at least 32 characters"
                )
            if not self.database_url.startswith("mysql+pymysql://"):
                raise ValueError("Production requires MySQL")
            if "*" in self.cors_origins or "http://" in self.cors_origins:
                raise ValueError("Production requires explicit HTTPS CORS origins")
        if not self.jwt_secret:
            self.jwt_secret = secrets.token_urlsafe(48)
        if self.search_provider == "brave" and not self.brave_api_key:
            raise ValueError("BRAVE_API_KEY is required for brave")
        if self.ai_provider == "openai" and not self.openai_api_key:
            raise ValueError("OPENAI_API_KEY is required for openai")
        return self


@lru_cache
def get_settings():
    return Settings()
