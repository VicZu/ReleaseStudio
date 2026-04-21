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
    items: list[ValidationItem] = []

    # --- ERRORS (blocking) ---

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
            title="No images",
            detail="Selected runs contain zero images.",
            blocking=True,
        ))

    exportable = {
        k for k, v in selected_artifacts.items()
        if v and k in ("raw_images", "resized", "crops", "overlays",
                       "ann_sam", "ann_coco", "ann_yolo", "meta_only")
    }
    if not exportable:
        items.append(ValidationItem(
            level="error",
            title="No output artifact selected",
            detail="Enable at least one artifact (Raw images, Resized, etc.) to build.",
            blocking=True,
        ))

    if not variants_enabled:
        items.append(ValidationItem(
            level="error",
            title="No variants enabled",
            detail="Enable at least one variant before building.",
            blocking=True,
        ))

    # --- WARNINGS (non-blocking) ---

    annotated_runs = [r for r in selected_runs if r.annotation_present]

    if not annotated_runs:
        items.append(ValidationItem(
            level="warn",
            title="No annotations available",
            detail="Overlay preview and annotation exports are disabled.",
        ))
    elif len(annotated_runs) < len(selected_runs):
        pct = int(100 * len(annotated_runs) / len(selected_runs))
        items.append(ValidationItem(
            level="warn",
            title="Partial annotation coverage",
            detail=f"Only {len(annotated_runs)} of {len(selected_runs)} runs have annotations ({pct}%).",
        ))

    needs_derived = {"resized", "crops"} & exportable
    if needs_derived:
        items.append(ValidationItem(
            level="warn",
            title="Derived outputs will be generated at build time",
            detail=f"{', '.join(sorted(needs_derived))} will be computed during build. This may take time.",
        ))

    # --- PASS info ---
    if not any(i.level == "error" for i in items):
        items.append(ValidationItem(
            level="pass",
            title="Ready to build",
            detail=f"{len(selected_runs)} run(s) · {total_images} images · {len(variants_enabled)} variant(s)",
        ))

    has_error = any(i.blocking for i in items)
    has_warn = any(i.level == "warn" for i in items)
    status: Level = "error" if has_error else ("warn" if has_warn else "pass")

    return ValidationResult(status=status, items=items)
