import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import DEFAULT_SCHEDULES_DIR
from app.export_static import export_static_schedules
from app.main import create_app
from app.models import LocalizedText, OptionalLocalizedText
from app.repositories import JsonFileScheduleRepository


def _write_json(path: Path, payload: object) -> None:
    path.write_text(json.dumps(payload), encoding="utf-8")


@pytest.mark.unit
class TestSeedFastFinishLadder:
    """Verify data/schedules/fast_finish_ladder.json loads with expected segments."""

    def test_fast_finish_ladder_loads_with_expected_segments_and_timestamps(self) -> None:
        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        schedule = repo.get_schedule("fast_finish_ladder")

        assert schedule is not None
        assert schedule.id == "fast_finish_ladder"
        assert schedule.segment_count == 11
        assert schedule.total_duration_seconds == 38 * 60  # 2280 seconds = 38:00

        # Verify cumulative timestamps match every row of interval1.txt
        expected_ranges = [
            (0, 240, "warmup", "6,0 km/h · 1% lutning"),
            (240, 720, "warmup", "10,6 km/h · 1% lutning"),
            (720, 960, "work", "12,5 km/h · 1% lutning"),
            (960, 1050, "recovery", "6,0 eller 9,5 km/h · 1% lutning"),
            (1050, 1230, "work", "13,2 km/h · 1% lutning"),
            (1230, 1320, "recovery", "6,0 eller 9,5 km/h · 1% lutning"),
            (1320, 1440, "work", "14,0 km/h · 1% lutning"),
            (1440, 1560, "recovery", "6,0 eller 9,5 km/h · 1% lutning"),
            (1560, 1680, "work", "14,2 km/h · 1% lutning"),
            (1680, 2100, "cooldown", "10,0 km/h · 1% lutning"),
            (2100, 2280, "cooldown", "6,0 km/h · 1% lutning"),
        ]

        for idx, (start, end, phase, speed) in enumerate(expected_ranges):
            seg = schedule.segments[idx]
            assert seg.index == idx
            assert seg.start_seconds == start
            assert seg.end_seconds == end
            assert seg.phase == phase
            assert isinstance(seg.target_speed, LocalizedText)
            assert seg.target_speed.sv == speed
            assert seg.target_speed.en


@pytest.mark.unit
class TestJsonFileScheduleRepository:
    def test_empty_directory_returns_empty_list(self, tmp_path: Path) -> None:
        repo = JsonFileScheduleRepository(tmp_path)
        assert repo.list_schedules() == []
        assert repo.get_schedule("interval1") is None

    def test_missing_directory_returns_empty_list(self, tmp_path: Path) -> None:
        repo = JsonFileScheduleRepository(tmp_path / "missing")
        assert repo.list_schedules() == []
        assert repo.get_schedule("interval1") is None

    def test_skips_malformed_and_schema_invalid_files(self, tmp_path: Path) -> None:
        _write_json(
            tmp_path / "valid.json",
            {
                "id": "valid",
                "name": "Valid Workout",
                "segments": [
                    {
                        "name": "Warmup",
                        "duration_seconds": 60,
                        "target_speed": "8,0 km/h",
                        "phase": "warmup",
                    }
                ],
            },
        )
        (tmp_path / "broken.json").write_text("{ not valid json", encoding="utf-8")
        _write_json(
            tmp_path / "bad_schema.json",
            {
                "id": "bad_schema",
                "name": "Negative Duration",
                "segments": [
                    {
                        "name": "Impossible",
                        "duration_seconds": -10,
                        "target_speed": "10 km/h",
                        "phase": "work",
                    }
                ],
            },
        )

        repo = JsonFileScheduleRepository(tmp_path)
        summaries = repo.list_schedules()

        assert len(summaries) == 1
        assert summaries[0].id == "valid"
        assert summaries[0].total_duration_seconds == 60
        assert repo.get_schedule("bad_schema") is None

    def test_rejects_path_traversal_ids(self, tmp_path: Path) -> None:
        repo = JsonFileScheduleRepository(tmp_path)
        assert repo.get_schedule("../interval1") is None
        assert repo.get_schedule("sub/file") is None
        assert repo.get_schedule("..%2Fsecret") is None

    def test_finds_schedule_when_filename_differs_from_id(self, tmp_path: Path) -> None:
        _write_json(
            tmp_path / "custom_filename.json",
            {
                "id": "tempo_run",
                "name": "Tempo Run",
                "segments": [
                    {
                        "name": "Tempo",
                        "duration_seconds": 300,
                        "target_speed": "13,0 km/h",
                        "phase": "work",
                    }
                ],
            },
        )
        repo = JsonFileScheduleRepository(tmp_path)
        detail = repo.get_schedule("tempo_run")
        assert detail is not None
        assert detail.name == "Tempo Run"


