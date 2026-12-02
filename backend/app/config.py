from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# Default to <repo>/data/schedules when running locally from backend/.
# In Docker, SCHEDULES_DIR is overridden via environment variable to /app/data/schedules.
DEFAULT_SCHEDULES_DIR = Path(__file__).resolve().parents[2] / "data" / "schedules"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    schedules_dir: Path = DEFAULT_SCHEDULES_DIR


def get_settings() -> Settings:
    return Settings()
