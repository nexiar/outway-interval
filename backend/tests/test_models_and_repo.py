import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.export_static import export_static_schedules, main as export_static_main
from app.main import create_app
from app.models import (
    LocalizedText,
    ScheduleFile,
    SegmentInput,
    build_schedule_detail,
    build_schedule_summary,
)
from app.repositories import JsonFileScheduleRepository


def _write_json(path: Path, payload: object) -> None:
    path.write_text(json.dumps(payload), encoding="utf-8")


def _valid_segment(**overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "name": "Steady Run",
        "duration_seconds": 120,
        "target_speed": "10,0 km/h",
        "phase": "work",
    }
    base.update(overrides)
    return base


@pytest.mark.unit
class TestScheduleModels:
    @pytest.mark.parametrize("valid_id", ["a", "interval1", "hill_climb-02", "ABC_123-xyz"])
    def test_accepts_valid_schedule_ids(self, valid_id: str) -> None:
        schedule = ScheduleFile.model_validate(
            {
                "id": valid_id,
                "name": "Valid",
                "segments": [_valid_segment()],
            }
        )
        assert schedule.id == valid_id
        assert schedule.description == ""

    @pytest.mark.parametrize(
        "bad_id",
        ["", "with space", "with.dot", "../escape", "sub/dir", "id?query=1", "åäö"],
    )
    def test_rejects_invalid_schedule_ids(self, bad_id: str) -> None:
        with pytest.raises(ValidationError):
            ScheduleFile.model_validate(
                {
                    "id": bad_id,
                    "name": "Invalid",
                    "segments": [_valid_segment()],
                }
            )

    def test_rejects_empty_segments_or_empty_name(self) -> None:
        with pytest.raises(ValidationError):
            ScheduleFile.model_validate({"id": "empty_segs", "name": "Test", "segments": []})

        with pytest.raises(ValidationError):
            ScheduleFile.model_validate(
                {"id": "empty_name", "name": "", "segments": [_valid_segment()]}
            )

    def test_accepts_and_validates_localized_text(self) -> None:
        schedule = ScheduleFile.model_validate(
            {
                "id": "bilingual",
                "name": {"en": "Hill Run", "sv": "Backpass"},
                "description": {"en": "Short hills", "sv": "Korta backar"},
                "segments": [
                    _valid_segment(
                        name={"en": "Hill 1", "sv": "Backe 1"},
                        target_speed={"en": "11.0 km/h", "sv": "11,0 km/h"},
                        notes={"en": "Tall posture", "sv": "Rak hållning"},
                    )
                ],
            }
        )
        assert isinstance(schedule.name, LocalizedText)
        assert schedule.name.en == "Hill Run"
        assert schedule.name.sv == "Backpass"

        # Empty or missing translation in LocalizedText must fail validation
        with pytest.raises(ValidationError):
            ScheduleFile.model_validate(
                {
                    "id": "bad_i18n",
                    "name": {"en": "Only English", "sv": ""},
                    "segments": [_valid_segment()],
                }
            )
        with pytest.raises(ValidationError):
            ScheduleFile.model_validate(
                {
                    "id": "missing_sv",
                    "name": {"en": "Missing Swedish"},
                    "segments": [_valid_segment()],
                }
            )

    @pytest.mark.parametrize("bad_difficulty", [0, -1, 11])
    def test_rejects_out_of_range_difficulty(self, bad_difficulty: int) -> None:
        with pytest.raises(ValidationError):
            ScheduleFile.model_validate(
                {
                    "id": "bad_diff",
                    "name": "Bad Difficulty",
                    "difficulty": bad_difficulty,
                    "segments": [_valid_segment()],
                }
            )

    def test_validates_pace_slider_bounds(self) -> None:
        valid = ScheduleFile.model_validate(
            {
                "id": "slider_ok",
                "name": "Slider OK",
                "pace_slider": {
                    "min_kmh": 10.0,
                    "max_kmh": 20.0,
                    "step_kmh": 0.1,
                    "default_kmh": 14.0,
                },
                "segments": [_valid_segment(scale_role="work")],
            }
        )
        assert valid.pace_slider is not None
        assert valid.pace_slider.default_kmh == 14.0
        assert valid.segments[0].scale_role == "work"

        # default outside [min, max] must fail
        with pytest.raises(ValidationError):
            ScheduleFile.model_validate(
                {
                    "id": "slider_bad_default",
                    "name": "Bad Default",
                    "pace_slider": {
                        "min_kmh": 10.0,
                        "max_kmh": 20.0,
                        "step_kmh": 0.1,
                        "default_kmh": 21.0,
                    },
                    "segments": [_valid_segment()],
                }
            )

        # min >= max must fail
        with pytest.raises(ValidationError):
            ScheduleFile.model_validate(
                {
                    "id": "slider_bad_range",
                    "name": "Bad Range",
                    "pace_slider": {
                        "min_kmh": 15.0,
                        "max_kmh": 14.0,
                        "step_kmh": 0.1,
                        "default_kmh": 14.5,
                    },
                    "segments": [_valid_segment()],
                }
            )

    @pytest.mark.parametrize(
        "overrides",
        [
            {"name": ""},
            {"duration_seconds": 0},
            {"duration_seconds": -1},
            {"target_speed": ""},
            {"phase": "sprint"},
        ],
    )
    def test_rejects_invalid_segment_fields(self, overrides: dict[str, object]) -> None:
        with pytest.raises(ValidationError):
            SegmentInput.model_validate(_valid_segment(**overrides))

    def test_builders_preserve_notes_and_compute_offsets(self) -> None:
        raw = ScheduleFile.model_validate(
            {
                "id": "two_part",
                "name": "Two Part",
                "description": "Warmup and work",
                "segments": [
                    _valid_segment(name="Warm", duration_seconds=90, phase="warmup"),
                    _valid_segment(
                        name="Push",
                        duration_seconds=45,
                        phase="work",
                        notes="2% incline",
                    ),
                ],
            }
        )

        summary = build_schedule_summary(raw)
        assert summary.total_duration_seconds == 135
        assert summary.segment_count == 2
        assert [s.model_dump() for s in summary.phase_slices] == [
            {"phase": "warmup", "duration_seconds": 90},
            {"phase": "work", "duration_seconds": 45},
        ]

        detail = build_schedule_detail(raw)
        assert detail.total_duration_seconds == 135
        assert detail.segment_count == 2
        assert detail.segments[0].start_seconds == 0
        assert detail.segments[0].end_seconds == 90
        assert detail.segments[0].notes is None
        assert detail.segments[1].start_seconds == 90
        assert detail.segments[1].end_seconds == 135
        assert detail.segments[1].notes == "2% incline"


