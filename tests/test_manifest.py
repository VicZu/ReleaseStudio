import json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

from release_studio.contracts import RunInfo
from release_studio.manifest_builder import build_manifest, manifest_to_json, ReleaseConfig, VariantConfig

RUNS = [
    RunInfo("run-a", "Test Object A", 50, True, True, "customer/frames.jsonl"),
    RunInfo("run-b", "Test Object B", 30, False, True, "raw/frames_raw.jsonl"),
]

VARIANTS = [
    VariantConfig("original", "original-size", True, {"resize": None, "crop": False}, "Full resolution", "orig"),
    VariantConfig("resized100", "100x100", True, {"resize": {"mode": "square", "value": 100}, "crop": False}, "Small", "100"),
    VariantConfig("crops", "cropped-roi", False, {"resize": None, "crop": True}, "ROI crops", "crop"),
]

CFG = ReleaseConfig(
    pkg_name="test-dataset",
    pkg_version="REL-alpha-iso",
    pkg_distributor="QBOT Technologies",
    pkg_description="A test dataset.",
    citation="QBOT, 2026",
    intended_use="Testing",
    out_of_scope="Production",
    provenance="Turntable rig",
    task_types=["classification", "segmentation"],
    tags=["Image", "Industrial"],
    license_tier="commercial",
    license_spdx="QBOT-Commercial-1.0",
    anonymize={"strip_timestamps": True, "strip_exif": True, "strip_capture_duration": True, "strip_rig_ids": True, "randomize_filenames": True},
    splits={"train": 70, "val": 15, "test": 15, "seed": 42, "stratified": True},
    selected_runs=RUNS,
    classes=[{"id": "test_obj_a", "label": "Test Object A", "count": 50}],
    variants=VARIANTS,
    artifacts={"raw_images": True, "resized": True, "overlays": False, "ann_sam": True},
)


def test_required_fields_present():
    m = build_manifest(CFG)
    required = ["package_name", "version", "distributor", "license", "task_types",
                "tags", "source_runs", "privacy", "splits", "classes",
                "variants", "counts", "outputs"]
    for f in required:
        assert f in m, f"Missing field: {f}"


def test_only_enabled_variants_included():
    m = build_manifest(CFG)
    ids = [v["id"] for v in m["variants"]]
    assert "original" in ids
    assert "resized100" in ids
    assert "crops" not in ids


def test_counts_match():
    m = build_manifest(CFG)
    assert m["counts"]["total_images"] == 80
    assert m["counts"]["accepted"] == 50  # only annotated run
    assert m["counts"]["rejected"] == "N/A"


def test_license_block():
    m = build_manifest(CFG)
    assert m["license"]["tier"] == "commercial"
    assert m["license"]["spdx"] == "QBOT-Commercial-1.0"


def test_privacy_block():
    m = build_manifest(CFG)
    assert m["privacy"]["strip_timestamps"] is True


def test_valid_json():
    m = build_manifest(CFG)
    raw = manifest_to_json(m)
    parsed = json.loads(raw)
    assert parsed["package_name"] == "test-dataset"


def test_kaggle_metadata_only_when_enabled():
    m = build_manifest(CFG)
    assert "kaggle" not in m

    cfg2 = ReleaseConfig(**{**CFG.__dict__, "kaggle": True})
    m2 = build_manifest(cfg2)
    assert "kaggle" in m2
    assert "id" in m2["kaggle"]


if __name__ == "__main__":
    tests = [test_required_fields_present, test_only_enabled_variants_included,
             test_counts_match, test_license_block, test_privacy_block,
             test_valid_json, test_kaggle_metadata_only_when_enabled]
    passed = 0
    for t in tests:
        try:
            t()
            print(f"  PASS  {t.__name__}")
            passed += 1
        except AssertionError as e:
            print(f"  FAIL  {t.__name__}: {e}")
    print(f"\n{passed}/{len(tests)} passed")
