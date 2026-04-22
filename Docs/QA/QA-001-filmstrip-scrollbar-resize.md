# QA-001 · Filmstrip bottom bar resizes / scrollbar visible on navigation

**Date:** 2026-04-22  
**Reporter:** Victor Zubashev (via screenshot)  
**Status:** FIXED (commit pending)  
**Severity:** Medium — visual instability on every Next/Prev keypress; no data loss  

---

## Symptom

While in **Detail** view, pressing the › Next button (or ← → keyboard) causes the
filmstrip row at the bottom of the preview to visibly jump in height and a native
horizontal scrollbar appears/disappears beneath the thumbnail strip.

The bar height increases by ~17 px (Windows classic scrollbar width) when the
scrollbar appears, shrinks back when it disappears. This makes the image viewport
appear to "push" between frames.

---

## Root Cause Analysis

### Primary cause — variable thumbnail slice width

File: `frontend/src/preview.jsx` · `DetailView` component · filmstrip section

```jsx
// BEFORE (buggy)
<div className="flex-1 overflow-x-auto no-scrollbar flex gap-1 py-0.5">
  {filteredImages.slice(Math.max(0, effectiveIdx - 7), effectiveIdx + 12).map(...)}
</div>
```

The slice window is `[effectiveIdx-7 .. effectiveIdx+12]` — up to 19 items, but the
actual count varies:

| `effectiveIdx` | slice start | slice end | item count | content width |
|---|---|---|---|---|
| 0 | 0 | 12 | **12** | 12 × 56 px = **672 px** |
| 7 | 0 | 19 | **19** | 19 × 56 px = **1 064 px** |
| 20 | 13 | 32 | **19** | 19 × 56 px = **1 064 px** |

When the container is ~1 000 px wide:
- 12 thumbnails → content fits → `overflow-x: auto` stays inactive → **no scrollbar**
- 19 thumbnails → content overflows → `overflow-x: auto` activates → **scrollbar added → +17 px height → filmstrip row grows**

### Secondary cause — `no-scrollbar` not fully suppressing layout on Windows

```css
/* index.css */
.no-scrollbar { scrollbar-width: none; -ms-overflow-style: none; }
.no-scrollbar::-webkit-scrollbar { display: none; }
```

On Windows/Chromium with "classic" (non-overlay) scrollbars, when `overflow-x: auto`
activates and the element crosses into overflow territory, the scrollbar layout space
(~17 px) is reserved by the browser at the moment the overflow triggers, *before*
the `display:none` pseudo-element rule is applied in the paint phase. The result is
a one-frame flicker of height that stabilises with the scrollbar invisible but its
space still allocated.

`scrollbar-gutter: stable` would hold the space permanently (preventing the jump)
but it is not currently set on this element.

**Combining the two issues**: the content width change (from 12 to 19 items) causes
`overflow-x: auto` to toggle, which causes the gutter reservation to toggle, which
causes the row height to jump. The user sees a visible resize on every navigation
step near the start of the image list.

---

## Files to Review

| File | Location | Issue |
|---|---|---|
| `frontend/src/preview.jsx` | `DetailView` → filmstrip `<div>` | `overflow-x-auto` + variable slice |
| `frontend/src/index.css` | `.no-scrollbar` | Missing `scrollbar-gutter: stable` |

---

## Fix Applied

### 1. `frontend/src/preview.jsx` — change `overflow-x-auto` → `overflow-hidden`

The filmstrip thumbnails are already **windowed** by the slice (items are
pre-selected around the current index). There is no need for user-facing horizontal
scrolling. Clipping overflow completely eliminates any scrollbar, its gutter
reservation, and the associated height jump.

Additionally the slice is normalised to always produce a **consistent** item count
so the content width is stable even at the edges of the image list:

```jsx
// AFTER (fixed)
const FILM_WINDOW = 19;
let filmStart = Math.max(0, effectiveIdx - 9);
let filmEnd   = Math.min(filteredImages.length, filmStart + FILM_WINDOW);
// slide the window back if we hit the end, so count stays at FILM_WINDOW
if (filmEnd - filmStart < FILM_WINDOW) filmStart = Math.max(0, filmEnd - FILM_WINDOW);

// …

<div className="flex-1 overflow-hidden flex gap-1 py-0.5">
  {filteredImages.slice(filmStart, filmEnd).map(...)}
</div>
```

### 2. `frontend/src/index.css` — add `scrollbar-gutter: stable` as safety net

```css
.no-scrollbar {
  scrollbar-width: none;
  -ms-overflow-style: none;
  scrollbar-gutter: stable;   /* ← prevents gutter reservation flicker */
}
```

---

## Test Checklist (QA)

- [ ] Navigate Next/Prev across 20+ images in Detail view — filmstrip row height must
      not change
- [ ] Navigate from image 0 (start) — no height jump on frame 7 crossing
- [ ] Navigate to image N-1 (end) — no height jump on last frames
- [ ] Keyboard ← → — same stability
- [ ] CROP mode (fewer images in filtered set) — same stability
- [ ] Resize browser window — no scrollbar appears beneath filmstrip
- [ ] Compare mode — filmstrip still stable (compare panel doesn't shift layout)
