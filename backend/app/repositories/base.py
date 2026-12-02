from typing import Protocol

from app.models import ScheduleDetail, ScheduleSummary


class ScheduleRepository(Protocol):
    """Storage interface for workout schedules.

    v1 reads flat JSON files via JsonFileScheduleRepository.
    To migrate to SQLite/PostgreSQL later, implement these two methods
    and swap the repository wired in app/main.py.
    """

    def list_schedules(self) -> list[ScheduleSummary]:
        """Return summaries for all available workout schedules."""
        ...

    def get_schedule(self, schedule_id: str) -> ScheduleDetail | None:
        """Return full details for one schedule, or None if it does not exist."""
        ...
