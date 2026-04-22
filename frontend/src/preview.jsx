import React from 'react'
import { useAppState } from './state.jsx'
import { Dot, Chip, Card, CheckRow, Segmented, Pill, Thumb, PreviewStage } from './atoms.jsx'
import { DataCardTab, ClassesTab, ChangelogTab } from './datacard.jsx'
import { SourcesTab, ArtifactsTab } from './sources.jsx'

// Artifact → viewMode dependency map.
// A mode is enabled only if its required artifact is selected in the release config.
function modeEnabled(mode, artifacts) {
  if (mode === 'raw')         return true; // always available
  if (mode === 'resized')     return !!artifacts.resized;
  if (mode === 'crop')        return !!artifacts.crops;
  if (mode === 'overlay')     return !!artifacts.overlays;
  if (mode === 'raw+overlay') return !!artifacts.ann_sam;
  if (mode === 'customer')    return true;
  return true;
}

function PreviewToolbar() {
  const { viewMode, setViewMode, gridOrDetail, setGridOrDetail, compareMode, setCompareMode, artifacts } = useAppState();

  const modes = [
    { value: 'raw',         label: 'RAW' },
    { value: 'resized',     label: 'RESIZED',          disabled: !modeEnabled('resized', artifacts),     title: artifacts.resized     ? undefined : 'Enable "Resized images" artifact to preview' },
    { value: 'crop',        label: 'CROP',             disabled: !modeEnabled('crop', artifacts),        title: artifacts.crops       ? undefined : 'Enable "Cropped ROI" artifact to preview' },
    { value: 'overlay',     label: 'OVERLAY',          disabled: !modeEnabled('overlay', artifacts),     title: artifacts.overlays    ? undefined : 'Enable "Overlays" artifact to preview' },
    { value: 'raw+overlay', label: 'RAW + OVERLAY',    disabled: !modeEnabled('raw+overlay', artifacts), title: artifacts.ann_sam     ? undefined : 'Enable "SAM JSON" artifact to preview' },
    { value: 'customer',    label: 'CUSTOMER PREVIEW' },
  ];

  // If the current viewMode just got disabled (artifact unchecked), fall back to raw
  React.useEffect(() => {
    if (!modeEnabled(viewMode, artifacts)) setViewMode('raw');
  }, [artifacts]);

  return (
    <div className="flex items-center gap-3 px-4 py-2 border-b border-slate-800 bg-slate-900/40 shrink-0">
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-widest text-slate-600">View</span>
        <Segmented options={modes} value={viewMode} onChange={setViewMode} />
      </div>
      <span className="h-4 w-px bg-slate-800" />
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-widest text-slate-600">Layout</span>
        <Segmented options={[{ value:'grid', label:'Grid' }, { value:'detail', label:'Detail' }]} value={gridOrDetail} onChange={setGridOrDetail} />
      </div>
      <span className="h-4 w-px bg-slate-800" />
      <button onClick={() => setCompareMode(!compareMode)} className={`text-[11px] px-2 py-1 rounded border ${compareMode ? 'border-cyan-600 bg-cyan-950/50 text-cyan-300' : 'border-slate-800 text-slate-400 hover:text-slate-200'}`}>
        Compare ⇆
      </button>
    </div>
  );
}

// Compute which image URL to show in thumbnails based on viewMode.
function thumbDisplaySrc(img, viewMode) {
  if (viewMode === 'overlay' && img.overlay_url) return img.overlay_url;
  if (viewMode === 'crop'    && img.crop_url)    return img.crop_url;
  return img.src_url;
}

// Returns only images that have real content for the current view mode.
// For overlay/crop/raw+overlay, images without the asset are excluded entirely
// — they are NOT shown as raw substitutes.
function getModeFilteredImages(images, viewMode) {
  if (viewMode === 'overlay')     return images.filter(i => !!i.overlay_url);
  if (viewMode === 'crop')        return images.filter(i => !!i.has_crop);
  if (viewMode === 'raw+overlay') return images.filter(i => !!i.has_annotation);
  return images; // raw / resized / customer: all images visible
}

