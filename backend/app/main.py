from fastapi import FastAPI

from app.config import get_settings
from app.repositories import JsonFileScheduleRepository, ScheduleRepository
from app.routers.schedules import router as schedules_router


def create_app(repository: ScheduleRepository | None = None) -> FastAPI:
    app = FastAPI(
        title="Outway Interval API",
        version="0.1.0",
        description="Backend API serving interval training schedules.",
    )

    if repository is None:
        settings = get_settings()
        repository = JsonFileScheduleRepository(settings.schedules_dir)

    app.state.schedule_repository = repository

    @app.get("/api/v1/health", tags=["health"])
    def health_check() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(schedules_router)
    return app


app = create_app()
