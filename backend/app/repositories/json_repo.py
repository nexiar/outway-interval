import json
import logging
import re
from pathlib import Path

from pydantic import ValidationError

from app.models import (
    SCHEDULE_ID_PATTERN,
    ScheduleDetail,
    ScheduleFile,
    ScheduleSummary,
    build_schedule_detail,
    build_schedule_summary,
)

logger = logging.getLogger(__name__)
_VALID_ID_RE = re.compile(SCHEDULE_ID_PATTERN)


class JsonFileScheduleRepository:
    """Loads workout schedules from individual *.json files in a directory.

    Files are read fresh on each request so editing or adding a JSON file
    in data/schedules/ shows up immediately on page refresh.
    """

    def __init__(self, schedules_dir: Path) -> None:
        self._schedules_dir = schedules_dir

    def _load_file(self, path: Path) -> ScheduleFile | None:
        try:
            raw_text = path.read_text(encoding="utf-8")
            data = json.loads(raw_text)
            return ScheduleFile.model_validate(data)
        except (OSError, json.JSONDecodeError, ValidationError) as exc:
            logger.warning("Skipping invalid schedule file %s: %s", path.name, exc)
            return None

    def list_schedules(self) -> list[ScheduleSummary]:
        if not self._schedules_dir.is_dir():
            logger.warning("Schedules directory does not exist: %s", self._schedules_dir)
            return []

        summaries: list[ScheduleSummary] = []
        for path in sorted(self._schedules_dir.glob("*.json")):
            schedule = self._load_file(path)
            if schedule is not None:
                summaries.append(build_schedule_summary(schedule))

        return summaries

    def get_schedule(self, schedule_id: str) -> ScheduleDetail | None:
        if not _VALID_ID_RE.match(schedule_id):
            return None

        if not self._schedules_dir.is_dir():
            return None

        # Fast path: file is named <schedule_id>.json
        direct_path = self._schedules_dir / f"{schedule_id}.json"
        if direct_path.is_file():
            schedule = self._load_file(direct_path)
            if schedule is not None and schedule.id == schedule_id:
                return build_schedule_detail(schedule)

        # Fallback: scan directory in case filename differs from JSON "id"
        for path in sorted(self._schedules_dir.glob("*.json")):
            schedule = self._load_file(path)
            if schedule is not None and schedule.id == schedule_id:
                return build_schedule_detail(schedule)

        return None