@pytest.mark.api
class TestSchedulesApi:
    def _make_client(self, schedules_dir: Path = DEFAULT_SCHEDULES_DIR) -> TestClient:
        repo = JsonFileScheduleRepository(schedules_dir)
        app = create_app(repository=repo)
        return TestClient(app)

    def test_health_endpoint(self) -> None:
        client = self._make_client()
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}

    def test_list_schedules_returns_summary_with_phase_slices(self) -> None:
        client = self._make_client()
        response = client.get("/api/v1/schedules")
        assert response.status_code == 200

        data = response.json()
        assert len(data) >= 1
        fast_finish = next(item for item in data if item["id"] == "fast_finish_ladder")
        assert fast_finish["total_duration_seconds"] == 2280
        assert fast_finish["segment_count"] == 11
        assert len(fast_finish["phase_slices"]) == 11
        assert fast_finish["phase_slices"][0] == {"phase": "warmup", "duration_seconds": 240}

    def test_get_schedule_detail(self) -> None:
        client = self._make_client()
        response = client.get("/api/v1/schedules/fast_finish_ladder")
        assert response.status_code == 200

        data = response.json()
        assert data["id"] == "fast_finish_ladder"
        assert data["total_duration_seconds"] == 2280
        assert data["segments"][2]["name"] == {"en": "Speed Block 1", "sv": "Fartblock 1"}
        assert data["segments"][2]["start_seconds"] == 720
        assert data["segments"][2]["end_seconds"] == 960

    def test_get_missing_schedule_returns_404(self) -> None:
        client = self._make_client()
        response = client.get("/api/v1/schedules/does-not-exist")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_get_invalid_id_returns_404(self) -> None:
        client = self._make_client()
        response = client.get("/api/v1/schedules/..%2Fetc%2Fpasswd")
        assert response.status_code == 404


@pytest.mark.unit
class TestSeedMafTest:
    """Verify data/schedules/maf_aerobic_test.json loads with expected segments."""

    def test_maf_test_loads_with_expected_segments_and_timestamps(self) -> None:
        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        schedule = repo.get_schedule("maf_aerobic_test")

        assert schedule is not None
        assert schedule.id == "maf_aerobic_test"
        assert schedule.segment_count == 8
        assert schedule.total_duration_seconds == 50 * 60  # 3000 seconds = 50:00

        expected_ranges = [
            (0, 240, "warmup", "6,0 km/h · 1% lutning"),
            (240, 480, "warmup", "8,5 km/h · 1% lutning"),
            (480, 720, "warmup", "9,5 km/h · 1% lutning"),
            (720, 1320, "work", "10,0 km/h · 1% lutning"),
            (1320, 1920, "work", "10,4 km/h · 1% lutning"),
            (1920, 2520, "work", "10,7 km/h · 1% lutning"),
            (2520, 2820, "cooldown", "9,0 km/h · 1% lutning"),
            (2820, 3000, "cooldown", "5,5 km/h · 1% lutning"),
        ]

        for idx, (start, end, phase, speed) in enumerate(expected_ranges):
            seg = schedule.segments[idx]
            assert seg.index == idx
            assert seg.start_seconds == start
            assert seg.end_seconds == end
            assert seg.phase == phase
            assert isinstance(seg.target_speed, LocalizedText)
            assert seg.target_speed.sv == speed
            assert seg.target_speed.en


@pytest.mark.unit
class TestSeedCruiseTempo:
    """Verify data/schedules/threshold_cruise_4x6.json loads with expected 50-min structure."""

    def test_cruise_tempo_loads_with_expected_segments_and_timestamps(self) -> None:
        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        schedule = repo.get_schedule("threshold_cruise_4x6")

        assert schedule is not None
        assert schedule.id == "threshold_cruise_4x6"
        assert schedule.segment_count == 14
        assert schedule.total_duration_seconds == 50 * 60  # 3000 seconds = 50:00

        expected_ranges = [
            (0, 240, "warmup", "6,0 km/h · 1% lutning"),
            (240, 540, "warmup", "10,0 km/h · 1% lutning"),
            (540, 720, "warmup", "11,2 km/h · 1% lutning"),
            (720, 780, "recovery", "6,0 km/h · 1% lutning"),
            (780, 1140, "work", "11,8 km/h · 1% lutning"),
            (1140, 1200, "recovery", "6,0 km/h · 1% lutning"),
            (1200, 1560, "work", "12,2 km/h · 1% lutning"),
            (1560, 1620, "recovery", "6,0 km/h · 1% lutning"),
            (1620, 1980, "work", "12,6 km/h · 1% lutning"),
            (1980, 2040, "recovery", "6,0 km/h · 1% lutning"),
            (2040, 2400, "work", "13,0 km/h · 1% lutning"),
            (2400, 2460, "recovery", "6,0 km/h · 1% lutning"),
            (2460, 2820, "cooldown", "10,0 km/h · 1% lutning"),
            (2820, 3000, "cooldown", "5,8 km/h · 1% lutning"),
        ]

        for idx, (start, end, phase, speed) in enumerate(expected_ranges):
            seg = schedule.segments[idx]
            assert seg.index == idx
            assert seg.start_seconds == start
            assert seg.end_seconds == end
            assert seg.phase == phase
            assert isinstance(seg.target_speed, LocalizedText)
            assert seg.target_speed.sv == speed
            assert seg.target_speed.en