@pytest.mark.unit
class TestRepositoryEdgeCases:
    def test_ignores_non_json_files_and_subdirectories(self, tmp_path: Path) -> None:
        (tmp_path / "notes.txt").write_text("not a schedule", encoding="utf-8")
        (tmp_path / "nested.json").mkdir()  # directory with .json suffix
        _write_json(
            tmp_path / "02_second.json",
            {"id": "second", "name": "Second", "segments": [_valid_segment()]},
        )
        _write_json(
            tmp_path / "01_first.json",
            {"id": "first", "name": "First", "segments": [_valid_segment()]},
        )

        repo = JsonFileScheduleRepository(tmp_path)
        summaries = repo.list_schedules()
        assert [s.id for s in summaries] == ["first", "second"]

    def test_falls_back_when_filename_id_conflicts_with_json_id(self, tmp_path: Path) -> None:
        # File named target.json actually holds id="other", while real_file.json holds id="target"
        _write_json(
            tmp_path / "target.json",
            {"id": "other", "name": "Other Workout", "segments": [_valid_segment()]},
        )
        _write_json(
            tmp_path / "real_file.json",
            {"id": "target", "name": "Target Workout", "segments": [_valid_segment()]},
        )

        repo = JsonFileScheduleRepository(tmp_path)
        detail = repo.get_schedule("target")
        assert detail is not None
        assert detail.name == "Target Workout"

    def test_rejects_empty_and_malformed_ids_in_get_schedule(self, tmp_path: Path) -> None:
        repo = JsonFileScheduleRepository(tmp_path)
        assert repo.get_schedule("") is None
        assert repo.get_schedule("bad id") is None
        assert repo.get_schedule("interval1.json") is None


@pytest.mark.unit
class TestStaticExportEdgeCases:
    def test_empty_directory_exports_empty_list(self, tmp_path: Path) -> None:
        src = tmp_path / "src"
        src.mkdir()
        out = tmp_path / "out"

        count = export_static_schedules(src, out)
        assert count == 0
        assert json.loads((out / "schedules.json").read_text(encoding="utf-8")) == []
        assert (out / "schedules").is_dir()

    def test_cli_main_exports_from_arguments(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
    ) -> None:
        src = tmp_path / "schedules"
        src.mkdir()
        _write_json(
            src / "demo.json",
            {"id": "demo", "name": "Demo", "segments": [_valid_segment()]},
        )
        out = tmp_path / "static-api"

        monkeypatch.setattr(
            sys,
            "argv",
            ["app.export_static", "--schedules-dir", str(src), "--output", str(out)],
        )
        export_static_main()

        captured = capsys.readouterr()
        assert "Exported 1 schedule(s)" in captured.out
        assert (out / "schedules.json").is_file()
        assert (out / "schedules" / "demo.json").is_file()


@pytest.mark.api
class TestApiEdgeCases:
    def test_create_app_uses_schedules_dir_env_var(
        self, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        _write_json(
            tmp_path / "custom.json",
            {"id": "custom", "name": "Custom Env Workout", "segments": [_valid_segment()]},
        )
        monkeypatch.setenv("SCHEDULES_DIR", str(tmp_path))

        client = TestClient(create_app())
        list_resp = client.get("/api/v1/schedules")
        assert list_resp.status_code == 200
        assert [item["id"] for item in list_resp.json()] == ["custom"]

        detail_resp = client.get("/api/v1/schedules/custom")
        assert detail_resp.status_code == 200
        assert detail_resp.json()["name"] == "Custom Env Workout"

    def test_empty_schedules_dir_returns_empty_array(self, tmp_path: Path) -> None:
        client = TestClient(create_app(repository=JsonFileScheduleRepository(tmp_path)))
        resp = client.get("/api/v1/schedules")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_every_listed_schedule_detail_is_fetchable(self) -> None:
        client = TestClient(create_app())
        summaries = client.get("/api/v1/schedules").json()
        assert len(summaries) >= 4

        for summary in summaries:
            resp = client.get(f"/api/v1/schedules/{summary['id']}")
            assert resp.status_code == 200
            detail = resp.json()
            assert detail["id"] == summary["id"]
            assert detail["name"] == summary["name"]
            assert detail["total_duration_seconds"] == summary["total_duration_seconds"]
            assert detail["segment_count"] == summary["segment_count"]