function GridView() {
  const { images, sampleSize, setSampleSize, selectedImg, setSelectedImg, setGridOrDetail, viewMode, selectedRuns, runFilter, setRunFilter } = useAppState();
  const overlay = viewMode === 'overlay' || viewMode === 'raw+overlay' || viewMode === 'customer';

  const [page, setPage] = React.useState(0);

  // Unique run IDs present in the image set
  const runIds = React.useMemo(() => [...new Set(images.map(i => i.run_id))], [images]);

  // Apply run filter first, then mode filter
  const runFiltered = React.useMemo(
    () => runFilter === 'all' ? images : images.filter(i => i.run_id === runFilter),
    [images, runFilter],
  );
  const filteredImages = React.useMemo(() => getModeFilteredImages(runFiltered, viewMode), [runFiltered, viewMode]);

  const pageCount = Math.max(1, Math.ceil(filteredImages.length / sampleSize));
  const safePage  = Math.min(page, pageCount - 1);
  const visible   = filteredImages.slice(safePage * sampleSize, (safePage + 1) * sampleSize);
  const isFiltered = filteredImages.length < images.length;

  // Reset to page 0 whenever filter or mode changes
  React.useEffect(() => { setPage(0); }, [filteredImages.length, viewMode, runFilter]);

  const rangeStart = safePage * sampleSize + 1;
  const rangeEnd   = Math.min((safePage + 1) * sampleSize, filteredImages.length);

  return (
    <div className="flex-1 overflow-y-auto p-4 min-h-0">
      {/* Header: count + run filter + page size + pagination */}
      <div className="flex items-center gap-3 mb-3 text-[11px] text-slate-400 flex-wrap">
        <span className="shrink-0">
          Showing <span className="text-slate-100">{rangeStart}–{rangeEnd}</span> of{' '}
          <span className="text-slate-100">{filteredImages.length}</span>
          {isFiltered && <span className="text-slate-600 ml-1">({images.length} total)</span>}
        </span>

        {/* Run jump dropdown */}
        {runIds.length > 1 && (
          <select
            value={runFilter}
            onChange={e => setRunFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11px] text-slate-300 focus:outline-none focus:border-cyan-700 cursor-pointer"
          >
            <option value="all">All runs ({runIds.length})</option>
            {runIds.map(id => (
              <option key={id} value={id}>{id}</option>
            ))}
          </select>
        )}

        <div className="flex items-center gap-2 ml-auto">
          <span className="text-slate-600">per page</span>
          <Segmented options={[10,25,50,100].map(n=>({value:n,label:String(n)}))} value={sampleSize} onChange={v => { setSampleSize(v); setPage(0); }} size="xs" />
        </div>

        {/* Page navigation */}
        {pageCount > 1 && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={safePage === 0}
              className="w-6 h-6 flex items-center justify-center rounded border border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-600 disabled:opacity-30 disabled:cursor-not-allowed text-[11px]"
            >‹</button>
            <span className="text-[10px] text-slate-500 tabular-nums px-1">{safePage + 1} / {pageCount}</span>
            <button
              onClick={() => setPage(p => Math.min(pageCount - 1, p + 1))}
              disabled={safePage === pageCount - 1}
              className="w-6 h-6 flex items-center justify-center rounded border border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-600 disabled:opacity-30 disabled:cursor-not-allowed text-[11px]"
            >›</button>
          </div>
        )}
      </div>

      {filteredImages.length === 0 ? (
        <div className="py-20 text-center text-slate-600 text-[13px]">
          No images have <span className="text-slate-400">{viewMode}</span> content
          {runFilter !== 'all' && <span> in run <span className="text-slate-400">{runFilter}</span></span>}.
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-2">
          {visible.map(img => (
            <div key={img.id} className="relative group">
              <Thumb
                img={img}
                displaySrc={thumbDisplaySrc(img, viewMode)}
                overlay={overlay}
                selected={selectedImg?.id === img.id}
                onClick={() => { setSelectedImg(img); setGridOrDetail('detail'); }}
              />
              <div className="mt-1 flex items-center justify-between text-[10px]">
                <span className="text-slate-400 truncate">{img.id}</span>
                <Dot tone={viewMode !== 'raw' ? 'cyan' : 'green'} />
              </div>
              <div className="text-[10px] text-slate-600 truncate">{img.light} · p{img.pose}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DetailInspector({ img }) {
  const { pkgName, artifacts, resize } = useAppState();
  const exportName = artifacts.resized
    ? img.id + '_r' + resize.value + '.' + resize.format.toLowerCase()
    : img.file;

  const Avail = ({ yes, label }) => yes
    ? <span className="text-emerald-300">{label}</span>
    : <span className="text-slate-600">—</span>;

  return (
    <div className="w-[260px] shrink-0 border-l border-slate-800 bg-slate-950 p-3 space-y-3 overflow-y-auto no-scrollbar min-h-0">
      <div>
        <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-1">Image</div>
        <div className="space-y-1 text-[11.5px]">
          {[
            ['ID',         img.id],
            ['Source',     img.file],
            ['Status',     <span className="text-emerald-300">accepted</span>],
            ['Pose',       img.pose],
            ['Lighting',   img.light_label || img.light],
            ['Dim',        img.dim],
            ['Annotation', <Avail yes={img.has_annotation} label="SAM JSON" />],
            ['Overlay',    <Avail yes={!!img.overlay_url}  label="overlay.jpg" />],
            ['Crop',       <Avail yes={img.has_crop}       label="crop.jpg" />],
          ].map(([k,v],i) => (
            <div key={i} className="flex gap-2"><span className="text-slate-500 w-24 shrink-0">{k}</span><span className="text-slate-200 truncate">{v}</span></div>
          ))}
        </div>
      </div>
      <div className="pt-2 border-t border-slate-800/60">
        <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-1">Export preview</div>
        <div className="space-y-1 text-[11.5px]">
          <div className="flex gap-2"><span className="text-slate-500 w-24 shrink-0">Name</span><span className="text-cyan-300 truncate">{exportName}</span></div>
          {artifacts.resized && <div className="flex gap-2"><span className="text-slate-500 w-24 shrink-0">Resized</span><span className="text-slate-200">{resize.value}px {resize.mode}</span></div>}
          <div className="flex gap-2"><span className="text-slate-500 w-24 shrink-0">Path</span><span className="text-slate-300 truncate text-[10.5px]">{pkgName}/images/{exportName}</span></div>
        </div>
      </div>
      <div className="pt-2 border-t border-slate-800/60">
        <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-1">Derived outputs</div>
        <div className="space-y-1 text-[11.5px]">
          <div className="flex items-center gap-2"><Dot tone={artifacts.overlays ? 'blue' : 'slate'} /><span className={artifacts.overlays ? 'text-slate-200':'text-slate-600'}>Overlay PNG</span></div>
          <div className="flex items-center gap-2"><Dot tone={artifacts.crops ? 'blue' : 'slate'} /><span className={artifacts.crops ? 'text-slate-200':'text-slate-600'}>Cropped JPG</span></div>
          <div className="flex items-center gap-2"><Dot tone={artifacts.ann_sam ? 'green' : 'slate'} /><span className={artifacts.ann_sam ? 'text-slate-200':'text-slate-600'}>SAM JSON</span></div>
          <div className="flex items-center gap-2"><Dot tone={artifacts.ann_coco ? 'blue' : 'slate'} /><span className={artifacts.ann_coco ? 'text-slate-200':'text-slate-600'}>COCO record</span></div>
        </div>
      </div>
      <div className="pt-2 border-t border-slate-800/60">
        <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-1">Overlay legend</div>
        <div className="space-y-1 text-[11px]">
          <div className="flex items-center gap-2"><span className="w-3 h-0 border-t-2 border-dashed border-amber-400" /><span className="text-slate-300">crop region</span></div>
          <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm bg-sky-400/60 border border-sky-300" /><span className="text-slate-300">segmentation mask</span></div>
          <div className="flex items-center gap-2"><span className="text-[10px] text-slate-500">class labels visible</span></div>
        </div>
      </div>
    </div>
  );
}

// ─── Auto-collapse threshold ────────────────────────────────────────────────
// PackageSidebar = 480px.  Outer row = viewport − 480px.
// Inspector should be open by default on all reasonable screen sizes.
// It only auto-closes when the outer row is genuinely tiny (< 600px) so
// the image area never goes wide enough to create excessive dark "shoulders"
// from object-contain letterboxing.
const SIDEBAR_WIDTH                  = 480; // must match package.jsx w-[480px]
const INSPECTOR_AUTO_OPEN_THRESHOLD  = 560; // px — auto-open above this (nearly always)
const INSPECTOR_AUTO_CLOSE_THRESHOLD = 520; // px — only collapse on very narrow viewports

function DetailView() {
  const { selectedImg, setSelectedImg, images, viewMode, compareMode, runFilter } = useAppState();

  const outerRef     = React.useRef(null);
  const userOverride = React.useRef(false); // true once the user manually clicks the toggle

  // Default open — prevents wide "shoulder" letterboxing on the image.
  // Auto-closes only on very narrow screens (< INSPECTOR_AUTO_CLOSE_THRESHOLD).
  const [inspectorOpen, setInspectorOpen] = React.useState(true);

  // Re-open inspector every time the user enters Detail view (grid→detail switch)
  // unless the viewport is genuinely too narrow.
  React.useEffect(() => {
    userOverride.current = false;
    const availableWidth = window.innerWidth - SIDEBAR_WIDTH;
    setInspectorOpen(availableWidth >= INSPECTOR_AUTO_OPEN_THRESHOLD);
  }, []);

  // ResizeObserver: watches the outer row and auto-toggles the inspector.
  React.useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (userOverride.current) return; // user chose explicitly — leave it alone
      const w = entry.contentRect.width;
      setInspectorOpen(prev => {
        if (!prev && w >= INSPECTOR_AUTO_OPEN_THRESHOLD)  return true;
        if ( prev && w <  INSPECTOR_AUTO_CLOSE_THRESHOLD) return false;
        return prev; // no change
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const toggleInspector = () => {
    userOverride.current = true;      // user is explicitly controlling it
    setInspectorOpen(o => !o);
  };

  // Respect the same run filter that GridView uses, then apply mode filtering.
  // This ensures clicking an image in a filtered grid opens the correct image in
  // detail view and navigates only within that run — not the full merged pool.
  const filteredImages = React.useMemo(() => {
    const runFiltered = runFilter === 'all' ? images : images.filter(i => i.run_id === runFilter);
    return getModeFilteredImages(runFiltered, viewMode);
  }, [images, viewMode, runFilter]);

  // Match by both id AND run_id — multiple runs can share the same frame id
  // (e.g. both runs have a frame "000111"). Without run_id, findIndex returns
  // the first run's frame even when the user clicked the second run's frame.
  const idx = filteredImages.findIndex(
    i => i.id === selectedImg?.id && i.run_id === selectedImg?.run_id,
  );
  const effectiveIdx = idx >= 0 ? idx : 0;
  const img = filteredImages[effectiveIdx] || null;

  const goPrev = React.useCallback(() => {
    if (effectiveIdx > 0) setSelectedImg(filteredImages[effectiveIdx - 1]);
  }, [effectiveIdx, filteredImages]);

  const goNext = React.useCallback(() => {
    if (effectiveIdx < filteredImages.length - 1) setSelectedImg(filteredImages[effectiveIdx + 1]);
  }, [effectiveIdx, filteredImages]);

  // Keyboard ← → navigation
  // preventDefault() stops the browser's default arrow-key scroll behaviour on the
  // focused filmstrip container, preventing double-scroll when using keyboard nav.
  React.useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft')  { e.preventDefault(); goPrev(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [goPrev, goNext]);

  if (!img) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-600 text-[13px]">
        No images have <span className="text-slate-400 mx-1">{viewMode}</span> content for the selected runs.
      </div>
    );
  }

  return (
    // min-h-0 on BOTH the outer row AND the inner column prevents flex children from
    // overflowing their allocated space and pushing the filmstrip off-screen.
    <div ref={outerRef} className="flex-1 flex min-h-0 overflow-hidden">
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Image area — overflow-hidden prevents any bleed */}
        <div className="flex-1 p-4 min-h-0 overflow-hidden dotgrid">
          {compareMode ? (
            <div className="grid grid-cols-2 gap-3 h-full">
              <div className="relative h-full flex flex-col min-h-0">
                <div className="absolute top-2 left-2 z-10"><Chip tone="slate">LEFT · RAW</Chip></div>
                <div className="flex-1 min-h-0"><PreviewStage img={img} mode="raw" /></div>
              </div>
              <div className="relative h-full flex flex-col min-h-0">
                <div className="absolute top-2 left-2 z-10"><Chip tone="cyan">RIGHT · RAW + OVERLAY</Chip></div>
                <div className="flex-1 min-h-0"><PreviewStage img={img} mode="raw+overlay" /></div>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-0"><PreviewStage img={img} mode={viewMode} /></div>
          )}
        </div>

        {/* Filmstrip — fixed height, never pushed off-screen.
            WINDOW: always slice exactly FILM_WINDOW thumbnails (or fewer only at
            the very start/end of a tiny set) so the content width is constant and
            overflow-x never activates → no scrollbar → row height is stable. */}
        {(() => {
          const FILM_WINDOW = 19;
          // Centre the window around effectiveIdx; slide back at end of list
          let filmStart = Math.max(0, effectiveIdx - 9);
          let filmEnd   = Math.min(filteredImages.length, filmStart + FILM_WINDOW);
          if (filmEnd - filmStart < FILM_WINDOW) filmStart = Math.max(0, filmEnd - FILM_WINDOW);
          const filmSlice = filteredImages.slice(filmStart, filmEnd);
          return (
            <div className="shrink-0 border-t border-slate-800 px-2 py-1.5 flex items-center gap-1 bg-slate-900/60">
              {/* Prev button — tabIndex=-1: keeps focus on window so keydown handler
                  fires on window rather than scrolling any container */}
              <button
                onClick={goPrev}
                disabled={effectiveIdx === 0}
                tabIndex={-1}
                title="Previous (←)"
                className="w-9 h-9 shrink-0 flex items-center justify-center rounded-md bg-slate-900 border border-slate-700 text-slate-300 hover:text-slate-100 hover:bg-slate-800 hover:border-slate-500 disabled:opacity-25 disabled:cursor-not-allowed transition-colors text-lg font-light"
              >‹</button>

              {/* Thumbnail strip — overflow-hidden (NOT overflow-x-auto) so no
                  scrollbar can ever appear; pre-windowed slice means no content
                  is lost, only off-window frames are excluded from the DOM */}
              <div className="flex-1 overflow-hidden flex gap-1 py-0.5">
                {filmSlice.map(it => (
                  <button key={`${it.run_id}:${it.id}`} onClick={() => setSelectedImg(it)} className="shrink-0 w-14">
                    <Thumb img={it} displaySrc={thumbDisplaySrc(it, viewMode)} size="xs" selected={it.id === img.id && it.run_id === img.run_id} overlay={viewMode !== 'raw'} />
                  </button>
                ))}
              </div>

              {/* Next button */}
              <button
                onClick={goNext}
                disabled={effectiveIdx === filteredImages.length - 1}
                tabIndex={-1}
                title="Next (→)"
                className="w-9 h-9 shrink-0 flex items-center justify-center rounded-md bg-slate-900 border border-slate-700 text-slate-300 hover:text-slate-100 hover:bg-slate-800 hover:border-slate-500 disabled:opacity-25 disabled:cursor-not-allowed transition-colors text-lg font-light"
              >›</button>

              <span className="text-[10px] text-slate-500 tabular-nums ml-1 shrink-0">
                {effectiveIdx + 1} / {filteredImages.length}
                {filteredImages.length < images.length && (
                  <span className="text-slate-700 ml-1">of {images.length}</span>
                )}
              </span>
            </div>
          );
        })()}
      </div>
      {/* Inspector collapse strip — always visible 16 px strip at the seam.
          Clicking collapses/expands the 260px inspector so the image column
          can reclaim width on narrower screens (PackageSidebar + Inspector = 600px). */}
      <button
        onClick={toggleInspector}
        tabIndex={-1}
        title={inspectorOpen ? 'Hide image info (auto-collapses on narrow screens)' : 'Show image info'}
        className="w-4 shrink-0 flex items-center justify-center border-l border-slate-800 bg-slate-900/60 hover:bg-slate-800 text-slate-600 hover:text-slate-300 transition-colors"
      >
        <span className="text-[11px] leading-none select-none">
          {inspectorOpen ? '›' : '‹'}
        </span>
      </button>
      {inspectorOpen && <DetailInspector img={img} />}
    </div>
  );
}

function PreviewTab() {
  const { gridOrDetail } = useAppState();
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <PreviewToolbar />
      {gridOrDetail === 'grid' ? <GridView /> : <DetailView />}
    </div>
  );
}

// ---------------- README ----------------

function ReadmeTab() {
  const { pkgName, pkgVersion, RUN, artifacts, counts, readmeCustomized, readmeSections } = useAppState();
  return (
    <div className="flex-1 flex min-h-0">
      <div className="flex-1 overflow-y-auto p-5 prose-invert font-mono">
        <div className="max-w-[720px] mx-auto text-[13px] leading-relaxed text-slate-300 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <span className="text-[10px] uppercase tracking-widest text-slate-600">README.md</span>
            {readmeCustomized && <Chip tone="amber">Manual edits</Chip>}
            <Chip tone="blue">auto-generated</Chip>
            <span className="ml-auto flex items-center gap-2 text-[11px]">
              <button className="text-slate-400 hover:text-slate-100">Edit</button>
              <button className="text-slate-500 hover:text-slate-200">Reset</button>
            </span>
          </div>
          <div>
            <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-1"># Overview</div>
            <h1 className="text-slate-100 text-xl font-bold">{pkgName} <span className="text-cyan-400">{pkgVersion}</span></h1>
            <p className="mt-2 text-slate-400">A {counts.images}-image segmentation dataset of <span className="text-slate-200">{RUN.object_class}</span> captured under controlled lighting on a turntable rig. Accepted set only.</p>
          </div>
          {readmeSections.structure && (
            <div>
              <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-1">## Dataset structure</div>
              <pre className="bg-slate-950 border border-slate-800 rounded p-3 text-[11.5px] text-slate-300 overflow-x-auto">
{`${pkgName}/
├── images/              # ${counts.images} original JPGs
${artifacts.overlays ? '├── overlays/            # visualization PNGs (not labels)\n' : ''}${artifacts.crops ? '├── crops/               # ROI crops\n' : ''}${artifacts.ann_sam ? '├── annotations/         # SAM-format JSON per image\n' : ''}${artifacts.ann_coco ? '├── annotations.coco.json\n' : ''}${artifacts.calibration ? '├── calibration/         # intrinsics + extrinsics\n' : ''}├── README.md
├── manifest.json${artifacts.checksums ? '\n└── checksums.sha256' : ''}`}
              </pre>
            </div>
          )}
          {readmeSections.image_format && (
            <div>
              <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-1">## Image formats</div>
              <p>Source JPEG, {RUN.resolution}, sRGB. Filenames preserve capture order: <code className="text-cyan-300">IMG000001.jpg</code>…</p>
            </div>
          )}
          {readmeSections.annotation_format && artifacts.ann_sam && (
            <div>
              <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-1">## Annotation format</div>
              <p>SAM JSON per image, keyed to the image ID. Each record contains:</p>
              <pre className="bg-slate-950 border border-slate-800 rounded p-3 text-[11px] text-slate-300 mt-1">{`{"image_id": "IMG000001",
 "class": "raspberry_pi_mini_pc",
 "masks": [{"polygon":[...], "score": 1.00}]}`}</pre>
            </div>
          )}
          {readmeSections.usage && (
            <div>
              <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-1">## How to use</div>
              <ol className="list-decimal pl-5 space-y-1">
                <li>Load images from <code className="text-cyan-300">images/</code>.</li>
                <li>Match each image to its record in <code className="text-cyan-300">annotations/</code> by image ID.</li>
                <li>Overlays in <code className="text-cyan-300">overlays/</code> are for visualization only — not source-of-truth labels.</li>
              </ol>
            </div>
          )}
          {readmeSections.notes && (
            <div>
              <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-1">## Notes</div>
              <p className="text-slate-400">This release excludes internal rig telemetry and device logs. Only accepted annotations pass QA review.</p>
            </div>
          )}
        </div>
      </div>
      <div className="w-[220px] shrink-0 border-l border-slate-800 bg-slate-950 p-3 space-y-2 overflow-y-auto">
        <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">Sections</div>
        {[
          ['overview','Overview', true],
          ['structure','Structure', readmeSections.structure],
          ['image_format','Image formats', readmeSections.image_format],
          ['annotation_format','Annotation format', artifacts.ann_sam && readmeSections.annotation_format],
          ['calibration','Calibration', artifacts.calibration && readmeSections.calibration],
          ['usage','How to use', readmeSections.usage],
          ['notes','Notes', readmeSections.notes],
          ['license','License', readmeSections.license],
          ['checksums','Checksums', artifacts.checksums],
          ['contact','Contact', readmeSections.contact],
        ].map(([k,label,active]) => (
          <div key={k} className="flex items-center justify-between text-[11.5px]">
            <div className="flex items-center gap-2">
              <Dot tone={active ? 'cyan' : 'slate'} />
              <span className={active ? 'text-slate-200' : 'text-slate-600'}>{label}</span>
            </div>
            <span className="text-[9px] text-slate-600 uppercase tracking-wider">{active ? 'generated' : 'excluded'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- Tree ----------------

function TreeLine({ depth, icon, name, meta, tone = 'slate' }) {
  const colors = {
    slate: 'text-slate-400',
    cyan: 'text-cyan-300',
    blue: 'text-sky-300',
    green: 'text-emerald-300',
    amber: 'text-amber-300',
  };
  return (
    <div className="flex items-center text-[12px] leading-6 hover:bg-slate-900/40 px-1 rounded">
      <span style={{ width: depth * 14 }} />
      <span className="text-slate-700 mr-1">{icon}</span>
      <span className={colors[tone]}>{name}</span>
      {meta && <span className="ml-auto text-[10px] text-slate-600">{meta}</span>}
    </div>
  );
}

function TreeTab() {
  const { pkgName, artifacts, counts, activeVariants, splits, variantSize, CLASSES: classes, currentTier } = useAppState();
  const [expanded, setExpanded] = React.useState(() => new Set(activeVariants.map(v => v.id)));
  const toggle = (id) => { const n = new Set(expanded); if (n.has(id)) n.delete(id); else n.add(id); setExpanded(n); };
  return (
    <div className="flex-1 overflow-y-auto p-4 min-h-0">
      <div className="max-w-[860px] mx-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-slate-200 text-[13px]">Package structure preview</h3>
          <div className="flex items-center gap-2">
            <Chip tone="cyan">FOLDER</Chip>
            {artifacts.zip && <Chip tone="cyan">ZIP</Chip>}
            <Chip tone="slate">{activeVariants.length} variants</Chip>
          </div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded p-2">
          <TreeLine depth={0} icon="📁" name={`${pkgName}/`} tone="cyan" meta="root · release" />
          {artifacts.readme    && <TreeLine depth={1} icon="R"  name="README.md" tone="cyan" meta="auto" />}
          {artifacts.manifest  && <TreeLine depth={1} icon="{}" name="manifest.json" tone="cyan" meta="indexes variants" />}
          <TreeLine depth={1} icon="§" name={`LICENSE — ${currentTier?.spdx}`} tone="amber" meta={currentTier?.visibility} />
          {artifacts.classes_file && <TreeLine depth={1} icon="#"  name="classes.txt" tone="green" meta={`${classes.length} classes`} />}
          {artifacts.cover_image && <TreeLine depth={1} icon="🖼"  name="cover.jpg" tone="slate" meta="data card" />}
          {artifacts.checksums && <TreeLine depth={1} icon="✓" name="checksums.sha256" tone="slate" meta={`${counts.images} hashes`} />}
          <TreeLine depth={1} icon="📁" name="variants/" tone="slate" meta={`${activeVariants.length} subpackages`} />
          {activeVariants.map(v => {
            const size = variantSize(v);
            const isOpen = expanded.has(v.id);
            const tr = Math.round(counts.images * splits.train / 100);
            const vl = Math.round(counts.images * splits.val / 100);
            const te = counts.images - tr - vl;
            return (
              <React.Fragment key={v.id}>
                <div className="flex items-center text-[12px] leading-6 hover:bg-slate-900/40 px-1 rounded cursor-pointer" onClick={() => toggle(v.id)}>
                  <span style={{ width: 2 * 14 }} />
                  <span className="text-slate-700 mr-1">{isOpen ? '▾' : '▸'}</span>
                  <span className="text-cyan-300">{v.name}/</span>
                  <span className="ml-2 text-[10px] text-slate-500">{v.short}</span>
                  <span className="ml-auto text-[10px] text-slate-600">~{size.total.toFixed(0)} MB</span>
                </div>
                {isOpen && !v.transforms.meta_only && (
                  <>
                    <TreeLine depth={3} icon="📁" name="train/" tone="slate" meta={`${tr} images`} />
                    <TreeLine depth={3} icon="📁" name="val/"   tone="slate" meta={`${vl} images`} />
                    <TreeLine depth={3} icon="📁" name="test/"  tone="slate" meta={`${te} images`} />
                    {(artifacts.ann_sam || artifacts.ann_coco) && <TreeLine depth={3} icon="📁" name="annotations/" tone="green" meta="SAM/COCO" />}
                    {artifacts.overlays && <TreeLine depth={3} icon="📁" name="overlays/" tone="blue" meta="derived" />}
                    <TreeLine depth={3} icon="R" name="README.md" tone="cyan" />
                  </>
                )}
                {isOpen && v.transforms.meta_only && (
                  <>
                    <TreeLine depth={3} icon="J" name="annotations.coco.json" tone="green" meta={`${counts.images} records`} />
                    <TreeLine depth={3} icon="R" name="README.md" tone="cyan" />
                  </>
                )}
              </React.Fragment>
            );
          })}
          {artifacts.internal_telemetry && <TreeLine depth={1} icon="⚠" name="_internal/" tone="amber" meta="INCLUDED — review" />}
        </div>
      </div>
    </div>
  );
}

// ---------------- Manifest ----------------

function ManifestTab() {
  const s = useAppState();
  const manifest = {
    package_name: s.pkgName,
    subtitle: s.pkgSubtitle,
    version: s.pkgVersion,
    distributor: s.pkgLabel,
    description: s.pkgDescription,
    citation: s.citation,
    cover_image: s.coverImageId,
    license: {
      tier: s.currentTier?.id,
      spdx: s.currentTier?.spdx,
      visibility: s.currentTier?.visibility,
    },
    task_types: [...s.taskTypes],
    tags: s.tags,
    update_cadence: s.updateCadence,
    source_runs: s.selectedRuns.map(r => r.run_id),
    // dates intentionally omitted — privacy
    privacy: s.anonymize,
    splits: s.splits,
    classes: s.CLASSES.map((c, i) => ({ idx: i, id: c.id, label: c.label, count: c.count })),
    variants: s.activeVariants.map(v => ({
      id: v.id, name: v.name, purpose: v.purpose,
      transforms: v.transforms,
      size_mb: +s.variantSize(v).total.toFixed(1),
    })),
    changelog: s.changelog.map(c => ({ version: c.version, title: c.title, items: c.items })),
    counts: {
      images: s.counts.images,
      classes: s.CLASSES.length,
      annotations: s.counts.annotations,
      variants: s.activeVariants.length,
    },
    outputs: {
      folder: s.artifacts.folder,
      zip: s.artifacts.zip,
      checksums: s.artifacts.checksums,
      readme: s.artifacts.readme,
      classes_file: s.artifacts.classes_file,
      cover_image: s.artifacts.cover_image,
      papers: s.artifacts.papers,
    },
  };
  const json = JSON.stringify(manifest, null, 2);
  const tokenize = (s) => s
    .replace(/("(?:[^"\\]|\\.)*")(\s*:)/g, '<span class="text-sky-300">$1</span>$2')
    .replace(/:\s*("(?:[^"\\]|\\.)*")/g, ': <span class="text-emerald-300">$1</span>')
    .replace(/:\s*(true|false|null)/g, ': <span class="text-amber-300">$1</span>')
    .replace(/:\s*(\d+(?:\.\d+)?)/g, ': <span class="text-cyan-300">$1</span>');
  return (
    <div className="flex-1 overflow-y-auto p-4 min-h-0">
      <div className="max-w-[860px] mx-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-slate-200 text-[13px]">manifest.json — release summary</h3>
          <div className="flex items-center gap-2">
            <Chip tone="cyan">JSON</Chip>
            <button className="text-[11px] text-slate-400 hover:text-slate-100">Copy</button>
          </div>
        </div>
        <pre className="bg-slate-950 border border-slate-800 rounded p-4 text-[12px] text-slate-300 leading-relaxed overflow-x-auto" dangerouslySetInnerHTML={{ __html: tokenize(json) }} />
      </div>
    </div>
  );
}

function WorkspaceTabs() {
  const { tab, setTab, activeVariants, CLASSES, changelog, selectedRuns, artifacts } = useAppState();
  const selectedArtifactCount = Object.values(artifacts).filter(Boolean).length;
  const tabs = [
    { k: 'sources',   label: 'Sources',      hint: `${selectedRuns.length} runs selected` },
    { k: 'artifacts', label: 'Artifacts',    hint: `${selectedArtifactCount} selected` },
    { k: 'preview',   label: 'Preview',      hint: 'what the customer will see' },
    { k: 'datacard',  label: 'Data Card',    hint: 'public-facing documentation' },
    { k: 'classes',   label: 'Classes',      hint: `${CLASSES.length} · per-class samples + splits` },
    { k: 'changelog', label: 'Changelog',    hint: `${changelog.length} versions` },
    { k: 'readme',    label: 'README',       hint: 'auto-generated' },
    { k: 'tree',      label: 'Package Tree', hint: `${activeVariants.length} variants` },
    { k: 'manifest',  label: 'Manifest',     hint: 'machine summary' },
  ];
  return (
    // no-scrollbar hides the native scrollbar on Windows (now properly defined in index.css)
    // overflow-x-auto lets tabs scroll horizontally if the panel is too narrow
    <div className="flex border-b border-slate-800 bg-slate-900/60 shrink-0 overflow-x-auto no-scrollbar">
      {tabs.map(t => (
        <button
          key={t.k}
          onClick={() => setTab(t.k)}
          className={`relative shrink-0 px-3 py-2 text-left border-r border-slate-800 group ${tab === t.k ? 'bg-slate-950' : 'hover:bg-slate-900'}`}
        >
          <div className={`text-[12px] ${tab === t.k ? 'text-cyan-300' : 'text-slate-300 group-hover:text-slate-100'}`}>{t.label}</div>
          <div className="text-[9.5px] text-slate-600 whitespace-nowrap">{t.hint}</div>
          {tab === t.k && <div className="absolute left-0 right-0 bottom-[-1px] h-0.5 bg-cyan-400" />}
        </button>
      ))}
    </div>
  );
}

function PreviewWorkspace() {
  const { tab } = useAppState();
  return (
    <div className="flex-1 min-w-0 flex flex-col bg-slate-950">
      <WorkspaceTabs />
      <div className="flex-1 min-h-0 flex">
        {tab === 'sources'   && <SourcesTab />}
        {tab === 'artifacts' && <ArtifactsTab />}
        {tab === 'preview'   && <PreviewTab />}
        {tab === 'datacard'  && <DataCardTab />}
        {tab === 'classes'   && <ClassesTab />}
        {tab === 'changelog' && <ChangelogTab />}
        {tab === 'readme'    && <ReadmeTab />}
        {tab === 'tree'      && <TreeTab />}
        {tab === 'manifest'  && <ManifestTab />}
      </div>
    </div>
  );
}

export { PreviewWorkspace };