@pytest.mark.unit
class TestSeedNorwegian4x4:
    """Verify data/schedules/norwegian_4x4.json loads with expected 45-min structure."""

    def test_norwegian_4x4_loads_with_expected_segments_and_timestamps(self) -> None:
        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        schedule = repo.get_schedule("norwegian_4x4")

        assert schedule is not None
        assert schedule.id == "norwegian_4x4"
        assert schedule.pace_slider is not None
        assert schedule.pace_slider.min_kmh == 10.0
        assert schedule.pace_slider.max_kmh == 20.0
        assert schedule.pace_slider.step_kmh == 0.1
        assert schedule.pace_slider.default_kmh == 14.0
        assert schedule.segment_count == 12
        assert schedule.total_duration_seconds == 45 * 60  # 2700 seconds = 45:00

        expected_ranges = [
            (0, 240, "warmup", "6,0 km/h · 1% lutning"),
            (240, 540, "warmup", "10,0 km/h · 1% lutning"),
            (540, 720, "warmup", "11,5 km/h · 1% lutning"),
            (720, 960, "work", "14,0 km/h · 1% lutning"),
            (960, 1140, "recovery", "9,2 km/h · 1% lutning"),
            (1140, 1380, "work", "14,0 km/h · 1% lutning"),
            (1380, 1560, "recovery", "9,2 km/h · 1% lutning"),
            (1560, 1800, "work", "14,0 km/h · 1% lutning"),
            (1800, 1980, "recovery", "9,2 km/h · 1% lutning"),
            (1980, 2220, "work", "14,0 km/h · 1% lutning"),
            (2220, 2520, "cooldown", "9,2 km/h · 1% lutning"),
            (2520, 2700, "cooldown", "5,8 km/h · 1% lutning"),
        ]

        for idx, (start, end, phase, speed) in enumerate(expected_ranges):
            seg = schedule.segments[idx]
            assert seg.index == idx
            assert seg.start_seconds == start
            assert seg.end_seconds == end
            assert seg.phase == phase
            assert isinstance(seg.target_speed, LocalizedText)
            assert seg.target_speed.sv == speed
            assert seg.target_speed.en


@pytest.mark.unit
class TestStaticExport:
    def test_exports_summaries_and_details_matching_api(self, tmp_path: Path) -> None:
        count = export_static_schedules(DEFAULT_SCHEDULES_DIR, tmp_path)
        assert count >= 6

        summaries = json.loads((tmp_path / "schedules.json").read_text(encoding="utf-8"))
        ids = {item["id"] for item in summaries}
        assert "almenas_intervals" in ids
        assert "fast_finish_ladder" in ids
        assert "rolling_hill_climbs" in ids
        assert "maf_aerobic_test" in ids
        assert "threshold_cruise_4x6" in ids
        assert "norwegian_4x4" in ids

        detail = json.loads(
            (tmp_path / "schedules" / "fast_finish_ladder.json").read_text(encoding="utf-8")
        )
        assert detail["id"] == "fast_finish_ladder"
        assert detail["total_duration_seconds"] == 2280
        assert detail["segments"][2]["start_seconds"] == 720
        assert detail["segments"][2]["end_seconds"] == 960


