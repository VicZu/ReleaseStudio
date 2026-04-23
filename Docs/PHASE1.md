# PHASE 1 — RELEASE STUDIO
## Dev Implementation Plan

**Status:** Phase 1 Complete ✅  
**Root:** `C:\dev\ReleaseStudio\`  
**Data source:** `C:\dev\GLMCV\runs`  
**Design contract:** `C:\dev\ReleaseStudio\Docs\Phase0\src\state.jsx`

---

## Progress Tracker

| Ticket | Title | Status | Notes |
|--------|-------|--------|-------|
| RS-1 | Run Resolver | ✅ Done | `resolver.py` — 156 valid runs from GLMCV, `_load_frames`, frame index priority chain |
| RS-2 | Validation Engine | ✅ Done | `validator.py` fully implemented + `POST /validate` wired |
| RS-3 | Manifest Generator | ✅ Done | `manifest_builder.py` + consumed by builder at build time |
| RS-4 | README Generator | ✅ Done | `readme_builder.py` + consumed by builder at build time |
| RS-5 | Package Tree Generator | ✅ Done | `package_tree.py` + FE tree tab renders from state |
| RS-6 | ZIP + Folder Builder | ✅ Done | `builder.py` with progress_cb + background job system |
| RS-7 | Customer Preview | ✅ Done | See detail below |

### RS-1 — Run Resolver (✅ Done)
- `resolver.py`: `resolve_runs()`, `_load_frames()`, `_find_frame_index()`, `RunInfo`, `SkippedRun`
- `GET /api/release/runs` — returns 156 valid runs + skipped list
- `GET /api/release/runs/{run_id}/frames` — returns frame list from preferred JSONL
- `GET /api/release/runs/{run_id}/annotation_assets` — returns `{annotated, overlaid, cropped}` ID sets
- `GET /api/release/annotations/{run_id}/{image_id}` — returns `.sam3.json` payload
- `GET /api/release/images/{run_id}/{image_path:path}` — routes by prefix (overlays/, crops/, raw/)
- `POST /api/release/runs/{run_id}/open` — opens run folder in Explorer

### RS-7 — Customer Preview (✅ Done)
- Real images served from `raw/images/` for RAW mode
- OVERLAY mode: serves pre-rendered `.overlay.jpg` from `sam3/overlays/` — only for images that have one
- CROP mode: serves `sam3/cropped_images/` — only for images that have one (subset, e.g. 55 of 531)
- RAW+OVERLAY mode: live SVG polygon render from `.sam3.json` (polygon, bbox, crop_roi, class label)
- **Mode-aware filtering** (key fix): OVERLAY/CROP/RAW+OVERLAY modes only navigate images that actually have content for that mode — no raw substitution for missing assets
- `illumination_state_label` correctly read from `customer/frames.jsonl`
- Run Selector Drawer: full-width AnnApp-style table (RUN ID, IMAGES, ANNOTATED, ACCEPTED, REJECTED, CAPTURE NAME) with hover thumbnail preview, search, Apply/Cancel
- Race condition fixed: stale fetch results discarded via `cancelled` flag in useEffect cleanup

### Infrastructure (✅ Done)
- FastAPI backend on port 8002, Vite+React frontend on port 5175
- `backend.log` + `frontend.log` via `RotatingFileHandler` in `C:\dev\ReleaseStudio\logs\`
- `POST /api/release/felog` — browser log relay to `frontend.log`
- `start.bat` / `_start_be.bat` / `_start_fe.bat` — Windows batch startup

---

---

## Summary

Phase 1 implements a greenfield Python backend + Vite+React frontend that replaces the Phase 0 static prototype. The UI contract (field names, tabs, layout) is frozen — only the data layer changes from mock to real.

**Architecture:** Standalone. No VisionQC dependency. Local + file-based only. No DB, no cloud, no auth.

**Frontend:** Migrate Phase 0 static HTML → Vite + React. No redesign.

**Backend:** Python. FastAPI. REST endpoints. All file I/O against `C:\dev\GLMCV\runs`.

---

## Run Data Contract

Format B (standard) is the only supported format in Phase 1.

```
<run_id>/
  raw/
    session.json              optional — class_name, note, captures_ok
    frames_raw.jsonl          fallback frame index
    images/
      IMG000001.jpg
  customer/
    frames.jsonl              PREFERRED frame index (privacy-ready)
  internal/
    logs/
      session_internal.json   INTERNAL ONLY — strip from all release output
      telemetry.jsonl         INTERNAL ONLY — never include in release
    annotation/               optional — presence = annotation_present=true
