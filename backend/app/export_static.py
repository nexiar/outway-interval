import argparse
from pathlib import Path

from app.config import DEFAULT_SCHEDULES_DIR
from app.repositories import JsonFileScheduleRepository


def export_static_schedules(schedules_dir: Path, output_dir: Path) -> int:
    """Export validated schedules into static JSON files for GitHub Pages hosting.

    Writes:
      - <output_dir>/schedules.json        (matches GET /api/v1/schedules)
      - <output_dir>/schedules/<id>.json   (matches GET /api/v1/schedules/{id})
    """
    repo = JsonFileScheduleRepository(schedules_dir)
    summaries = repo.list_schedules()

    output_dir.mkdir(parents=True, exist_ok=True)
    details_dir = output_dir / "schedules"
    details_dir.mkdir(parents=True, exist_ok=True)

    summaries_json = "[" + ",".join(s.model_dump_json() for s in summaries) + "]\n"
    (output_dir / "schedules.json").write_text(summaries_json, encoding="utf-8")

    exported = 0
    for summary in summaries:
        detail = repo.get_schedule(summary.id)
        if detail is not None:
            (details_dir / f"{summary.id}.json").write_text(
                detail.model_dump_json() + "\n",
                encoding="utf-8",
            )
            exported += 1

    return exported


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export workout schedules as static JSON files for static hosting."
    )
    parser.add_argument(
        "--schedules-dir",
        type=Path,
        default=DEFAULT_SCHEDULES_DIR,
        help="Directory containing source workout *.json files.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        required=True,
        help="Destination directory for exported static JSON files.",
    )
    args = parser.parse_args()
    count = export_static_schedules(args.schedules_dir, args.output)
    print(f"Exported {count} schedule(s) to {args.output}")


if __name__ == "__main__":
    main()
