# PM / QA Summary — Release Studio
**Date:** 2026-04-23  
**Session scope:** Post-Phase-1 polish — Preview UI bug fixes + Data Card P1 upgrade  
**Author:** Victor Zubashev / Claude Sonnet

---

## Session Overview

This session addressed a backlog of frontend QA issues discovered after Phase 1 delivery,
then implemented the first priority batch of the Data Card improvement spec (RS-DC-1 through
RS-DC-13 P1 tickets). All work is frontend-only except two small backend additions.

---

## Commits Delivered (chronological)

| Hash | Type | Description |
|------|------|-------------|
| `ca42410` | fix | Remove sidebar scroll widget, keyboard propagation, Sources+Artifacts as tabs |
| `a9b7d31` | fix | QA-001 — filmstrip scrollbar resize on navigation |
| `985aac7` | fix | Detail view follows grid run filter + correct frame identity across runs |
| `4557562` | fix | Restore DetailInspector visibility + collapse toggle |
| `49711bd` | feat | Responsive detail view — auto-collapse inspector + compact sidebar |
| `1e44a91` | ui | 5-column grid, consistent workspace width across grid and detail |
| `32b76bf` | fix | Restore detail view width |
| `d637181` | fix | Inspector always open in detail view |
| `3530852` | fix | Remove ResizeObserver — inspector always open, no race conditions |
| `2d08687` | fix | **QA-RS-DETAIL-003** — eliminate detail view letterbox shoulders |
| `98bda9e` | fix | Remove scrollbar arrows from tab strip and topbar headers |
| `79f8ff6` | feat | **Data Card P1** — RS-DC-1/2/5/7/11/12 dataset landing page polish |
| `ad344ac` | feat | Auto-set cover image from `object_reference` of first selected run |
| `d481d0b` | fix | Cover image shows on first load (synchronous URL set, no HEAD race) |

---

## Bug Fixes — Preview UI

### QA-001 · Filmstrip height jump on navigation
**Status:** ✅ Fixed (`a9b7d31`)  
**Root cause:** Variable thumbnail slice (12–19 items) caused `overflow-x: auto` scrollbar to toggle
on Windows classic scrollbars, reserving ~17 px gutter and making the filmstrip row jump height.  
**Fix:** Constant `FILM_WINDOW = 19` slice with edge-slide logic + `overflow-hidden` on the strip.
`scrollbar-gutter: stable` added to `.no-scrollbar` (later removed — see below).  
**Report:** `Docs/QA/QA-001-filmstrip-scrollbar-resize.md`

---

### QA-002 · Grid → Detail cross-run image mismatch
**Status:** ✅ Fixed (`985aac7`)  
**Root cause:** Two selected runs shared the same frame IDs (IMG000001–IMG000111).
`findIndex(i => i.id === selectedImg.id)` always matched the first run's image, not the clicked one.  
**Fix:**
1. `runFilter` state lifted to app level — DetailView uses the same run filter as GridView.
2. Frame identity matching changed to `(id, run_id)` pair.

---

### QA-RS-DETAIL-003 · Detail view excessive letterbox shoulders
**Status:** ✅ Fixed (`2d08687`)  
**Root cause:** Image area was `flex-1` (all remaining width); `object-contain` centred the image
inside, leaving wide dark dotgrid shoulders. PackageSidebar was always 480 px.  
**Fix:**
- `preview.jsx`: image wrapped in `aspect-ratio`-constrained container from `img.dim`
  (`height: 100%`, `width: auto`, `maxWidth: 100%`). Dotgrid borders the frame, not the image interior.
- `package.jsx`: PackageSidebar compacts to `w-[300px]` in Detail mode, `w-[480px]` in Grid mode,
  with `transition-[width] duration-200`.  
**Report:** `Docs/QA/QA-RS-DETAIL-003-detail-view-layout.md`

---

### Scrollbar arrows in tab strip / topbar
**Status:** ✅ Fixed (`98bda9e`)  
**Root cause:** `scrollbar-gutter: stable` in `.no-scrollbar` (added for QA-001) reserved gutter
space on Windows Chromium, showing scroll arrow buttons even when the scrollbar thumb was hidden.  
**Fix:** Removed `scrollbar-gutter: stable` from `.no-scrollbar`. Changed `overflow-x-auto` to
`overflow-hidden` on `WorkspaceTabs` and `TopBar` (all 9 tabs fit at normal desktop widths).

---

### DetailInspector invisible / ResizeObserver race
**Status:** ✅ Fixed (`4557562`, `3530852`)  
**Root cause:** `w-full max-w-full` on DetailView outer row made a hard box; `overflow-hidden`
clipped the inspector. ResizeObserver auto-collapse fired before flex layout settled (stale width).  
**Fix:** Removed `w-full max-w-full`. Removed ResizeObserver entirely. Inspector defaults open
(`useState(true)`); manual toggle strip (16 px `w-4` button) allows collapse.

---

## Feature — Data Card P1 (`79f8ff6`)

Implements priority-1 tickets from the Data Card improvement spec
(RS-DC-1, RS-DC-2, RS-DC-5, RS-DC-7, RS-DC-11, RS-DC-12).

### RS-DC-1 · Layout reorganisation
Stats row changed to 6 equal columns (`grid-cols-6`).
Section order confirmed: hero → stats → [2/3 content | 1/3 rail].

### RS-DC-2 · Hero block strengthened
- Task type `Chip` badges appear under the subtitle, sourced from `taskTypes` state.
- License visibility badge (`customer-only` / `public` / `request-gated`) added inline
  next to version string.
- Shared `TASK_LABELS` constant reused by both hero and `TaskTypePicker`.

