# PM / QA Summary — Release Studio
**Date:** 2026-04-23  
**Session scope:** Post-Phase-1 polish — Preview UI bug fixes + Data Card P1 + Data Card P2  
**Author:** Victor Zubashev / Claude Sonnet

---

## Session Overview

This session addressed a backlog of frontend QA issues discovered after Phase 1 delivery,
implemented the first and second priority batches of the Data Card improvement spec, and
added object-reference cover image support. All work is frontend-only except two small
backend additions.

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
| `2e8f8f4` | feat | **Data Card P2** RS-DC-14 — display-first per-block pencil edit mode |
| `8b5cd6e` | feat | **Data Card P2** RS-DC-6 — citation copy buttons + helper text |
| `6bafc8a` | feat | **Data Card P2** RS-DC-8 + RS-DC-10 — task hierarchy + cadence helper |
| `7660f0f` | feat | **Data Card P2** RS-DC-4 — provenance public-facing framing |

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

### RS-DC-7 · License tier with privacy note
`LicenseTierPicker` restructured to stacked layout (one tier per row):
name + visibility `Chip`, SPDX code, description, `privacy_note` (active tier only),
commercial delivery note.  
`state.jsx`: `privacy_note` field added to each `LICENSE_TIER` entry:
- Open → "No stripping applied. Timestamps, EXIF, and filenames are unchanged."
- Research → "Timestamps, EXIF, and capture duration stripped. Filenames unchanged."
- Commercial → "Full strip: timestamps, EXIF, rig IDs removed. Filenames randomized."

### RS-DC-11 · Dynamic usability score
`UsabilityCard` replaces hardcoded 9.4. Score = `passed / 8 × 10`, rounded to 1 decimal.
Colour: emerald ≥7, amber ≥5, rose <5.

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
URL: `GET /api/release/images/{run_id}/setup/object_reference/object_reference_full.jpg`

### Frontend
`state.jsx` — `coverSrc` (nullable URL string) added alongside `coverImageId`.  
URL set synchronously when `selectedRuns[0]` changes; `onError` in `DataCardCover` resets
to null on 404 (graceful fallback to mock gradient thumbnail).

**Picker:** uses `s.images` (real API frames) when runs loaded, `s.IMAGES` (mock) otherwise.  
**Coverage:** All 38 April 2026 runs confirmed to have `object_reference_full.jpg`.

---

## Feature — Data Card P2

Implements priority-2 tickets: RS-DC-14, RS-DC-6, RS-DC-8, RS-DC-10, RS-DC-4.  
RS-DC-3 deferred — see note below.

### RS-DC-14 · Display-first per-block edit mode (`2e8f8f4`)
Added `EditableBlock` (multi-line) and `EditableLine` (single-line) components.

**Behaviour:**
- Default = polished text display with hover-reveal ✏ pencil button
- Clicking pencil enters edit mode for that block only — no global edit mode
- Blur or ✓ saves; ✕ restores prior value
- `onMouseDown + preventDefault` on action buttons prevents textarea blur racing the click
- No layout jump: edit-mode textarea uses same `rows` as display min-height

**Applied to:**

| Block | Component | Display colour |
|-------|-----------|---------------|
| About | `EditableBlock` | `text-slate-200` |
| Capture & Provenance | `EditableBlock` | `text-slate-300` |
| Intended Use | `EditableBlock` inside emerald card | `text-emerald-200/90` |
| Out of Scope | `EditableBlock` inside amber card | `text-amber-200/80` |
| Citation | `EditableLine` | `font-mono text-slate-200` |

Hero title, subtitle, version, distributor remain as direct inputs (not applied per spec).

---

### RS-DC-6 · Citation copy buttons + helper text (`8b5cd6e`)
Extracted `CitationCard` component. Changes:
- Helper text: *"Use this citation in papers, evaluations, and reports."*
- **Plain** section: label + Copy button + `EditableLine`
- **BibTeX** section: label + Copy button + `<pre>` block
- Copy uses `navigator.clipboard.writeText`
- Button shows **"✓ Copied"** for 1.8 s, then resets
- Both copy buttons independent (plain and BibTeX can be copied separately)
- BibTeX string computed once, shared between display and copy action

---

### RS-DC-8 · Task type primary / secondary hierarchy (`6bafc8a`)
`TaskTypePicker` split into two groups with section labels:

| Group | Tasks | Visual weight |
|-------|-------|--------------|
| Primary | Classification, Segmentation, Detection | `Pill` with full cyan selected state |
| Secondary | Keypoint / pose, 6DoF pose, OCR | Muted button — slate-600 unselected, slate-100 selected, no cyan |

---

### RS-DC-10 · Update cadence helper text (`6bafc8a`)
Per-option plain-English explanation added below segmented control:

| Option | Helper text |
|--------|------------|
| One-time | "Single release. No planned updates." |
| Monthly | "Planned periodic refresh approximately once per month." |
| Quarterly | "Planned refresh approximately once per quarter." |
| Continuous | "Rolling updates as new approved data becomes available." |

---

### RS-DC-4 · Provenance public-facing framing (`7660f0f`)
- Card renamed: "Provenance & Capture" → **"Capture & Provenance"**
- "public-facing" label badge added to card header right slot
- Placeholder updated: *"e.g. Controlled turntable capture · multiple lighting conditions · accepted and reviewed images only"*
- Guide note added below block: *"Describe the collection environment and methodology in terms useful to dataset consumers. Avoid internal rig identifiers or operator-level detail."*
- User content unchanged — framing only

---

### RS-DC-3 · Stats row enhancement — ⏸ Deferred
`counts.annotations` is a binary flag (`img` or `0`) derived from the annotation artifact
toggle — not a per-image partial coverage metric. Adding it would show either 100% or 0%,
which is misleading. Deferred until real per-image annotation coverage is exposed by the
backend cleanly.

---

## Files Changed (full session)

### Frontend
| File | Changes |
|------|---------|
| `frontend/src/preview.jsx` | QA-001 filmstrip, QA-002 run filter, QA-RS-DETAIL-003 aspect-ratio image, tab strip overflow-hidden |
| `frontend/src/package.jsx` | Sidebar compact mode (300 px detail / 480 px grid) |
| `frontend/src/state.jsx` | `runFilter`, `coverSrc`, `privacy_note` in LICENSE_TIERS |
| `frontend/src/datacard.jsx` | Data Card P1 + P2 — all DC tickets, `EditableBlock`, `EditableLine`, `CitationCard`, task hierarchy, cadence helper, provenance framing |
| `frontend/src/index.css` | Removed `scrollbar-gutter: stable` from `.no-scrollbar` |
| `frontend/src/topbar.jsx` | `overflow-hidden` on topbar row |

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

### P3 (deferred)
| Ticket | Description | Blocker |
|--------|-------------|---------|
| RS-DC-3 | Stats — annotation coverage metric | Needs real per-image count from backend |
| RS-DC-9 | Tags — public display vs edit affordance | Low priority |
| RS-DC-13 | Dataset facts micro-row (derived only) | Design decision pending |
| RS-DC-15 | Responsive review pass | After P3 content settled |

---

## Known Deferred / Not In Scope

- DB persistence (state resets on page refresh)
- Cloud upload / Google Drive integration
- Auth / download tokens
- Kaggle submission automation
- Full build job queue
