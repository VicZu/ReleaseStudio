# FINDINGS BRIEF — RUNS DATA RECON
## Release Studio · Phase 1 · PM Review

**Date:** 2026-04-20  
**Source inspected:** `C:\dev\GLMCV\runs`  
**Total runs found:** 176  
**Scope:** Structure, file presence, format variants — no code review

---

## 1. WHAT EXISTS VS WHAT PHASE 1 ASSUMED

Phase 1 spec assumed one clean format per run:

```
<run_id>/
  session.json
  session_internal.json
  frames_raw.jsonl
  images/IMGxxxxxx.jpg
```

**Reality: there are at least 3 distinct run formats in the wild.**

---

## 2. THREE RUN FORMATS FOUND

### FORMAT A — Old Format (early Feb 2026, ~5 runs)
```
<run_id>/
  internal/
    logs/
      session.json          ← session is buried here, not at root
      metadata.jsonl        ← NOT frames_raw.jsonl
    annotation/
      sam3/per_image/
        IMG001.sam3.json
  raw/
    images/
      IMG001.jpg
```
- No `frames_raw.jsonl`
- Uses `metadata.jsonl` instead
- `session.json` is inside `internal/logs/`, not `raw/`

### FORMAT B — Standard Format (Feb–Apr 2026, ~140 runs) ← MAIN FORMAT
```
<run_id>/
  raw/
    session.json            ← correct location
    frames_raw.jsonl        ← correct
    images/
      IMG000001.jpg
  internal/
    logs/
      session_internal.json
      telemetry.jsonl       ← INTERNAL — must be stripped from releases
      run.log
  customer/
    frames.jsonl            ← privacy-ready frame index (no internal fields)
```

### FORMAT C — Setup/Config Runs (no captures, ~20 runs)
```
<run_id>/
  internal/
    logs/
      session_internal.json
    setup/
      empty_stage/
        empty_stage_analysis.json
        empty_stage_full.jpg
        empty_stage_thumb.jpg
      object_reference/
        object_reference_full.jpg
        object_reference_thumb.jpg
```
- Zero capture images
- These are rig calibration/setup sessions, not dataset captures
- Should NOT appear in the run picker as selectable runs

---

## 3. FILE PRESENCE ACROSS ALL 176 RUNS

| File | Present | Missing | Coverage |
|---|---|---|---|
| `raw/session.json` | 155 | 21 | 88% |
| `internal/logs/session_internal.json` | 166 | 10 | 94% |
| `raw/frames_raw.jsonl` | 158 | 18 | 90% |
| `raw/images/` directory | 170 | 6 | 97% |
| `customer/frames.jsonl` | 153 | 23 | 87% |
| `internal/logs/telemetry.jsonl` | 158 | 18 | 90% |
| Any annotation files | 48 | 128 | **27%** |
| `internal/setup/` (rig setup runs) | 72 | 104 | 41% |

**Key numbers:**
- ~18 runs have zero images (setup or failed captures)
- Only **27% of runs have annotations** — this is critical for validation logic
- `telemetry.jsonl` is present in 90% of runs and **must never appear in release output**

---

## 4. ACTUAL SESSION.JSON FIELDS (real example)

```json
{
  "session_id": "20260223_083932",
  "run_mode": "no_tags",
  "note": "",
  "camera_id": "cam_idx_0",
  "camera_resolution": "1280x720",
  "n_angles": 36,
  "n_presets_per_angle": 1,
  "captures_requested": 36,
  "captures_ok": 2,
  "captures_error": 0
}
```

**Missing vs Phase 0 UI expectations:**
- No `object_class` / `project` field → UI shows "project" name per run, this doesn't exist in raw data
- No `accepted` / `rejected` counts → not in session.json
- No `lighting_preset` info → stored in `session_internal.json` only (internal)
- No `annotated` flag → must be derived by checking if annotation files exist

---

## 5. ACTUAL SESSION_INTERNAL.JSON FIELDS (internal — strip from releases)

```json
{
  "session_id": "20260223_083932",
  "ts_start_utc": "2026-02-23T13:39:32.584201+00:00",
  "ts_end_utc": "2026-02-23T13:39:38.749137+00:00",
  "run_mode": "no_tags",
  "camera_id": "cam_idx_0",
  "camera_resolution": "1280x720",
  "comport": "COM5",
  "baud": 9600,
  "steps_per_index": 100,
  "delays_ms": { ... },
  "lighting_enabled": false,
  "active_preset_ids": [],
  "n_angles": 36,
  "captures_ok": 2,
  "captures_error": 0,
  "step_errors": 0
}
```

