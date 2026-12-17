from functools import lru_cache

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-based configuration. Every value can be set with a REPERIO_ prefixed variable."""

    model_config = SettingsConfigDict(env_prefix="REPERIO_", env_file=".env", extra="ignore")

    env: str = "development"
    database_url: str = "postgresql+psycopg://reperio:reperio@localhost:5432/reperio"
    secret_key: str = Field(default="change-me-in-production", min_length=16)
    access_token_minutes: int = 60 * 12
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:8080"]
    log_level: str = "INFO"
    log_json: bool = True

    # Media storage: "local" (a directory or volume) or "s3" (AWS S3 or any S3-compatible service)
    storage_backend: str = "local"
    local_media_dir: str = "./media-data"
    s3_endpoint_url: str | None = None
    s3_bucket: str = "reperio-media"
    s3_access_key: str | None = None
    s3_secret_key: str | None = None
    s3_region: str = "us-east-1"
    max_upload_mb: int = 25

    seed_on_start: bool = False
    content_dir: str = "./content"

    @field_validator("s3_endpoint_url", "s3_access_key", "s3_secret_key", mode="before")
    @classmethod
    def _blank_is_unset(cls, v):
        # Docker Compose passes unset optional values as empty strings.
        return v or None

    @model_validator(mode="after")
    def _production_needs_a_real_secret(self):
        if self.env == "production" and self.secret_key == "change-me-in-production":
            raise ValueError("Set REPERIO_SECRET_KEY before running in production")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
