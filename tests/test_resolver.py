"""RS-1: Run Resolver tests against real C:\dev\GLMCV\runs data."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

from release_studio.resolver import resolve_runs, RUNS_ROOT


def test_resolve_runs_returns_results():
    valid, skipped = resolve_runs()
    print(f"\nValid runs:   {len(valid)}")
    print(f"Skipped runs: {len(skipped)}")
    assert len(valid) > 0, "Expected at least one valid run"


def test_valid_runs_have_required_fields():
    valid, _ = resolve_runs()
    for run in valid:
        assert run.run_id, f"Missing run_id: {run}"
        assert run.display_name, f"Missing display_name: {run}"
        assert run.image_count > 0, f"image_count must be > 0: {run}"
        assert run.frame_index_path, f"Missing frame_index_path: {run}"


def test_no_setup_runs_in_valid():
    valid, skipped = resolve_runs()
    valid_ids = {r.run_id for r in valid}
    # Setup runs have no images — they must appear in skipped, not valid
    for s in skipped:
        assert s.run_id not in valid_ids


def test_annotation_flag():
    valid, _ = resolve_runs()
    annotated = [r for r in valid if r.annotation_present]
    not_annotated = [r for r in valid if not r.annotation_present]
    print(f"\nAnnotated: {len(annotated)}, Unannotated: {len(not_annotated)}")
    # Both are valid — unannotated runs are not blocked
    assert len(not_annotated) > 0, "Expected some unannotated runs"


def test_skipped_runs_have_reasons():
    _, skipped = resolve_runs()
    for s in skipped:
        assert s.reason, f"Skipped run {s.run_id} has no reason"


if __name__ == "__main__":
    import logging
    logging.basicConfig(level=logging.WARNING)

    valid, skipped = resolve_runs()

    print(f"\n{'='*60}")
    print(f"RS-1 RESOLVER SMOKE TEST")
    print(f"{'='*60}")
    print(f"Runs root:    {RUNS_ROOT}")
    print(f"Valid runs:   {len(valid)}")
    print(f"Skipped runs: {len(skipped)}")

    print(f"\n--- VALID (first 10) ---")
    for r in valid[:10]:
        ann = "annotations" if r.annotation_present else "images only"
        session = "session.json" if r.has_session_json else "no session"
        print(f"  {r.run_id}  [{r.image_count} imgs]  {ann}  {session}")
        print(f"    name: {r.display_name}")
        print(f"    index: {r.frame_index_path}")

    print(f"\n--- SKIPPED (first 10) ---")
    for s in skipped[:10]:
        print(f"  {s.run_id}  -> {s.reason}")

    print(f"\n{'='*60}")
    print("PASS" if valid else "FAIL — no valid runs found")
