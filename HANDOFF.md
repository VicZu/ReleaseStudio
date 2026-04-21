# Release Studio — Handoff to Claude Code

This document is the full blueprint for a Claude Code agent to build out the **real** frontend + backend of the Dataset Release Builder, using the HTML prototype as the source of truth for UX, data shapes, and behavior.

---

## 1. Files to read (in this order)

All prototype files live at project root. Read them in this order — each builds on the last.

### Entry point
- **`Release Studio.html`** — app shell. Shows which scripts load in which order, plus the global Tailwind/theming setup (dark slate + cyan accent, monospace font).

### State & data model (CRITICAL — read first)
- **`src/state.jsx`** — the canonical data model. Contains:
  - `RUNS` — source capture-run records
  - `CLASSES` — label taxonomy
  - `DEFAULT_VARIANTS` — the "Kaggle-branches" concept: `original`, `resized100`, `cropped-roi`, `3-class-subset`, `meta-only`
  - `CHANGELOG` — opaque version aliases (**no timestamps — privacy constraint**)
  - `LICENSE_TIERS` — `open` / `research` / `commercial`, each with SPDX + `privacy_defaults`
  - `IMAGES` — mock image library with `light`, `pose`, `class_id`, `status`
  - `AppStateProvider` — every piece of UI state, derived `counts`, per-variant `sizeEst`, and `validation`
  - Every field name / enum here is the contract for backend JSON.

### UI layers (read after state)
- `src/atoms.jsx` — shared primitives: `Card`, `Chip`, `Dot`, `Thumb`, `Pill`, `Segmented`, `LabeledInput`, `TreeLine`
- `src/topbar.jsx` — run identity + top controls
- `src/sources.jsx` — left panel: run picker, filters (status / light / pose / class)
- `src/preview.jsx` — center workspace with tabs: **Preview · Data Card · Classes · Changelog · README · Tree · Manifest**
- `src/datacard.jsx` — `DataCardTab`, `ClassesTab`, `ChangelogTab` (Kaggle-style documentation views)
- `src/package.jsx` — right sidebar: **Release Identity · Variants · Outputs · Annotations · Metadata · Validation**
- `src/actions.jsx` — bottom action bar: Build / Dry-run / Cancel
- `src/tweaks.jsx` — runtime tweaks panel
- `src/app.jsx` — root layout wiring all three columns together

### Context
- `CLAUDE.md` — if present, project-wide conventions
- any screenshots in `research/` — original customer references

---

## 2. Architecture to build

### 2.1 Frontend (TypeScript + React)

**Port `src/*.jsx` → a real React + TypeScript app** (Vite or Next.js). Preserve:

| Concept | Prototype location | What to keep |
|---|---|---|
| Global state | `state.jsx` → `AppStateProvider` | Replace React Context with **Zustand** or **Redux Toolkit**; keep every field name identical. |
| Three-column layout | `app.jsx` | left sources · center workspace · right package sidebar. |
| Center tabs | `preview.jsx::WorkspaceTabs` | 7 tabs; URL-sync each (`?tab=datacard`). |
| Variants as Kaggle branches | `state.jsx::DEFAULT_VARIANTS` + `package.jsx::VariantsCard` | Each enabled variant = one subpackage under `variants/` in the output tree. |
| License-tier → privacy defaults | `state.jsx::LICENSE_TIERS` + `applyTierPrivacyDefaults` | Changing tier resets `anonymize` flags. |
| Validation | `state.jsx::validation` memo | Drives gating of the Build button (pass/warn/error). |
| Opaque version aliases | `state.jsx::CHANGELOG` | **Never render timestamps anywhere.** |

**Styling**: keep Tailwind + the exact slate/cyan/emerald/sky/amber palette. Copy the custom utilities from `Release Studio.html` `<style>` block (`stripes`, `dotgrid`, `checker`, `thumb`) into a global stylesheet.

**Data fetching**: React Query. One query per: `/runs`, `/classes`, `/images?filters`, `/releases/:id`, `/releases/:id/preview`.

### 2.2 Backend (Python)

Recommended stack: **FastAPI + SQLAlchemy + Celery + MinIO/S3**.

#### Core endpoints

```
GET    /runs                         → RUNS[]
GET    /runs/:run_id/images          → IMAGES[] filtered
GET    /classes                      → CLASSES[]

POST   /releases                     → create draft {pkgName, pkgVersion, licenseTier, ...}
GET    /releases/:id
PATCH  /releases/:id                 → partial update (variants, artifacts, anonymize, splits, tags, ...)
GET    /releases/:id/preview         → returns computed {counts, sizeEst, validation, treePreview, manifestPreview}
POST   /releases/:id/dry-run         → validate only, no writes
POST   /releases/:id/build           → enqueues Celery job; returns build_id
GET    /releases/:id/builds/:build_id → {state: 'idle|running|done|error', progress: 0-100, log: [...]}
GET    /releases/:id/download        → signed URL to final ZIP
```

