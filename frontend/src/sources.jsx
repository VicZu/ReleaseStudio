import React from 'react'
import { useAppState } from './state.jsx'
import { Chip, Card, CheckRow, Pill } from './atoms.jsx'

// ── Compact sources summary card ──────────────────────────────────────────────
function SourceSummaryCard() {
  const { runs, selectedRuns, backendConnected, runsError, setRunSelectorOpen } = useAppState();

  const totalImages   = selectedRuns.reduce((a, r) => a + r.image_count, 0);
  const hasAnnotated  = selectedRuns.some(r => r.annotation_present);
  const annRunCount   = selectedRuns.filter(r => r.annotation_present).length;

  return (
    <Card title="Sources" right={
      <span className="text-[10px] text-slate-500">
        {selectedRuns.length}/{runs.length}
      </span>
    }>
      {/* Error / connecting states */}
      {runsError && (
        <div className="mb-3 px-2 py-1.5 rounded bg-red-950/40 border border-red-900/50 text-[10px] text-red-400">
          {runsError}
        </div>
      )}
      {!backendConnected && !runsError && (
        <div className="mb-3 px-2 py-1.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-500">
          Connecting to backend…
        </div>
      )}

      {/* Select Runs button */}
      <button
        onClick={() => setRunSelectorOpen(true)}
        className="w-full flex items-center justify-center gap-2 py-2 rounded border border-slate-700 hover:border-cyan-700 hover:bg-cyan-950/20 text-[11px] text-slate-400 hover:text-cyan-300 transition-colors group"
      >
        <svg className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
        Select Runs
      </button>

      {/* Selection summary */}
      {selectedRuns.length > 0 ? (
        <div className="mt-3 space-y-2">
          {/* Stats grid */}
          <div className="grid grid-cols-2 gap-1.5">
            <div className="bg-slate-900 border border-slate-800 rounded px-2.5 py-2">
              <div className="text-[16px] font-semibold tabular-nums text-slate-100 leading-none">{selectedRuns.length}</div>
              <div className="text-[9px] uppercase tracking-wider text-slate-600 mt-1">runs merged</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded px-2.5 py-2">
              <div className="text-[16px] font-semibold tabular-nums text-slate-100 leading-none">{totalImages}</div>
              <div className="text-[9px] uppercase tracking-wider text-slate-600 mt-1">images</div>
            </div>
          </div>
          {hasAnnotated && (
            <div className="flex items-center gap-1.5 text-[10px] text-emerald-400">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,.7)]" />
              {annRunCount} run{annRunCount !== 1 ? 's' : ''} annotated
            </div>
          )}

          {/* Selected run ID chips */}
          <div className="flex flex-wrap gap-1 pt-0.5">
            {selectedRuns.map(r => (
              <span key={r.run_id}
                className="inline-flex items-center text-[9px] font-mono px-1.5 py-0.5 rounded bg-cyan-950/30 border border-cyan-900/50 text-cyan-400 leading-none">
                {r.run_id}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-3 text-[11px] text-slate-600 leading-snug">
          No runs selected. Open the selector to merge capture runs into this release.
        </p>
      )}
    </Card>
  );
}

// ── Artifacts card ────────────────────────────────────────────────────────────
function ArtifactsCard() {
  const { artifacts, toggleArtifact } = useAppState();
  const a = artifacts;
  const rows = [
    { id: 'raw_images',   name: 'Raw images',         meta: 'present' },
    { id: 'resized',      name: 'Resized images',      meta: 'derived' },
    { id: 'crops',        name: 'Cropped ROI',         meta: 'derived' },
    { id: 'overlays',     name: 'Overlays',            meta: 'derived · recommended' },
    { id: 'ann_sam',      name: 'SAM JSON',            meta: 'present · accepted only' },
    { id: 'ann_coco',     name: 'COCO JSON',           meta: 'derived' },
    { id: 'calibration',  name: 'Calibration',         meta: 'present' },
    { id: 'session_meta', name: 'Session metadata',    meta: 'sanitized' },
    { id: 'readme',       name: 'README.md',           meta: 'auto-generated' },
    { id: 'manifest',     name: 'manifest.json',       meta: 'auto-generated' },
    { id: 'checksums',    name: 'checksums.sha256',    meta: 'optional' },
  ];
  return (
    <Card title="Artifacts">
      <div>
        {rows.map(r => (
          <CheckRow key={r.id} checked={a[r.id]} onChange={() => toggleArtifact(r.id)}>
            <span className="flex-1 min-w-0">
              <span className="text-slate-200 text-[12px]">{r.name}</span>
              <span className="text-slate-600 text-[10px] ml-2">{r.meta}</span>
            </span>
          </CheckRow>
        ))}
      </div>
    </Card>
  );
}

// ── Filters card ──────────────────────────────────────────────────────────────
function FiltersCard() {
  const {
    statusFilter, setStatusFilter,
    lightFilter, setLightFilter,
    poseFilter, setPoseFilter,
    toggleInSet, LIGHTS, POSES, images,
  } = useAppState();

  const statuses = [
    { k: 'accepted', tone: 'green' },
    { k: 'all',      tone: 'cyan' },
  ];

  return (
    <Card title="Filter" right={<span className="text-[10px] text-slate-500">{images.length} matched</span>}>
      <div className="space-y-2.5">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-600 mb-1.5">Status</div>
          <div className="flex flex-wrap gap-1">
            {statuses.map(s => (
              <Pill key={s.k} active={statusFilter === s.k} onClick={() => setStatusFilter(s.k)} tone={s.tone}>
                {s.k}
              </Pill>
            ))}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-600 mb-1.5 flex items-center justify-between">
            <span>Lighting</span>
            {lightFilter.size > 0 && (
              <button onClick={() => setLightFilter(new Set())} className="text-slate-500 hover:text-slate-300 normal-case tracking-normal">clear</button>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {LIGHTS.map(l => (
              <Pill key={l.key} active={lightFilter.has(l.key)} onClick={() => toggleInSet(lightFilter, setLightFilter, l.key)} tone="slate">
                {l.key}
              </Pill>
            ))}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-600 mb-1.5 flex items-center justify-between">
            <span>Pose</span>
            {poseFilter.size > 0 && (
              <button onClick={() => setPoseFilter(new Set())} className="text-slate-500 hover:text-slate-300 normal-case tracking-normal">clear</button>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {POSES.map(p => (
              <Pill key={p} active={poseFilter.has(p)} onClick={() => toggleInSet(poseFilter, setPoseFilter, p)} tone="slate">
                p{p}
              </Pill>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

// ── Privacy card ──────────────────────────────────────────────────────────────
function PrivacyCard() {
  const { anonymize, setAnonymize } = useAppState();
  const toggle = (k) => setAnonymize(a => ({ ...a, [k]: !a[k] }));
  const rows = [
    ['strip_timestamps',       'Strip timestamps',        'no capture/review dates'],
    ['strip_exif',             'Strip EXIF',              'camera, time, device'],
    ['strip_capture_duration', 'Strip capture duration',  'hide how long it took'],
    ['strip_rig_ids',          'Strip rig identifiers',   'no internal hardware IDs'],
    ['randomize_filenames',    'Randomize filenames',     'no sequential hints'],
  ];
  return (
    <Card title="Privacy" right={
      <Chip tone={anonymize.strip_timestamps ? 'green' : 'amber'}>
        {anonymize.strip_timestamps ? 'safe' : 'review'}
      </Chip>
    }>
      <p className="text-[11px] text-slate-500 mb-2 leading-snug">
        Prevent leaking how/when the dataset was captured and annotated.
      </p>
      <div>
        {rows.map(([k, label, hint]) => (
          <CheckRow key={k} checked={anonymize[k]} onChange={() => toggle(k)}>
            <span className="flex-1 min-w-0">
              <span className="text-slate-200 text-[12px]">{label}</span>
              <span className="text-slate-600 text-[10px] ml-2">{hint}</span>
            </span>
          </CheckRow>
        ))}
      </div>
    </Card>
  );
}

// ── Full-width Sources tab (replaces the sidebar in workspace tabs) ───────────
function SourcesTab() {
  return (
    <div className="flex-1 overflow-y-auto no-scrollbar p-5 min-h-0">
      <div className="max-w-[1100px] mx-auto grid grid-cols-3 gap-5">
        {/* Col 1: run selector */}
        <div className="space-y-4">
          <SourceSummaryCard />
        </div>
        {/* Col 2: filters */}
        <div className="space-y-4">
          <FiltersCard />
        </div>
        {/* Col 3: privacy */}
        <div className="space-y-4">
          <PrivacyCard />
        </div>
      </div>
    </div>
  );
}

// ── Full-width Artifacts tab ──────────────────────────────────────────────────
function ArtifactsTab() {
  const { artifacts } = useAppState();
  return (
    <div className="flex-1 overflow-y-auto no-scrollbar p-5 min-h-0">
      <div className="max-w-[1100px] mx-auto grid grid-cols-3 gap-5">
        {/* Col 1: artifact checklist */}
        <div>
          <ArtifactsCard />
        </div>
        {/* Col 2: derived vs present info */}
        <div className="space-y-3 text-[12px] text-slate-400">
          <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-3">What each artifact means</div>
          {[
            ['Raw images',      'present',          'Original JPEGs straight from the capture rig. Always available.'],
            ['Resized images',  'derived at build',  'Generated during build by downscaling raw images to the configured longest-edge target.'],
            ['Cropped ROI',     'derived at build',  'Object crops extracted from each image using the SAM annotation crop_roi bounding box.'],
            ['Overlays',        'derived · present', 'Pre-rendered overlay JPEGs already exist in the run folder. Copied as-is.'],
            ['SAM JSON',        'present',           'Segmentation annotations from SAM3. One .sam3.json per annotated image.'],
            ['COCO JSON',       'derived at build',  'Converted from SAM annotations into COCO instance format during build.'],
            ['Calibration',     'present',           'Camera intrinsics / extrinsics files if the run included calibration capture.'],
            ['Session metadata','sanitized',         'Capture session JSON with private fields (timestamps, rig IDs) stripped.'],
            ['README.md',       'auto-generated',    'Human-readable dataset description generated from current release config.'],
            ['manifest.json',   'auto-generated',    'Machine-readable release summary used by downstream tooling.'],
            ['checksums.sha256','optional',          'SHA-256 digests for every file in the package for integrity verification.'],
          ].map(([name, badge, desc]) => (
            <div key={name} className="flex gap-3 py-1.5 border-b border-slate-900">
              <div className="w-36 shrink-0">
                <div className="text-slate-200 text-[12px]">{name}</div>
                <div className="text-[10px] text-slate-600 mt-0.5">{badge}</div>
              </div>
              <div className="text-slate-500 text-[11px] leading-relaxed">{desc}</div>
            </div>
          ))}
        </div>
        {/* Col 3: currently selected summary */}
        <div>
          <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-3">Selected for this release</div>
          <div className="space-y-1">
            {Object.entries(artifacts).filter(([,v]) => v).map(([k]) => (
              <div key={k} className="flex items-center gap-2 text-[12px] text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                {k}
              </div>
            ))}
            {Object.entries(artifacts).filter(([,v]) => !v).map(([k]) => (
              <div key={k} className="flex items-center gap-2 text-[12px] text-slate-700">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-800 shrink-0" />
                {k}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export { SourcesTab, ArtifactsTab };
