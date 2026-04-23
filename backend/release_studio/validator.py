"""RS-PKG-7: Validation gate — blocking and warning checks before build."""
from dataclasses import dataclass, field
from typing import Literal

from .contracts import RunInfo

Level = Literal["pass", "warn", "error"]


@dataclass
class ValidationItem:
    level: Level
    title: str
    detail: str
    blocking: bool = False


@dataclass
class ValidationResult:
    status: Level
    items: list[ValidationItem] = field(default_factory=list)

    @property
    def errors(self) -> list[str]:
        return [i.detail for i in self.items if i.level == "error"]

    @property
    def warnings(self) -> list[str]:
        return [i.detail for i in self.items if i.level == "warn"]


def validate_release(
    selected_runs: list[RunInfo],
    selected_artifacts: dict[str, bool],
    variants_enabled: list[str],
    metadata: dict | None = None,
) -> ValidationResult:
    """
    Full pre-build validation.

    metadata (optional) can include:
      pkg_name: str
      splits: {train: int, val: int, test: int}
    """
    items: list[ValidationItem] = []
    meta = metadata or {}

    # ── ERRORS (blocking) ────────────────────────────────────────────────────

    if not selected_runs:
        items.append(ValidationItem(
            level="error",
            title="No runs selected",
            detail="Select at least one run before building.",
            blocking=True,
        ))
        return ValidationResult(status="error", items=items)

    total_images = sum(r.image_count for r in selected_runs)
    if total_images == 0:
        items.append(ValidationItem(
            level="error",
            title="No images in selected runs",
            detail="Selected runs contain zero images.",
            blocking=True,
        ))

    # Package name
    pkg_name = str(meta.get("pkg_name", "")).strip()
    if not pkg_name:
        items.append(ValidationItem(
            level="error",
            title="Package name is empty",
            detail="A package name is required for folder and ZIP naming.",
            blocking=True,
        ))
    elif any(c in pkg_name for c in r'\/:*?"<>|'):
        items.append(ValidationItem(
            level="error",
            title="Invalid characters in package name",
            detail=f"Package name '{pkg_name}' contains characters not allowed in file names.",
            blocking=True,
        ))

    # Exportable artifacts
    exportable = {
        k for k, v in selected_artifacts.items()
        if v and k in ("raw_images", "resized", "crops", "overlays",
                       "ann_sam", "ann_coco", "ann_yolo", "meta_only")
    }
    if not exportable:
        items.append(ValidationItem(
            level="error",
            title="No output artifact selected",
            detail="Enable at least one artifact (Raw images, Resized, Overlays, Annotations) before building.",
            blocking=True,
        ))

    if not variants_enabled:
        items.append(ValidationItem(
            level="error",
            title="No variants enabled",
            detail="Enable at least one variant before building.",
            blocking=True,
        ))

    # Split totals must equal 100
    splits = meta.get("splits", {})
    if splits:
        tr = splits.get("train", 0)
        va = splits.get("val", 0)
        te = splits.get("test", 0)
        total_pct = tr + va + te
        if total_pct != 100:
            items.append(ValidationItem(
                level="error",
                title=f"Split percentages do not sum to 100 (got {total_pct})",
                detail=f"train={tr}% + val={va}% + test={te}% = {total_pct}%. Adjust splits to total 100%.",
                blocking=True,
            ))

    # Early exit if any blocker found
    if any(i.blocking for i in items):
        return ValidationResult(status="error", items=items)

    # ── WARNINGS (non-blocking) ──────────────────────────────────────────────

    annotated_runs = [r for r in selected_runs if r.annotation_present]

    if not annotated_runs:
        items.append(ValidationItem(
            level="warn",
            title="No annotations available",
            detail="Overlay, SAM, and COCO exports are disabled for all runs.",
        ))
    elif len(annotated_runs) < len(selected_runs):
        pct = int(100 * len(annotated_runs) / len(selected_runs))
        items.append(ValidationItem(
            level="warn",
            title="Partial annotation coverage",
            detail=(
                f"Only {len(annotated_runs)} of {len(selected_runs)} runs "
                f"have annotations ({pct}%). Un-annotated runs will export images only."
            ),
        ))

    needs_derived = {"resized", "crops"} & exportable
    if needs_derived:
        items.append(ValidationItem(
            level="warn",
            title="Derived outputs computed at build time",
            detail=(
                f"{', '.join(sorted(needs_derived))} will be generated during build. "
                "This increases build time proportionally to image count."
            ),
        ))

    if selected_artifacts.get("ann_coco") and not annotated_runs:
        items.append(ValidationItem(
            level="warn",
            title="COCO JSON enabled but no annotations present",
            detail="instances_{split}.json files will be generated but contain zero annotations.",
        ))

    # ── PASS info ────────────────────────────────────────────────────────────
    if not any(i.level == "error" for i in items):
        items.append(ValidationItem(
            level="pass",
            title="Ready to build",
            detail=(
                f"{len(selected_runs)} run(s) · "
                f"{total_images} images · "
                f"{len(variants_enabled)} variant(s)"
            ),
        ))

    has_error = any(i.blocking for i in items)
    has_warn = any(i.level == "warn" for i in items)
    status: Level = "error" if has_error else ("warn" if has_warn else "pass")

    return ValidationResult(status=status, items=items)
