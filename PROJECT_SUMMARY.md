# Release Studio — Project Summary

**Purpose of this document:** a single seed file that captures the full intent, scope, and implemented functionality of the *DataSet Release Builder* (internal name: **Release Studio**) UI design project. It is intended to be handed to a development team (or Claude Code) alongside `HANDOFF.md` as the starting point for a real full-stack implementation.

---

## 1. Context & Problem Statement

**Company context:** QBOT Technologies runs a "Dataset Factory" — a turntable-based capture rig that produces industrial object datasets (e.g., Raspberry Pi components) under controlled lighting for training computer-vision models.

**Problem:** Captured runs need to be packaged into customer-facing *releases*. Today this is ad-hoc — someone manually picks images, applies transforms, writes README/manifest files, anonymizes fields, and zips everything. There is no single UI that:

- merges multiple capture runs into one logical release,
- produces multiple "flavors" of the same release (full-size / resized / subset / meta-only) in one build,
- generates Kaggle-quality public-facing documentation (data card, class list, changelog, license),
- enforces privacy rules per license tier (open / research / commercial),
- and gives the operator a clear preview + validation before hitting *Build*.

**Goal of this project:** design the UI for that tool at high fidelity, with enough structural rigor that it can be directly translated into a working product.

---

## 2. What the User Requested

Chronological summary of the asks across the session:

1. **Initial brief** — build a high-fidelity UI for a "Release Builder" inside the Dataset Factory. The UI should feel like a professional ML/data tool (terminal-adjacent, dense, precise), not a consumer app.
2. **Merge multiple capture runs** into one release identity, with aliases instead of timestamps (privacy: no dates visible anywhere in the product).
3. **Kaggle-style release** — treat the output as a *published dataset*: cover image, data card, license, citation, tags, task types, usability score, changelog.
4. **Variants as branches** — one release should produce several sibling packages (like Kaggle's branches): full-size, 100×100 baseline, ROI crops, N-class subset, metadata-only. Each variant has its own transforms and size estimate.
5. **Classes view** — per-class sample grid (≈9 images/class) and a `classes.txt` manifest preview. Needs train/val/test split controls with a seed and stratification toggle.
6. **Changelog** — opaque version aliases (e.g. `REL-alpha-iso`, `REL-gamma-iso`) with entries listing what changed. **No timestamps.**
7. **License tiers** — Open / Research / Commercial. Each tier has its own SPDX identifier, visibility, and *privacy defaults* (EXIF stripping, timestamp scrubbing, filename randomization, rig ID scrubbing). Switching tier should reset those defaults and warn the operator.
8. **Package sidebar** — a dense control panel covering release identity, variant toggles, output shape (folder/ZIP/checksums), annotation formats (SAM/COCO/YOLO), metadata toggles, and a live validation list.
9. **Workspace tabs** — Preview · Data Card · Classes · Changelog · README · Package Tree · Manifest. Each tab is a full view on the same underlying state.
10. **Finish open tasks** and produce a handoff document so a developer (or Claude Code) can build the real product.
11. **Fix visual regression** — workspace tabs were overflowing into the sidebar; make them horizontally scrollable and shrink-safe.
12. **Deliver as a zip / share with Claude Code** — package the project for external development.

---

## 3. Design Principles Adopted

These were either explicitly requested or adopted based on the problem constraints:

- **Dense, information-rich, monospace-forward** — feels like a serious engineering tool.
- **Dark slate base + cyan primary accent**, with semantic colors (emerald = train/accepted, sky = val, amber = test/warnings, rose = errors).
- **No timestamps anywhere in the product surface.** Version aliases only. Privacy-first.
- **Every visible field is the contract.** Field names, enums, and JSON shapes in the prototype are intended to be preserved verbatim in the backend.
- **Validation is pervasive** — the Build button is gated by a live `pass/warn/error` list derived from state, not from manual checks.
- **Placeholders over fake imagery.** Class thumbnails are deterministic HSL gradients, not fake AI-generated product shots.

---

## 4. Implemented Functionality (what exists in the prototype)

### 4.1 Shell & layout (`Release Studio.html`, `src/app.jsx`)
- Three-column layout: **sources (left) · workspace (center) · release/package (right)**, with a top bar and a bottom action bar.
- Dark theme, custom scrollbars, halftone/dotgrid/checker utility backgrounds for placeholder regions.
- Script load order: `state → atoms → topbar → sources → preview → package → datacard → actions → tweaks → app`.

### 4.2 Global state (`src/state.jsx`)
Canonical data model. Every field here is a contract for the backend.

- **`RUNS`** — 4 mock capture runs (Raspberry Pi A/B/C, D-Link router) with image counts, accepted/rejected totals, resolution, calibration file counts, and a `selected` flag.
- **`CLASSES`** — 12-class taxonomy seeded with hues for deterministic thumbnails (raspberry_pi_mini_pc, heatsink_aluminum, microSD, USB-C adapter, CSI/DSI ribbon cables, camera modules, etc.).
- **`DEFAULT_VARIANTS`** — the 5 "Kaggle-branches":
  - `original` — full-resolution training set (enabled by default)
  - `resized100` — 100×100 square (enabled by default)
  - `crops` — ROI crops resized to 512px longest edge
  - `subset3` — 3 highest-sample classes only
  - `meta` — annotations + manifest, no images
- **`CHANGELOG`** — three opaque aliased versions (`REL-alpha-iso`, `REL-beta-iso`, `REL-gamma-iso`) with bullet-list changes.
- **`LICENSE_TIERS`** — Open (`CC-BY-SA-4.0`), Research (`QBOT-Research-1.0`), Commercial (`QBOT-Commercial-1.0`); each carries visibility and a `privacy_defaults` block.
- **`IMAGES`** — 79 mock images with `id`, `light`, `pose`, `class_id`, `status`, `dim`, `export_name`.
- **`LIGHTS`** (8 profiles) and **`POSES`** (5) for the filter panel.
- **`AppStateProvider`** exposes:
  - `artifacts` toggles: raw_images, resized, crops, overlays, ann_sam/coco/yolo, calibration, session_meta, internal_telemetry, readme, manifest, checksums, zip, folder, classes_file, cover_image, papers
  - filters: `statusFilter`, `lightFilter`, `poseFilter`, `classFilter`
  - release identity: `pkgName`, `pkgSubtitle`, `pkgVersion`, `pkgLabel`, `pkgDescription`, `citation`, `taskTypes`, `tags`, `intendedUse`, `outOfScope`, `provenance`, `coverImageId`, `updateCadence`
  - variants + `toggleVariant` + `activeVariants` + `variantSize(v)` heuristic
  - `splits` (train/val/test %, seed, stratified)
  - license: `licenseTier`, `currentTier`, `applyTierPrivacyDefaults`
  - anonymize flags (derived from tier defaults, user-overridable)
  - resize/annotation/overlay style options
  - output path, sample size
  - view state: `viewMode`, `tab`, `gridOrDetail`, `selectedImg`, `compareMode`
  - README section toggles
  - build state + progress
  - derived: `images` (filtered), `counts`, `sizeEst` (per-variant and total), `validation` list, `hasErrors`, `hasWarnings`.

### 4.3 Shared primitives (`src/atoms.jsx`)
`Card`, `Chip`, `Dot`, `Thumb`, `Pill`, `Segmented`, `LabeledInput`, `TreeLine`. These back every surface and keep styling consistent.

### 4.4 Top bar (`src/topbar.jsx`)
Run identity, project name, object class, resolution, calibration indicator, quick top-level controls.

### 4.5 Sources panel (`src/sources.jsx`)
- **Multi-run picker** — check/uncheck capture runs to merge.
- **Filters** — status (accepted / rejected / all), lighting chips (8 profiles), pose chips (5), class filter.
- **Live image grid / detail view**, with a Sample-size slider for preview density.

### 4.6 Center workspace (`src/preview.jsx`, `src/datacard.jsx`)
Seven tabs, horizontally scrollable, URL-addressable conceptually:

1. **Preview** — grid/detail of selected images with overlay-on-image compositing, status strip, and view-mode toggles (raw / raw+overlay / overlay only / cropped).
2. **Data Card** — Kaggle-style page:
   - Cover image + picker (24 candidates)
   - Editable title, subtitle, distributor, version alias
   - 6 stat tiles: Images · Classes · Variants · Runs merged · Est. size · License SPDX
   - About, Provenance & Capture, Intended Use, Out of Scope textareas
   - Citation field + live BibTeX preview
   - License tier picker (3 cards) with SPDX + visibility
   - Task types (6 options)
   - Tag editor with inline add/remove
   - Update cadence segmented control
   - Usability score card with live checklist (cover / README / citation / license / class manifest / checksums)
3. **Classes** — grid or table toggle; per-class card showing 9 sample thumbnails, class hue dot, ID, label, total count, and per-class train/val/test counts. Includes a Train/Val/Test split control row (sliders with sum validation + seed + stratified toggle) and a `classes.txt` preview pane.
4. **Changelog** — vertical timeline (newest first) of opaque version aliases; current version highlighted in cyan; entries list bullet-point changes with an explicit "alias · no date" chip.
5. **README** — auto-generated markdown preview with per-section toggles (overview / structure / image_format / annotation_format / calibration / usage / notes / license / checksums / contact).
6. **Package Tree** — live preview of the on-disk layout including:
   - Top-level: README, manifest, LICENSE, classes.txt, cover.jpg, checksums, optional `_internal/`
   - `variants/<name>/` per enabled variant with expandable children (`train/`, `val/`, `test/`, `annotations/`, `overlays/`, per-variant README)
   - Per-variant size estimate in the node header
7. **Manifest** — syntax-highlighted `manifest.json` reflecting the entire release: package identity, license block, privacy flags, splits, classes array, variants array (with transforms + size_mb), changelog, counts, outputs.

### 4.7 Release / package sidebar (`src/package.jsx`)
Dense control panel, top to bottom:

- **Release Identity** — name, version alias, distributor, license tier buttons (with description), task types pills, tag preview.
- **Variants** — checkbox + expandable row per variant, showing transforms (resize / crop / subset / meta-only) and estimated size. Includes "+ Add custom variant" stub.
- **Output Type** — folder / ZIP / checksums.
- **Image Outputs** — raw, resized, crops, overlays.
- **Annotations** — SAM / COCO / YOLO + overlay styling (thickness, opacity, labels, color mode).
- **Metadata** — calibration, session_meta, internal_telemetry (guarded), classes_file, cover_image, papers.
- **Selected Content Summary** — live counts of images, annotations, calibration files.
- **Validation** — scrolling list of pass/warn/error checks with human-readable titles and details; drives the Build gate.

### 4.8 Actions (`src/actions.jsx`)
Bottom bar with Dry-run / Build / Cancel. Build is disabled when `hasErrors`. Progress bar + build state visual.

### 4.9 Tweaks panel (`src/tweaks.jsx`)
Runtime knobs toggle for iterating on defaults without code edits.

---

## 5. Privacy / Compliance Rules Encoded

- **No timestamps anywhere** — build times, capture times, `ctime`/`mtime` all stripped in backend plan; UI never displays dates.
- **License tier controls privacy defaults**:
  - Open — nothing stripped (public redistribution).
  - Research — strip timestamps, EXIF, capture duration, rig IDs.
  - Commercial — all research strips + randomize filenames.
- **Commercial tier** triggers a validation warning if timestamp stripping is manually turned off.
- **`_internal/` telemetry** is off by default; if enabled, validator flags it explicitly.
- Version aliases are opaque (`REL-alpha-iso`, `REL-beta-iso`, `REL-gamma-iso`) — no semver leak of time/ordering beyond the user's own conventions.

---

## 6. Deliverables Produced

| File | Purpose |
|---|---|
| `Release Studio.html` | App shell + Tailwind CDN + script load order + custom CSS utilities |
| `src/state.jsx` | Full data model, enums, derived selectors, validation — **backend contract source** |
| `src/atoms.jsx` | Shared UI primitives |
| `src/topbar.jsx` | Top identity bar |
| `src/sources.jsx` | Left sources + filters panel |
| `src/preview.jsx` | Workspace shell + Preview / README / Tree / Manifest tabs |
| `src/datacard.jsx` | Data Card / Classes / Changelog tabs |
| `src/package.jsx` | Right package sidebar (identity, variants, outputs, metadata, validation) |
| `src/actions.jsx` | Bottom action bar |
| `src/tweaks.jsx` | Runtime tweaks panel |
| `src/app.jsx` | Root composition |
| `HANDOFF.md` | Dev-facing build plan: FE port, BE endpoints, Celery pipeline, DB schema, checklist |
| `PROJECT_SUMMARY.md` | **This document** — intent + functional summary for seeding the real project |

---

## 7. Out of Scope for the Prototype (intentional gaps)

These are stubbed visually but left for the development phase (fully specified in `HANDOFF.md`):

- Real image data / thumbnails (currently deterministic HSL gradients)
- Auth and per-customer download gating for commercial releases
- The actual build worker (transform → split → anonymize → manifest → zip)
- Persistence layer (DB schema outlined, not wired)
- Upload to S3/MinIO and signed-URL delivery
- "+ Add custom variant" and "+ New changelog entry" modals (buttons exist, handlers stubbed)
- Copy-to-clipboard on manifest (button present)
- Build progress as real SSE/polling (local state only in prototype)

---

## 8. Translation Guide for Developers

1. **Start with `src/state.jsx`.** Every field name, enum value, and computed shape (especially `sizeEst`, `validation`, `variantSize`) is the intended backend API. Preserve them.
2. **Manifest is the source-of-truth JSON** — see `preview.jsx::ManifestTab`. The backend's `manifest.json` should be byte-for-byte compatible with what the prototype renders.
3. **Frontend port** — Vite + React + TypeScript + Zustand (one store that mirrors `AppStateProvider`). Keep Tailwind + the exact palette.
4. **Backend** — FastAPI + SQLAlchemy + Celery + Redis + MinIO/S3. See `HANDOFF.md` §2.2 for endpoints and pipeline.
5. **DB schema** — runs, images, classes, annotations, releases (with `config_json` blob), builds, changelog_entries.
6. **Commercial-tier downloads** must go through per-customer tokens.
7. **E2E milestone** — produce a `REL-delta` release with 3 variants, verify generated manifest + tree match the prototype's live previews.

---

## 9. Status at Handoff

- ✅ All 7 workspace tabs implemented and styled
- ✅ Variants system (toggle, preview, size estimate, tree integration, manifest integration)
- ✅ License tier system with privacy-default propagation
- ✅ Classes tab with per-class sample grid + split controls + `classes.txt` preview
- ✅ Changelog with opaque version aliases (no dates anywhere)
- ✅ Data Card with BibTeX + usability score + cover picker
- ✅ Package tree reflects multi-variant layout
- ✅ Manifest JSON indexes the full release state
- ✅ Release Identity + Variants cards in right sidebar
- ✅ Horizontal-scroll fix on workspace tabs
- ✅ `HANDOFF.md` build plan for Claude Code / dev team
- ✅ `PROJECT_SUMMARY.md` (this document)

The prototype is **feature-complete for design handoff**. Remaining work is implementation, not design.