@pytest.mark.unit
class TestSeedHills:
    """Verify data/schedules/rolling_hill_climbs.json loads with expected segments."""

    def test_hills_loads_with_expected_segments_and_timestamps(self) -> None:
        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        schedule = repo.get_schedule("rolling_hill_climbs")

        assert schedule is not None
        assert schedule.id == "rolling_hill_climbs"
        assert schedule.segment_count == 13
        assert schedule.total_duration_seconds == 38 * 60  # 2280 seconds = 38:00

        expected_ranges = [
            (0, 240, "warmup", "6,0 km/h · 1% lutning"),
            (240, 720, "warmup", "10,4 km/h · 1% lutning"),
            (720, 870, "work", "11,8 km/h · 3% lutning"),
            (870, 960, "recovery", "6,0 eller 9,0 km/h · 1% lutning"),
            (960, 1080, "work", "11,5 km/h · 4,5% lutning"),
            (1080, 1170, "recovery", "6,0 eller 9,0 km/h · 1% lutning"),
            (1170, 1290, "work", "11,0 km/h · 6% lutning"),
            (1290, 1410, "recovery", "6,0 eller 9,0 km/h · 1% lutning"),
            (1410, 1500, "work", "10,5 km/h · 7% lutning"),
            (1500, 1620, "recovery", "6,0 eller 9,0 km/h · 1% lutning"),
            (1620, 1740, "work", "12,2 km/h · 3,5% lutning"),
            (1740, 2100, "cooldown", "9,8 km/h · 0,5% lutning"),
            (2100, 2280, "cooldown", "6,0 km/h · 0% lutning"),
        ]

        for idx, (start, end, phase, speed) in enumerate(expected_ranges):
            seg = schedule.segments[idx]
            assert seg.index == idx
            assert seg.start_seconds == start
            assert seg.end_seconds == end
            assert seg.phase == phase
            assert isinstance(seg.target_speed, LocalizedText)
            assert seg.target_speed.sv == speed
            assert seg.target_speed.en


@pytest.mark.unit
class TestSeedAlmenasIntervals:
    """Verify data/schedules/almenas_intervals.json loads with expected 35-min 10x1 structure."""

    def test_almenas_intervals_loads_with_expected_segments_and_timestamps(self) -> None:
        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        schedule = repo.get_schedule("almenas_intervals")

        assert schedule is not None
        assert schedule.id == "almenas_intervals"
        assert schedule.difficulty == 8
        assert schedule.segment_count == 24
        assert schedule.total_duration_seconds == 35 * 60  # 2100 seconds = 35:00

        work_segments = [s for s in schedule.segments if s.phase == "work"]
        recovery_segments = [s for s in schedule.segments if s.phase == "recovery"]
        assert len(work_segments) == 10
        assert len(recovery_segments) == 10
        assert all(s.duration_seconds == 60 for s in work_segments)
        assert all(s.duration_seconds == 60 for s in recovery_segments)


@pytest.mark.unit
class TestAllSeedDataIntegrity:
    """Validate every JSON file in data/schedules/ so broken data fails CI."""

    def test_all_schedule_files_in_data_dir_are_valid_and_unique(self) -> None:
        json_files = sorted(DEFAULT_SCHEDULES_DIR.glob("*.json"))
        assert len(json_files) >= 4

        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        summaries = repo.list_schedules()
        assert len(summaries) == len(json_files), (
            "Every *.json file in data/schedules/ must pass ScheduleFile validation"
        )

        seen_ids: set[str] = set()
        for summary in summaries:
            assert summary.id not in seen_ids, f"Duplicate schedule id: {summary.id}"
            seen_ids.add(summary.id)
            assert summary.difficulty is not None
            assert 1 <= summary.difficulty <= 10
            assert isinstance(summary.name, LocalizedText)
            assert isinstance(summary.description, OptionalLocalizedText)
            assert summary.description.en and summary.description.sv

            detail = repo.get_schedule(summary.id)
            assert detail is not None
            assert detail.difficulty == summary.difficulty
            assert detail.segment_count == summary.segment_count
            assert detail.total_duration_seconds == summary.total_duration_seconds
            assert sum(s.duration_seconds for s in summary.phase_slices) == summary.total_duration_seconds

            cursor = 0
            for idx, seg in enumerate(detail.segments):
                assert seg.index == idx
                assert seg.start_seconds == cursor
                assert seg.end_seconds == cursor + seg.duration_seconds
                assert seg.duration_seconds > 0
                assert isinstance(seg.name, LocalizedText)
                assert isinstance(seg.target_speed, LocalizedText)
                if seg.notes is not None:
                    assert isinstance(seg.notes, OptionalLocalizedText)
                    assert seg.notes.en and seg.notes.sv
                cursor = seg.end_seconds
            assert cursor == detail.total_duration_seconds


@pytest.mark.api
class TestStaticExportParityWithApi:
    def test_exported_static_json_matches_live_api_payloads(self, tmp_path: Path) -> None:
        export_static_schedules(DEFAULT_SCHEDULES_DIR, tmp_path)

        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        client = TestClient(create_app(repository=repo))

        api_summaries = client.get("/api/v1/schedules").json()
        static_summaries = json.loads((tmp_path / "schedules.json").read_text(encoding="utf-8"))
        assert static_summaries == api_summaries

        for summary in api_summaries:
            schedule_id = summary["id"]
            api_detail = client.get(f"/api/v1/schedules/{schedule_id}").json()
            static_detail = json.loads(
                (tmp_path / "schedules" / f"{schedule_id}.json").read_text(encoding="utf-8")
            )
            assert static_detail == api_detail