#### Release build pipeline (Celery worker)

For each enabled variant (`state.jsx::activeVariants`):

1. **Select** images across selected runs, applying filters + `class_subset`.
2. **Transform** per `variant.transforms`:
   - `resize` (`{mode: 'square'|'longest', value}`) via Pillow
   - `crop` — use annotation ROI bounding box
   - `meta_only` — skip image copy; emit annotations only
3. **Split** using `splits.seed` + `splits.stratified` (scikit-learn `StratifiedShuffleSplit`).
4. **Anonymize** (`anonymize` dict):
   - `strip_exif` — `piexif.remove`
   - `strip_timestamps` — scrub ctime/mtime, set to epoch
   - `strip_rig_ids` — remove from sidecar JSON
   - `randomize_filenames` — UUID + `manifest.json` lookup
5. **Write** variant layout: `variants/<name>/{train,val,test}/images/`, `annotations/`, optional `overlays/`.
6. **Emit** per-variant `README.md`.

At the release level:
- Emit top-level `README.md`, `manifest.json`, `LICENSE` (per tier SPDX), `classes.txt`, `cover.jpg`.
- Optional `checksums.sha256` — compute for every file.
- Zip if `artifacts.zip` is true.
- Upload to S3, return signed URL.

#### `manifest.json` schema

Use the exact shape from `preview.jsx::ManifestTab`. That JSON IS the contract:
```json
{
  "package_name": "...",
  "version": "REL-gamma-iso",
  "license": {"tier": "commercial", "spdx": "...", "visibility": "..."},
  "privacy": {...},
  "splits": {...},
  "classes": [{"idx", "id", "label", "count"}],
  "variants": [{"id", "name", "transforms", "size_mb"}],
  "changelog": [...],
  "counts": {...},
  "outputs": {...}
}
```

#### DB schema (high-level)

- `runs(run_id, project, object_class, image_count, accepted, rejected, resolution)`
- `images(id, run_id, class_id, status, light, pose, path)`
- `classes(id, label, hue)`
- `annotations(image_id, format, payload_path)`
- `releases(id, pkg_name, pkg_version, license_tier, config_json)` ← whole state blob
- `builds(id, release_id, state, progress, log, output_url)`
- `changelog_entries(release_id, version, title, items)`

### 2.3 Infra
- Object storage: MinIO in dev, S3 in prod.
- Worker: Celery + Redis broker.
- Auth: if `licenseTier === 'commercial'`, downloads must be gated behind per-customer tokens.

---

## 3. What's stubbed in the prototype (build these for real)

| Prototype fakes | What Claude Code should implement |
|---|---|
| `IMAGES` array (79 items) | Query from DB; paginate; lazy-load thumbnails. |
| `Thumb` colored gradient | Real JPEG thumbnails served at `/images/:id/thumb.jpg`. |
| `variantSize(v)` heuristic | Actual file-size estimator based on transform pipeline. |
| `buildState` / `buildProgress` | Wire to `/builds/:build_id` polling (or SSE). |
| `+ New entry` in Changelog | Modal form → `POST /releases/:id/changelog`. |
| `+ Add custom variant` | Modal with transform builder → append to `variants`. |
| Tag editor, cover picker | Already interactive; wire to `PATCH /releases/:id`. |
| "Copy" button in Manifest | `navigator.clipboard.writeText`. |

---

## 4. Checklist for Claude Code

1. [ ] Scaffold Vite + React + TS + Tailwind; copy palette & custom utilities.
2. [ ] Set up Zustand store mirroring `AppStateProvider` exactly.
3. [ ] Port `atoms.jsx` → `components/primitives/`.
4. [ ] Port three columns; URL-sync active tab.
5. [ ] Scaffold FastAPI + SQLAlchemy + Alembic; seed from `RUNS`/`CLASSES`/`IMAGES`.
6. [ ] Implement `/releases` CRUD, `/preview` derivations, `/dry-run` validator.
7. [ ] Implement Celery build pipeline (transforms → splits → anonymize → manifest → zip).
8. [ ] Wire frontend Build button → job polling → download link.
9. [ ] Gate commercial downloads behind per-customer tokens.
10. [ ] E2E test: produce a `REL-delta` release with 3 variants and verify manifest + tree against prototype output.

---

**Rule of thumb**: the prototype is pixel- and field-accurate. If a field name, enum, or computation exists in `src/state.jsx` or `src/preview.jsx::ManifestTab`, preserve it verbatim in the real system.
