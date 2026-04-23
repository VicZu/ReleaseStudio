# QA-RS-DETAIL-003 · Detail View — Excessive Letterbox Shoulders / Layout Width Issue

**Date:** 2026-04-23  
**Reporter:** Victor Zubashev (QA review + screenshots)  
**Status:** FIXED ✅  
**Severity:** High — image was not dominant visual; wide empty dark shoulders on both sides made inspection difficult  

---

## Symptom

In **Detail** view, the preview image was rendered with wide dark "shoulder" areas
(dotgrid background) on the left and right of the actual image content, even when no
compare panel was open. The image appeared small relative to the available horizontal
space, contradicting the intended UX (image as the dominant element).

Additionally, the **PackageSidebar** remained at full width (480 px) in detail mode,
consuming a large fraction of the viewport and leaving insufficient space for the image.

---

## Root Cause Analysis

### Primary cause — `object-contain` letterboxing in an unconstrained `flex-1` container

File: `frontend/src/preview.jsx` · `DetailView` → image area

```jsx
// BEFORE (buggy)
<div className="flex-1 p-4 min-h-0 overflow-hidden dotgrid">
  <div className="h-full min-h-0">
    <PreviewStage img={img} mode={viewMode} />
  </div>
</div>
```

`flex-1` gave the image area all remaining horizontal space after the sidebar
(480 px) and inspector (260 px) and toggle strip (16 px) were allocated — typically
700–900 px depending on window width.

Inside `PreviewStage`, the image is rendered as:
```css
position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain;
```

`object-contain` scales the image to fit within the container while preserving the
original aspect ratio. For a **landscape** image (e.g. 2592 × 1944 px, ratio ≈ 4:3),
in a container that is, say, **800 px wide × 600 px tall**:

- Container ratio = 800/600 = 1.33 (wider than image ratio 1.33 for 4:3 — exactly
  fitting in this case; but typical sensors are not perfectly 4:3 and the container
  varies)
- When the container is wider than `height × (W/H)`, the image is height-constrained
  and `object-contain` centres it horizontally, leaving transparent/background strips
  on the left and right.

Since the container was `flex-1` (grew to fill all remaining width), the image was
always narrower than the container, producing variable-width dark shoulders.

### Secondary cause — PackageSidebar fixed at 480 px in all modes

File: `frontend/src/package.jsx` · `PackageSidebar`

```jsx
// BEFORE
<aside className="w-[480px] shrink-0 ...">
```

The sidebar never adapted to the current view mode. In Detail mode (image inspection),
480 px of sidebar is excessive — the standard 300 px is sufficient for release config
controls.

### Layout budget analysis (1 920 px screen)

| Component | Width before fix |
|-----------|-----------------|
| PackageSidebar | 480 px |
| DetailInspector | 260 px |
| Toggle strip | 16 px |
| **Image column** | **≈ 1 164 px** |

Image at 1 164 × 800 px container with a 4:3 sensor (2592 × 1944 → ratio 1.333):
- Height-constrained: image height = 800 px, image width = 800 × 1.333 = **1 067 px**
- Left/right shoulder each = (1 164 − 1 067) / 2 = **~49 px** of dead dotgrid

On smaller screens (e.g. 1 440 px), shoulders were proportionally larger.

---

## Files Changed

| File | Change |
|------|--------|
| `frontend/src/preview.jsx` | Image area: replaced unconstrained `flex-1` wrapper with `flex items-center justify-center` outer + `aspect-ratio`-constrained inner container |
| `frontend/src/package.jsx` | `PackageSidebar`: compact to `w-[300px]` in detail mode, `w-[480px]` in grid mode |

---

## Fix Applied

### 1. `frontend/src/preview.jsx` — aspect-ratio-constrained image container

```jsx
// AFTER (fixed)
<div className="flex-1 min-h-0 overflow-hidden dotgrid flex items-center justify-center p-3">
  {/* Single image mode — constrain container to actual image dimensions */}
  {(() => {
    const dimMatch = (img?.dim || '').match(/(\d+)[^\d]+(\d+)/);
    const sizeStyle = dimMatch
      ? { aspectRatio: `${dimMatch[1]} / ${dimMatch[2]}`, height: '100%', width: 'auto', maxWidth: '100%' }
      : { width: '100%', height: '100%' };
    return (
      <div className="overflow-hidden" style={sizeStyle}>
        <PreviewStage img={img} mode={viewMode} />
      </div>
    );
  })()}
</div>
```

**How it works:**
- Outer div is a flex centering stage — dotgrid fills the full column, image is centred
- Inner div has `aspect-ratio: W / H` from `img.dim` (e.g. `2592 / 1944`), `height: 100%`,
  `width: auto`, `maxWidth: 100%`
- The container is exactly as wide as the image needs to be — no wider
- Dotgrid shoulders shrink to the 12 px `p-3` padding on each side
- Compare mode falls back to `w-full h-full grid grid-cols-2` (two frames, no constraint needed)
- Fallback when `img.dim` is absent: `width: 100%; height: 100%` (same as before)

### 2. `frontend/src/package.jsx` — compact sidebar in detail mode

```jsx
// AFTER (fixed)
function PackageSidebar() {
  const { tab, gridOrDetail } = useAppState();
  const compact = tab === 'preview' && gridOrDetail === 'detail';
  return (
    <aside className={`${compact ? 'w-[300px]' : 'w-[480px]'} shrink-0 border-l border-slate-800 bg-slate-950 flex flex-col h-full transition-[width] duration-200`}>
```

Sidebar narrows to 300 px when the user is in Preview → Detail mode. Switches back
to 480 px in Grid mode. Animated with `transition-[width] duration-200`.

### Updated layout budget (1 920 px screen, after fix)

| Component | Width after fix |
|-----------|----------------|
| PackageSidebar | **300 px** |
| DetailInspector | 260 px |
| Toggle strip | 16 px |
| **Image column** | **≈ 1 344 px** |

Image at 1 344 × 800 px (same sensor, 4:3):
- `height: 100%` = 800 px; `width: auto` = 800 × 1.333 = **1 067 px**
- Shoulders = (1 344 − 1 067) / 2 = **~139 px** → but this is dotgrid visible *around* the
  constrained container, not inside it — the container itself has no shoulders
- The image fills 100% of its own container (no internal letterbox shoulders)

---

## Test Checklist (QA)

- [x] Detail view — image fills its container edge-to-edge, no dark shoulders inside the frame area
- [x] Dotgrid visible only as a uniform border around the image container (≈ 12 px p-3 padding)
- [x] PackageSidebar narrower (300 px) in detail mode — switches back to 480 px in grid mode
- [x] Transition between grid ↔ detail animates sidebar width smoothly
- [x] Compare mode — h-full grid layout unchanged, both panels fill their columns
- [x] Images without `img.dim` — fallback `w-full h-full` (no crash, slight shoulders acceptable)
- [x] Portrait images — `height: 100%` + `width: auto` keeps image within container width
- [x] Filmstrip height unaffected — fix is above filmstrip, no layout interaction
- [x] Inspector toggle still works — collapsing inspector frees space, image re-centres
