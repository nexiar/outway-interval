from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

Phase = Literal["warmup", "work", "recovery", "cooldown"]
ScaleRole = Literal[
    "fixed",
    "easy_jog",
    "warmup_build",
    "work",
    "recovery_jog",
    "cooldown_jog",
]

SCHEDULE_ID_PATTERN = r"^[a-zA-Z0-9_-]+$"

NonEmptyStr = Annotated[str, Field(min_length=1)]


class PaceSliderConfig(BaseModel):
    """Optional pre-start interval speed slider configuration for a workout."""

    min_kmh: float = Field(gt=0)
    max_kmh: float = Field(gt=0)
    step_kmh: float = Field(gt=0)
    default_kmh: float = Field(gt=0)

    @model_validator(mode="after")
    def validate_bounds(self) -> "PaceSliderConfig":
        if self.min_kmh >= self.max_kmh:
            raise ValueError("min_kmh must be strictly less than max_kmh")
        if not (self.min_kmh <= self.default_kmh <= self.max_kmh):
            raise ValueError("default_kmh must be within [min_kmh, max_kmh]")
        return self


class LocalizedText(BaseModel):
    """Required text localized into both English and Swedish."""

    en: NonEmptyStr
    sv: NonEmptyStr


class OptionalLocalizedText(BaseModel):
    """Optional text localized into both English and Swedish."""

    en: str = ""
    sv: str = ""


LocalizedString = NonEmptyStr | LocalizedText
LocalizedDescription = str | OptionalLocalizedText


class SegmentInput(BaseModel):
    """Raw segment as stored in a flat JSON workout file."""

    name: LocalizedString
    duration_seconds: int = Field(gt=0)
    target_speed: LocalizedString
    phase: Phase
    notes: LocalizedDescription | None = None
    scale_role: ScaleRole | None = None


class ScheduleFile(BaseModel):
    """Schema validating a single workout JSON file on disk."""

    id: str = Field(pattern=SCHEDULE_ID_PATTERN)
    name: LocalizedString
    description: LocalizedDescription = ""
    difficulty: int | None = Field(default=None, ge=1, le=10)
    pace_slider: PaceSliderConfig | None = None
    segments: list[SegmentInput] = Field(min_length=1)


class SegmentDetail(SegmentInput):
    """Segment enriched with its position and cumulative start/end timestamps."""

    index: int
    start_seconds: int
    end_seconds: int


class PhaseSlice(BaseModel):
    """Compact phase + duration entry used by the frontend to draw a timeline preview bar."""

    phase: Phase
    duration_seconds: int


class ScheduleSummary(BaseModel):
    """Lightweight workout card payload returned by GET /api/v1/schedules."""

    id: str
    name: LocalizedString
    description: LocalizedDescription
    difficulty: int | None = None
    total_duration_seconds: int
    segment_count: int
    phase_slices: list[PhaseSlice]


class ScheduleDetail(BaseModel):
    """Full workout payload returned by GET /api/v1/schedules/{schedule_id}."""

    id: str
    name: LocalizedString
    description: LocalizedDescription
    difficulty: int | None = None
    pace_slider: PaceSliderConfig | None = None
    total_duration_seconds: int
    segment_count: int
    segments: list[SegmentDetail]


def build_schedule_detail(raw: ScheduleFile) -> ScheduleDetail:
    """Compute cumulative start/end offsets from each segment's duration."""
    segments: list[SegmentDetail] = []
    elapsed = 0

    for idx, seg in enumerate(raw.segments):
        start = elapsed
        end = elapsed + seg.duration_seconds
        segments.append(
            SegmentDetail(
                index=idx,
                name=seg.name,
                duration_seconds=seg.duration_seconds,
                target_speed=seg.target_speed,
                phase=seg.phase,
                notes=seg.notes,
                scale_role=seg.scale_role,
                start_seconds=start,
                end_seconds=end,
            )
        )
        elapsed = end

    return ScheduleDetail(
        id=raw.id,
        name=raw.name,
        description=raw.description,
        difficulty=raw.difficulty,
        pace_slider=raw.pace_slider,
        total_duration_seconds=elapsed,
        segment_count=len(segments),
        segments=segments,
    )


def build_schedule_summary(raw: ScheduleFile) -> ScheduleSummary:
    """Build a summary card payload without duplicating full segment details."""
    total_duration = sum(seg.duration_seconds for seg in raw.segments)
    phase_slices = [
        PhaseSlice(phase=seg.phase, duration_seconds=seg.duration_seconds)
        for seg in raw.segments
    ]
    return ScheduleSummary(
        id=raw.id,
        name=raw.name,
        description=raw.description,
        difficulty=raw.difficulty,
        total_duration_seconds=total_duration,
        segment_count=len(raw.segments),
        phase_slices=phase_slices,
    )
