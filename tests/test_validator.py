import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

from release_studio.contracts import RunInfo
from release_studio.validator import validate_release


def _run(annotated=True, images=10):
    return RunInfo(
        run_id="test_run",
        display_name="Test Object",
        image_count=images,
        annotation_present=annotated,
        has_session_json=True,
        frame_index_path="customer/frames.jsonl",
    )


ARTIFACTS = {"raw_images": True, "resized": False, "overlays": False, "ann_sam": False, "ann_coco": False, "ann_yolo": False, "crops": False, "meta_only": False}
VARIANTS = ["original"]


def test_no_runs_is_error():
    r = validate_release([], ARTIFACTS, VARIANTS)
    assert r.status == "error"
    assert any("No runs" in i.title for i in r.items)


def test_no_artifacts_is_error():
    r = validate_release([_run()], {k: False for k in ARTIFACTS}, VARIANTS)
    assert r.status == "error"


def test_no_variants_is_error():
    r = validate_release([_run()], ARTIFACTS, [])
    assert r.status == "error"


def test_no_annotations_is_warn_not_error():
    r = validate_release([_run(annotated=False)], ARTIFACTS, VARIANTS)
    assert r.status == "warn"
    assert any("annotation" in i.title.lower() for i in r.items)


def test_zero_images_is_error():
    r = validate_release([_run(images=0)], ARTIFACTS, VARIANTS)
    assert r.status == "error"


def test_clean_run_is_pass():
    r = validate_release([_run()], ARTIFACTS, VARIANTS)
    assert r.status == "pass"


def test_partial_annotation_coverage_warns():
    runs = [_run(annotated=True), _run(annotated=False)]
    r = validate_release(runs, ARTIFACTS, VARIANTS)
    assert any("Partial" in i.title for i in r.items)


if __name__ == "__main__":
    tests = [
        test_no_runs_is_error, test_no_artifacts_is_error, test_no_variants_is_error,
        test_no_annotations_is_warn_not_error, test_zero_images_is_error,
        test_clean_run_is_pass, test_partial_annotation_coverage_warns,
    ]
    passed = 0
    for t in tests:
        try:
            t()
            print(f"  PASS  {t.__name__}")
            passed += 1
        except AssertionError as e:
            print(f"  FAIL  {t.__name__}: {e}")
    print(f"\n{passed}/{len(tests)} passed")