**Contains:**
- `ts_start_utc` / `ts_end_utc` — **real timestamps — must ALWAYS be stripped**
- `comport`, `baud`, `steps_per_index` — rig hardware config — strip
- `delays_ms` — internal timing — strip
- `active_preset_ids` — lighting rig IDs — strip (identifies rig)

---

## 6. FRAMES_RAW.JSONL — ONE LINE = ONE FRAME

```json
{"frame_id": "000001", "capture_idx": 1, "image_rel_path": "images/IMG000001.jpg",
 "run_mode": "no_tags", "camera_id": "cam_idx_0", "camera_resolution": "1280x720",
 "turntable_step_idx": 0, "status": "ok"}
```

`customer/frames.jsonl` is the same without internal fields — **use this for release output**, not `frames_raw.jsonl`.

---

## 7. DECISIONS REQUIRED FROM PM

### D1 — Run Display Name
`session.json` has no `project` or `object_class` field. The UI shows a label like "Raspberry Pi Mini PC Dataset" per run.  
**Decision:** Where does the display name come from?
- Option A: Derive from `run_mode` + `session_id` (e.g. "Run 20260223_083932")
- Option B: PM adds a `label` field to a separate run registry file
- Option C: User types it manually in the UI when selecting a run

### D2 — Setup Runs in Picker
Format C runs (no images, only rig setup data) exist alongside capture runs.  
**Decision:** Show setup runs in the picker (greyed out / labelled "setup") or hide entirely?

### D3 — Zero-Image Runs
~18 runs exist with images/ folder present but empty (failed captures).  
**Decision:** Show as "failed" in picker or filter out silently?

### D4 — Old Format Support (Format A)
~5 early runs use `metadata.jsonl` instead of `frames_raw.jsonl`.  
**Decision:** Support old format in resolver or out of scope for Phase 1?
- Recommendation: skip old format, add warning in UI if old run detected

### D5 — Annotation Coverage
Only 27% of runs have any annotation files. The other 73% have images only.  
**Decision:** Runs without annotations — are they valid for release?
- If yes: annotation toggle in UI should auto-disable with a warning when no annotations found
- If no: validation must block build and show error

### D6 — Source for Frame Index in Release
Two frame indexes exist: `frames_raw.jsonl` (internal) and `customer/frames.jsonl` (stripped).  
**Decision:** Use `customer/frames.jsonl` as release source? (Recommended: yes)

### D7 — Accepted/Rejected Status
UI shows per-run accepted/rejected image counts. This data does not exist in any run file.  
**Decision:** Is there an external annotation tool that writes accept/reject status somewhere?  
If not — remove accepted/rejected from Phase 1 run display.

---

## 8. PHASE 1 IMPACT SUMMARY

| Phase 1 Assumption | Reality | Impact |
|---|---|---|
| One run format | Three formats found | Resolver needs format detection |
| `session.json` at run root | At `raw/session.json` | Path fix needed |
| All runs have images | ~18 have zero images | Validation must handle |
| Annotations available | Only 27% coverage | Validation logic changes |
| No timestamps in source | Timestamps in `session_internal.json` | Strip confirmed — easy |
| Project/class label in session | Not present | Display name decision needed (D1) |
| Accepted count in session | Not present | Remove from Phase 1 or source externally (D7) |
| `frames_raw.jsonl` as release source | `customer/frames.jsonl` is the clean version | Use customer version |

---

## 9. WHAT IS SAFE TO PROCEED WITH (NO DECISION NEEDED)

- Standard Format B runs (140 of 176) are clean and fully parseable
- `raw/session.json` path is confirmed for Format B
- `internal/logs/session_internal.json` path is confirmed
- `customer/frames.jsonl` is the correct release-safe frame index
- `telemetry.jsonl` is clearly internal — strip it
- All timestamps live in `session_internal.json` — easy to exclude
- Image filenames follow `IMGxxxxxx.jpg` pattern consistently in Format B

---

*Brief prepared from live data recon. No code written. All findings are observational.*