### RS-DC-5 · Intended Use / Out of Scope — semantic pair
Replaced plain card pair with `IntentScopePair` component:
- **Intended Use** — emerald border, tinted background, `✓` header icon, emerald text.
- **Out of Scope** — amber border, tinted background, `⚠` header icon, amber text.
Textareas preserved (pencil edit-on-demand is P2 / RS-DC-14).

### RS-DC-7 · License tier with privacy note
`LicenseTierPicker` restructured to stacked layout (one tier per row) to show full hierarchy:
name + visibility `Chip`, SPDX code, description, `privacy_note` (active tier only),
commercial delivery note.  
`state.jsx`: `privacy_note` field added to each `LICENSE_TIER` entry:
- Open → "No stripping applied. Timestamps, EXIF, and filenames are unchanged."
- Research → "Timestamps, EXIF, and capture duration stripped. Filenames unchanged."
- Commercial → "Full strip: timestamps, EXIF, rig IDs removed. Filenames randomized."

### RS-DC-11 · Dynamic usability score
`UsabilityCard` component replaces the hardcoded 9.4 score.
Score = `passed / 8 × 10`, rounded to 1 decimal. Colour: emerald ≥7, amber ≥5, rose <5.

**Checklist (all live from state):**

| Item | State field |
|------|------------|
| Cover image | `coverImageId` set |
| README | `artifacts.readme` |
| Citation | `citation.trim().length > 0` |
| License | `licenseTier` set |
| Class manifest | `artifacts.classes_file` |
| Checksums | `artifacts.checksums` |
| Annotations | `artifacts.ann_sam \|\| ann_coco \|\| ann_yolo` |
| Split structure | `splits.train + val + test === 100` |

### RS-DC-12 · Data Card aligned to release selection
Stats row and usability checklist both driven by live state. No hardcoded values remain.

---

## Feature — Object Reference Cover Image (`ad344ac`, `d481d0b`)

### Backend
`backend/api/routes/runs.py` — `serve_image` extended with `setup/` prefix routing:
```
setup/{path} → internal/setup/{path}
```
Exposes `internal/setup/object_reference/object_reference_full.jpg` at:
`GET /api/release/images/{run_id}/setup/object_reference/object_reference_full.jpg`

### Frontend
`state.jsx` — `coverSrc` (nullable URL string) added alongside `coverImageId`.  
Effect fires when `selectedRuns[0]` changes, sets `coverSrc` synchronously (no async probe):
```js
setCoverSrc(`${API}/api/release/images/${run_id}/setup/object_reference/object_reference_full.jpg`);
```
`DataCardCover` uses `coverSrc` for display; `onError` resets to null (graceful fallback to mock).

**Picker behaviour:**
- Uses `s.images` (real API frames) when runs are loaded, `s.IMAGES` (mock) otherwise.
- Selecting a real image sets `coverSrc = img.src_url`.
- Selecting a mock image sets `coverImageId` and clears `coverSrc`.

**Coverage:** All April 2026 runs (38 runs) confirmed to have `object_reference_full.jpg`.
Older runs without the file gracefully fall back to mock thumbnail via `onError`.

---

## Files Changed (this session)

### Frontend
| File | Changes |
|------|---------|
| `frontend/src/preview.jsx` | QA-001 filmstrip, QA-002 run filter, QA-RS-DETAIL-003 aspect-ratio image, tab strip overflow-hidden |
| `frontend/src/package.jsx` | Sidebar compact mode (300px detail / 480px grid) |
| `frontend/src/state.jsx` | `runFilter`, `coverSrc`, `privacy_note` in LICENSE_TIERS |
| `frontend/src/datacard.jsx` | Full Data Card P1 rewrite — hero, stats, intent/scope, license, usability, cover picker |
| `frontend/src/index.css` | Removed `scrollbar-gutter: stable` from `.no-scrollbar` |
| `frontend/src/topbar.jsx` | `overflow-hidden` on topbar row |
| `frontend/src/atoms.jsx` | No changes |

### Backend
| File | Changes |
|------|---------|
| `backend/api/routes/runs.py` | `setup/` prefix routing in `serve_image` |

### Docs
| File | Description |
|------|-------------|
| `Docs/PHASE1.md` | Post-delivery QA fixes table added |
| `Docs/QA/QA-001-filmstrip-scrollbar-resize.md` | Status updated to ✅ Fixed |
| `Docs/QA/QA-RS-DETAIL-003-detail-view-layout.md` | Full QA report (new) |
| `Docs/PM-QA-SUMMARY-2026-04-23.md` | This document |

---

## Data Card — Remaining Backlog

### P2 (next commit)
| Ticket | Description |
|--------|-------------|
| RS-DC-3 | Stats row — scan for annotation coverage if cleanly available |
| RS-DC-4 | Provenance — public-facing language review |
| RS-DC-6 | Citation — copy buttons for plain + BibTeX |
| RS-DC-8 | Task types — primary / secondary grouping |
| RS-DC-10 | Update cadence — helper text per option |
| RS-DC-14 | Display-first edit — pencil icon per block (About, Provenance, Intended Use, Out of Scope, Citation) |

### P3 (deferred)
| Ticket | Description |
|--------|-------------|
| RS-DC-9 | Tags — public display vs edit affordance |
| RS-DC-13 | Dataset facts micro-row (derived facts only) |
| RS-DC-15 | Responsive review pass |

---

## Known Deferred / Not In Scope

- DB persistence (state resets on page refresh)
- Cloud upload / Google Drive integration
- Auth / download tokens
- Kaggle submission automation
- Full build job queue
- P3 Data Card tickets (RS-DC-9, RS-DC-13, RS-DC-15)
