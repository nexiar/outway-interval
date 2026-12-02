from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.models import ScheduleDetail, ScheduleSummary
from app.repositories import ScheduleRepository

router = APIRouter(prefix="/api/v1/schedules", tags=["schedules"])


def get_schedule_repository(request: Request) -> ScheduleRepository:
    return request.app.state.schedule_repository


@router.get("", response_model=list[ScheduleSummary])
def list_schedules(
    repo: ScheduleRepository = Depends(get_schedule_repository),
) -> list[ScheduleSummary]:
    return repo.list_schedules()


@router.get("/{schedule_id}", response_model=ScheduleDetail)
def get_schedule(
    schedule_id: str,
    repo: ScheduleRepository = Depends(get_schedule_repository),
) -> ScheduleDetail:
    schedule = repo.get_schedule(schedule_id)
    if schedule is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Schedule '{schedule_id}' not found",
        )
    return schedule
