import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import DEFAULT_SCHEDULES_DIR
from app.export_static import export_static_schedules
from app.main import create_app
from app.repositories import JsonFileScheduleRepository


def _write_json(path: Path, payload: object) -> None:
    path.write_text(json.dumps(payload), encoding="utf-8")


@pytest.mark.unit
class TestSeedInterval1:
    """Verify the real data/schedules/interval1.json matches interval1.txt."""

    def test_interval1_loads_with_expected_segments_and_timestamps(self) -> None:
        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        schedule = repo.get_schedule("interval1")

        assert schedule is not None
        assert schedule.id == "interval1"
        assert schedule.segment_count == 11
        assert schedule.total_duration_seconds == 38 * 60  # 2280 seconds = 38:00

        # Verify cumulative timestamps match every row of interval1.txt
        expected_ranges = [
            (0, 240, "warmup", "6,0 km/h"),
            (240, 720, "warmup", "10,6 km/h"),
            (720, 960, "work", "12,5 km/h"),
            (960, 1050, "recovery", "6,0 eller 9,5 km/h"),
            (1050, 1230, "work", "13,2 km/h"),
            (1230, 1320, "recovery", "6,0 eller 9,5 km/h"),
            (1320, 1440, "work", "14,0 km/h"),
            (1440, 1560, "recovery", "6,0 eller 9,5 km/h"),
            (1560, 1680, "work", "14,2 km/h"),
            (1680, 2100, "cooldown", "10,0 km/h"),
            (2100, 2280, "cooldown", "6,0 km/h"),
        ]

        for idx, (start, end, phase, speed) in enumerate(expected_ranges):
            seg = schedule.segments[idx]
            assert seg.index == idx
            assert seg.start_seconds == start
            assert seg.end_seconds == end
            assert seg.phase == phase
            assert seg.target_speed == speed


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
        interval1 = next(item for item in data if item["id"] == "interval1")
        assert interval1["total_duration_seconds"] == 2280
        assert interval1["segment_count"] == 11
        assert len(interval1["phase_slices"]) == 11
        assert interval1["phase_slices"][0] == {"phase": "warmup", "duration_seconds": 240}

    def test_get_schedule_detail(self) -> None:
        client = self._make_client()
        response = client.get("/api/v1/schedules/interval1")
        assert response.status_code == 200

        data = response.json()
        assert data["id"] == "interval1"
        assert data["total_duration_seconds"] == 2280
        assert data["segments"][2]["name"] == "Fartblock 1"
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
    """Verify data/schedules/interval3_maf_test.json loads with expected segments."""

    def test_maf_test_loads_with_expected_segments_and_timestamps(self) -> None:
        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        schedule = repo.get_schedule("interval3_maf_test")

        assert schedule is not None
        assert schedule.id == "interval3_maf_test"
        assert schedule.segment_count == 8
        assert schedule.total_duration_seconds == 50 * 60  # 3000 seconds = 50:00

        expected_ranges = [
            (0, 240, "warmup", "6,0 km/h · 1% lutning"),
            (240, 480, "warmup", "8,5 km/h · 1% lutning"),
            (480, 720, "warmup", "9,5 km/h · 1% lutning"),
            (720, 1320, "work", "10,2 km/h · 1% lutning"),
            (1320, 1920, "work", "10,7 km/h · 1% lutning"),
            (1920, 2520, "work", "11,2 km/h · 1% lutning"),
            (2520, 2820, "cooldown", "9,0 km/h · 0,5% lutning"),
            (2820, 3000, "cooldown", "5,5 km/h · 0% lutning"),
        ]

        for idx, (start, end, phase, speed) in enumerate(expected_ranges):
            seg = schedule.segments[idx]
            assert seg.index == idx
            assert seg.start_seconds == start
            assert seg.end_seconds == end
            assert seg.phase == phase
            assert seg.target_speed == speed


@pytest.mark.unit
class TestSeedCruiseTempo:
    """Verify data/schedules/interval4_cruise_tempo.json loads with expected 50-min structure."""

    def test_cruise_tempo_loads_with_expected_segments_and_timestamps(self) -> None:
        repo = JsonFileScheduleRepository(DEFAULT_SCHEDULES_DIR)
        schedule = repo.get_schedule("interval4_cruise_tempo")

        assert schedule is not None
        assert schedule.id == "interval4_cruise_tempo"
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
            assert seg.target_speed == speed


@pytest.mark.unit
class TestStaticExport:
    def test_exports_summaries_and_details_matching_api(self, tmp_path: Path) -> None:
        count = export_static_schedules(DEFAULT_SCHEDULES_DIR, tmp_path)
        assert count >= 4

        summaries = json.loads((tmp_path / "schedules.json").read_text(encoding="utf-8"))
        ids = {item["id"] for item in summaries}
        assert "interval1" in ids
        assert "interval2_hills" in ids
        assert "interval3_maf_test" in ids
        assert "interval4_cruise_tempo" in ids

        detail = json.loads(
            (tmp_path / "schedules" / "interval1.json").read_text(encoding="utf-8")
        )
        assert detail["id"] == "interval1"
        assert detail["total_duration_seconds"] == 2280
        assert detail["segments"][2]["start_seconds"] == 720
        assert detail["segments"][2]["end_seconds"] == 960