```

**Healthy run definition:**
- `raw/images/` exists with ≥1 image
- Frame index exists (`customer/frames.jsonl` OR `raw/frames_raw.jsonl`)
- If `session.json` present: `captures_ok > 0`
- If `session.json` absent: skip `captures_ok` check — still valid if images present

**Class name resolution priority:**
1. `session.json → class_name` (new runs)
2. `session.json → note` (legacy fallback)
3. User input in UI (manual override — stored in release config only, never written back to run)

---

## Project Structure

```
C:\dev\ReleaseStudio\
  backend/
    release_studio/
      __init__.py
      resolver.py         RS-1
      validator.py        RS-2
      manifest_builder.py RS-3
      readme_builder.py   RS-4
      package_tree.py     RS-5
      builder.py          RS-6
      privacy.py          (shared by RS-3, RS-6)
      contracts.py        (shared dataclasses)
    api/
      main.py             FastAPI app
      routes/
        runs.py
        validate.py
        build.py
        preview.py
    __init__.py
  frontend/               Vite + React (Phase 0 migrated)
  scripts/
    build_release.py      CLI dry-run entrypoint
  tests/
    test_resolver.py
    test_validator.py
    test_manifest.py
    test_builder.py
  Docs/
    Phase0/               READ-ONLY design source
    PHASE1.md             this file
    FB_RUNS_DATA_RECON.md data recon findings
```

---

## Ticket List

### RS-1 — Run Resolver
**Goal:** Load valid runs from `C:\dev\GLMCV\runs`

**Behavior:**
- Scan all subfolders
- Apply healthy run filter
- Resolve class name per priority chain
- Return structured run list

**Healthy run rule:**
- `raw/images/` exists + ≥1 image
- Frame index exists (`customer/frames.jsonl` preferred, `raw/frames_raw.jsonl` fallback)
- `captures_ok > 0` if `session.json` present; skip check if absent

**Class name resolution:** `class_name` → `note` → empty string (UI fills)

**Exclusions (log + skip):**
- Setup runs (no images)
- Old format runs (no frame index)
- Failed runs (`captures_ok = 0`)

**Output per run:**
```python
RunInfo:
  run_id: str
  display_name: str          # resolved class name or run_id fallback
  image_count: int
  annotation_present: bool
  has_session_json: bool
```

**Pass criteria:** valid runs appear in UI, invalid runs skipped, no crashes on missing files

---

### RS-2 — Validation Engine
**Goal:** Gate build actions based on selected config

**Inputs:** selected runs, selected artifacts, variants, metadata settings

**Rules:**

| Level | Condition |
|---|---|
| ERROR | No runs selected |
| ERROR | No images in selected runs |
| ERROR | No output artifact selected |
| WARN | No annotations (overlay disabled automatically) |
| WARN | Partial annotation coverage across selected runs |
| WARN | Derived outputs (resize/crop) not precomputed |
| PASS | All required fields present |

**Output:**
```python
ValidationResult:
  status: "pass" | "warn" | "error"
  warnings: list[str]
  errors: list[str]
```

**Behavior:** ERROR → disable build. WARN → allow build with indicator. PASS → allow build.

**Pass criteria:** build button correctly enabled/disabled, warnings shown, errors block build

---

### RS-3 — Manifest Generator
**Goal:** Generate `manifest.json` matching Phase 0 schema exactly

**Required fields:**
```json
{
  "package_name": "",
  "version": "",
  "distributor": "",
  "license": "",
  "task_types": [],
  "tags": [],
  "source_runs": [],
  "privacy": {},
  "splits": {},
  "classes": [],
  "variants": [],
  "counts": { "accepted": 0, "rejected": "N/A" },
  "outputs": []
}
```

**Accepted count:** derived from annotation record count  
**Rejected:** always `"N/A"` in Phase 1

**Pass criteria:** manifest matches UI Manifest tab, valid JSON, all fields present

---

### RS-4 — README Generator
**Goal:** Generate `README.md` from selected sections

**Sections (match Phase 0 `readmeSections` toggles):**
- Overview
- Dataset structure
- Image formats
- Annotation formats (omit if no annotations)
- Calibration (omit if not selected)
- Usage instructions
- Notes
- License
- Checksums (omit if not selected)
- Contact

**Rules:** omit section if corresponding artifact/feature not selected or not available

**Pass criteria:** README reflects selection, readable, no irrelevant sections

---

### RS-5 — Package Tree Generator
**Goal:** Generate output structure preview before build

**Structure:**
```
<package_name>/
  README.md
  manifest.json
  classes.txt
  variants/
    original/
      train/ val/ test/
        images/
        annotations/  (if present)
        overlays/     (if enabled)
    resized100/
      ...
  cover.<ext>         (if cover selected)
  checksums.sha256    (if enabled)
```

**Behavior:** regenerates on any config change

**Pass criteria:** matches UI Package Tree tab, updates dynamically with toggle changes

---

### RS-6 — ZIP + Folder Builder
**Goal:** Build final release package to disk

**Pipeline:**
1. Resolve selected run assets
2. Run validation — abort if ERROR
3. Create staging folder
4. Copy images per variant
5. Generate derived outputs (resize/crop) if selected
6. Split into train/val/test
7. Write annotations (from annotation files if present)
8. Apply privacy rules:
   - Strip all timestamps
   - Exclude `session_internal.json`
   - Exclude `telemetry.jsonl`
9. Write `README.md`
10. Write `manifest.json`
11. Write `classes.txt`
12. Write `dataset-metadata.json` **only if Kaggle output selected**
13. Create ZIP if selected

**Frame source:** use `customer/frames.jsonl` if present, fallback `raw/frames_raw.jsonl`

**Pass criteria:** folder created, ZIP created, contents match package tree preview, files open correctly

---

### RS-7 — Customer Preview (Real Data)
**Goal:** Replace mock thumbnails with real images from selected runs

**Modes:** RAW · RESIZED · CROP · OVERLAY · RAW+OVERLAY

**Rules:**
- Load images from `raw/images/` of selected runs
- Overlay mode disabled if `annotation_present = false`
- RESIZED/CROP modes generate on-the-fly thumbnails

**Pass criteria:** images load, modes switch correctly, preview matches build output

---

## Post-Delivery QA Fixes

Bugs identified and resolved after initial Phase 1 completion. All fixes are in the
frontend only — no backend changes required.

| ID | Title | Severity | Status | Files |
|----|-------|----------|--------|-------|
| QA-001 | Filmstrip bottom bar resizes / scrollbar visible on navigation | Medium | ✅ Fixed | `preview.jsx`, `index.css` |
| QA-002 | Grid → Detail cross-run image mismatch (wrong image opened) | High | ✅ Fixed | `preview.jsx`, `state.jsx` |
| QA-RS-DETAIL-003 | Detail view excessive letterbox shoulders / layout width | High | ✅ Fixed | `preview.jsx`, `package.jsx` |

### QA-001 — Filmstrip resize on navigation (✅ Fixed)
- **Root cause:** Variable slice count (12–19 thumbnails) caused `overflow-x: auto` to toggle → Windows scrollbar gutter reserved ~17 px → filmstrip row height jumped on every Nav
- **Fix:** Constant `FILM_WINDOW = 19` slice (slide window back at edges) + `overflow-hidden` instead of `overflow-x-auto` on filmstrip strip + `scrollbar-gutter: stable` in `.no-scrollbar` CSS
- **Report:** `Docs/QA/QA-001-filmstrip-scrollbar-resize.md`

### QA-002 — Grid → Detail cross-run image mismatch (✅ Fixed)
- **Root cause:** Two selected runs shared the same frame IDs (`000001`–`000111`). `findIndex(i => i.id === selectedImg.id)` always matched the first run's image, not the clicked run's image
- **Fix:** (1) Lifted `runFilter` state to app level (`state.jsx`) so DetailView uses the same run filter as GridView; (2) Changed frame identity matching to `(id, run_id)` pair — `findIndex(i => i.id === id && i.run_id === run_id)`

### QA-RS-DETAIL-003 — Detail view letterbox shoulders (✅ Fixed)
- **Root cause:** Image area was `flex-1` (all remaining width); `object-contain` centred the image inside the wide container, leaving dark dotgrid shoulders. PackageSidebar fixed at 480 px wasted additional space
- **Fix:** (1) Image wrapped in `aspect-ratio`-constrained container (from `img.dim`) with `height: 100%; width: auto; maxWidth: 100%` — dotgrid borders the container, not the image; (2) PackageSidebar compacts to 300 px in Detail mode
- **Report:** `Docs/QA/QA-RS-DETAIL-003-detail-view-layout.md`

---

## Known Deferred Items (Not Phase 1)

- FE → BE wiring (REST API calls from Vite app to FastAPI) — after backend works
- DB persistence
- Cloud upload / Google Drive
- qbotech.com automation
- Auth / download tokens
- Full build job queue
- Kaggle submission automation (generate file only, no upload)

---

## Implementation Order

```
RS-1 → RS-2 → RS-3 → RS-4 → RS-5 → RS-6 → RS-7
```

RS-3 through RS-5 can run in parallel after RS-2 is passing.

---

## Test Commands (Phase 1)

```bash
# Dry run
python scripts/build_release.py --config docs/examples/release_config.json --dry-run

# Folder build
python scripts/build_release.py --config docs/examples/release_config.json --build-folder

# ZIP build
python scripts/build_release.py --config docs/examples/release_config.json --build-zip
```
