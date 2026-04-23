import React from 'react'
import { useAppState } from './state.jsx'
import { Dot, Chip, Card, CheckRow, Segmented, Pill, Thumb, PreviewStage } from './atoms.jsx'

// ============================================================
// Data Card tab — dataset landing page
// ============================================================

// ── RS-DC-14 — Display-first editable block ─────────────────────────────────
// Default = polished text display with hover-reveal pencil.
// Clicking pencil enters per-block edit mode; blur or ✓ saves; ✕ cancels.
// onMouseDown+preventDefault on action buttons prevents textarea blur from
// firing before the click handler runs.
function EditableBlock({ value, onChange, rows = 4, displayClass = 'text-slate-300', placeholder = 'Click ✏ to add content…' }) {
  const [editing, setEditing] = React.useState(false);
  const [draft,   setDraft]   = React.useState(value);

  const startEdit = () => { setDraft(value); setEditing(true); };
  const save      = () => { onChange(draft); setEditing(false); };
  const cancel    = () => { setDraft(value); setEditing(false); };

  if (editing) {
    return (
      <div className="relative">
        <textarea
          autoFocus
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={save}
          rows={rows}
          className={`w-full bg-slate-950 border border-cyan-700 rounded px-3 py-2 text-[12.5px] leading-relaxed focus:outline-none resize-none text-slate-200`}
        />
        <div className="absolute top-1.5 right-1.5 flex gap-1">
          <button onMouseDown={e => { e.preventDefault(); save(); }}
            className="w-5 h-5 rounded bg-cyan-900/60 hover:bg-cyan-800 text-cyan-300 text-[10px] flex items-center justify-center leading-none" title="Save">✓</button>
          <button onMouseDown={e => { e.preventDefault(); cancel(); }}
            className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 text-[10px] flex items-center justify-center leading-none" title="Cancel">✕</button>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative">
      <div className={`text-[12.5px] leading-relaxed whitespace-pre-wrap pr-8 min-h-[2rem] ${displayClass}`}>
        {value || <span className="text-slate-600 italic text-[12px]">{placeholder}</span>}
      </div>
      <button onClick={startEdit}
        className="absolute top-0 right-0 w-6 h-6 rounded opacity-0 group-hover:opacity-100 bg-slate-800/80 hover:bg-slate-700 text-slate-500 hover:text-slate-300 text-[11px] flex items-center justify-center transition-opacity"
        title="Edit">✏</button>
    </div>
  );
}

// Single-line variant for Citation
function EditableLine({ value, onChange, displayClass = 'text-slate-200 font-mono text-[12px]', placeholder = 'Click ✏ to add citation…' }) {
  const [editing, setEditing] = React.useState(false);
  const [draft,   setDraft]   = React.useState(value);

  const startEdit = () => { setDraft(value); setEditing(true); };
  const save      = () => { onChange(draft); setEditing(false); };
  const cancel    = () => { setDraft(value); setEditing(false); };

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <input
          autoFocus
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={save}
          onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') cancel(); }}
          className="flex-1 bg-slate-950 border border-cyan-700 rounded px-3 py-1.5 text-[12px] font-mono text-slate-200 focus:outline-none"
        />
        <button onMouseDown={e => { e.preventDefault(); save(); }}
          className="w-5 h-5 rounded bg-cyan-900/60 hover:bg-cyan-800 text-cyan-300 text-[10px] flex items-center justify-center" title="Save">✓</button>
        <button onMouseDown={e => { e.preventDefault(); cancel(); }}
          className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 text-[10px] flex items-center justify-center" title="Cancel">✕</button>
      </div>
    );
  }

  return (
    <div className="group relative flex items-center gap-2 min-h-[1.75rem]">
      <div className={`flex-1 pr-7 ${displayClass}`}>
        {value || <span className="text-slate-600 italic text-[11px]">{placeholder}</span>}
      </div>
      <button onClick={startEdit}
        className="shrink-0 w-6 h-6 rounded opacity-0 group-hover:opacity-100 bg-slate-800/80 hover:bg-slate-700 text-slate-500 hover:text-slate-300 text-[11px] flex items-center justify-center transition-opacity"
        title="Edit">✏</button>
    </div>
  );
}

// Task label map shared by hero badges and picker
const TASK_LABELS = {
  classification: 'Classification', detection: 'Detection',
  segmentation: 'Segmentation', keypoint: 'Keypoint / pose',
  pose_6dof: '6DoF pose', ocr: 'OCR',
};

// RS-DC-2 — Hero / identity block
function DataCardCover() {
  const s = useAppState();
  const [pickerOpen, setPickerOpen] = React.useState(false);

  const licenseTone = s.licenseTier === 'open' ? 'green' : s.licenseTier === 'research' ? 'blue' : 'amber';

  // Display priority:
  //   1. coverSrc — object_reference URL (auto from first selected run) or user-picked src_url
  //   2. coverImageId — fallback to IMAGES array (mock / no-backend mode)
  const fallbackImg = s.IMAGES.find(i => i.id === s.coverImageId) || s.IMAGES[0];

  // Picker images: prefer real images (have src_url), fall back to mock IMAGES
  const pickerImages = s.images?.length ? s.images.slice(0, 24) : s.IMAGES.slice(0, 24);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded overflow-hidden">
      <div className="flex">
        {/* Cover image */}
        <div className="w-[280px] shrink-0 aspect-[4/3] border-r border-slate-800 bg-slate-950 overflow-hidden relative">
          {s.coverSrc ? (
            <img
              src={s.coverSrc}
              alt="dataset cover"
              className="absolute inset-0 w-full h-full object-cover"
              onError={() => s.setCoverSrc(null)}
            />
          ) : (
            <Thumb img={fallbackImg} size="lg" overlay={false} />
          )}
        </div>

        {/* Identity */}
        <div className="flex-1 p-5 flex flex-col min-w-0">
          <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-2">Dataset</div>

          {/* Editable title */}
          <input
            value={s.pkgName}
            onChange={e => s.setPkgName(e.target.value)}
            className="bg-transparent text-slate-100 text-2xl font-bold tracking-tight focus:outline-none focus:bg-slate-950 rounded px-1 -mx-1 w-full"
          />

          {/* Editable subtitle */}
          <textarea
            value={s.pkgSubtitle}
            onChange={e => s.setPkgSubtitle(e.target.value)}
            rows={2}
            className="mt-1 bg-transparent text-slate-400 text-[13px] focus:outline-none focus:bg-slate-950 rounded px-1 -mx-1 resize-none w-full"
          />

          {/* Task type badges (RS-DC-2) */}
          {s.taskTypes.size > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {[...s.taskTypes].map(t => (
                <Chip key={t} tone="cyan">{TASK_LABELS[t] ?? t}</Chip>
              ))}
            </div>
          )}

          {/* Version row with license badge (RS-DC-2) */}
          <div className="mt-auto pt-3 flex items-center gap-2 flex-wrap text-[11px]">
            <span className="text-slate-500">v</span>
            <span className="text-cyan-300 font-mono">{s.pkgVersion}</span>
            <Chip tone={licenseTone}>{s.currentTier?.visibility ?? s.licenseTier}</Chip>
            <span className="text-slate-700">·</span>
            <span className="text-slate-500">by</span>
            <span className="text-slate-200 truncate">{s.pkgLabel}</span>
            <button
              onClick={() => setPickerOpen(v => !v)}
              className="ml-auto text-[10px] text-cyan-400 hover:text-cyan-300 uppercase tracking-wider shrink-0"
            >
              {pickerOpen ? 'Close picker' : 'Change cover'}
            </button>
          </div>
        </div>
      </div>

      {/* Cover picker — shows real release images when available */}
      {pickerOpen && (
        <div className="border-t border-slate-800 p-3 bg-slate-950">
          <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-2">
            Pick cover image · {pickerImages.length} images
          </div>
          <div className="grid grid-cols-12 gap-1.5">
            {pickerImages.map(img => (
              <div
                key={img.id}
                onClick={() => {
                  // Use real src_url if present, otherwise fall back to coverImageId
                  if (img.src_url) {
                    s.setCoverSrc(img.src_url);
                  } else {
                    s.setCoverSrc(null);
                    s.setCoverImageId(img.id);
                  }
                  setPickerOpen(false);
                }}
              >
                <Thumb img={img} size="xs" selected={img.src_url ? img.src_url === s.coverSrc : img.id === s.coverImageId} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DataCardField({ label, children }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1.5">{label}</div>
      {children}
    </div>
  );
}

function TagEditor() {
  const s = useAppState();
  const [draft, setDraft] = React.useState('');
  const add = () => { const v = draft.trim(); if (v && !s.tags.includes(v)) { s.setTags([...s.tags, v]); setDraft(''); } };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {s.tags.map(t => (
        <span key={t} className="group inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border border-slate-700 bg-slate-900 text-slate-200">
          {t}
          <button onClick={() => s.setTags(s.tags.filter(x => x !== t))} className="text-slate-600 hover:text-rose-400 text-[13px] leading-none">×</button>
        </span>
      ))}
      <input
        value={draft} onChange={e => setDraft(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
        placeholder="+ tag"
        className="text-[11px] px-2 py-0.5 rounded-full border border-dashed border-slate-700 bg-transparent text-slate-400 placeholder:text-slate-600 focus:outline-none focus:border-cyan-700 w-20"
      />
    </div>
  );
}

// RS-DC-8 — Task types with primary / secondary hierarchy
const TASK_PRIMARY   = ['classification', 'segmentation', 'detection'];
const TASK_SECONDARY = ['keypoint', 'pose_6dof', 'ocr'];

function TaskTypePicker() {
  const s = useAppState();
  const toggle = k => s.toggleInSet(s.taskTypes, s.setTaskTypes, k);
  return (
    <div className="space-y-2.5">
      {/* Primary — full visual weight */}
      <div>
        <div className="text-[9px] uppercase tracking-widest text-slate-600 mb-1.5">Primary</div>
        <div className="flex flex-wrap gap-1.5">
          {TASK_PRIMARY.map(k => (
            <Pill key={k} active={s.taskTypes.has(k)} tone="cyan" onClick={() => toggle(k)}>
              {TASK_LABELS[k]}
            </Pill>
          ))}
        </div>
      </div>
      {/* Secondary — muted weight */}
      <div>
        <div className="text-[9px] uppercase tracking-widest text-slate-600 mb-1.5">Secondary</div>
        <div className="flex flex-wrap gap-1.5">
          {TASK_SECONDARY.map(k => (
            <button
              key={k}
              onClick={() => toggle(k)}
              className={`text-[11px] px-2 py-[3px] rounded border transition-colors ${
                s.taskTypes.has(k)
                  ? 'bg-slate-700 text-slate-100 border-slate-600'
                  : 'bg-slate-900/40 text-slate-600 border-slate-800 hover:text-slate-400 hover:border-slate-700'
              }`}
            >
              {TASK_LABELS[k]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// RS-DC-7 — License tier picker with privacy_note + stronger hierarchy
function LicenseTierPicker() {
  const s = useAppState();
  return (
    <div className="space-y-2">
      {s.LICENSE_TIERS.map(t => {
        const active = s.licenseTier === t.id;
        const tone = t.id === 'open' ? 'emerald' : t.id === 'research' ? 'sky' : 'amber';
        const cardCls = {
          emerald: active ? 'border-emerald-500 bg-emerald-950/30' : 'border-slate-800 hover:border-emerald-900/60',
          sky:     active ? 'border-sky-500 bg-sky-950/30'         : 'border-slate-800 hover:border-sky-900/60',
          amber:   active ? 'border-amber-500 bg-amber-950/30'     : 'border-slate-800 hover:border-amber-900/60',
        }[tone];
        const nameCls = {
          emerald: active ? 'text-emerald-300' : 'text-slate-400',
          sky:     active ? 'text-sky-300'     : 'text-slate-400',
          amber:   active ? 'text-amber-300'   : 'text-slate-400',
        }[tone];
        const visChip = {
          emerald: active ? 'green' : 'slate',
          sky:     active ? 'blue'  : 'slate',
          amber:   active ? 'amber' : 'slate',
        }[tone];
        return (
          <button key={t.id}
            onClick={() => { s.setLicenseTier(t.id); s.applyTierPrivacyDefaults(t.id); }}
            className={`w-full text-left rounded border p-3 transition-colors ${cardCls}`}
          >
            {/* Header row: name + visibility badge */}
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[12px] font-bold uppercase tracking-wider ${nameCls}`}>{t.label}</span>
              <Chip tone={visChip}>{t.visibility}</Chip>
            </div>

            {/* SPDX */}
            <div className={`mt-1 text-[10px] font-mono ${active ? 'text-slate-300' : 'text-slate-600'}`}>{t.spdx}</div>

            {/* Description */}
            <div className={`mt-1.5 text-[11px] leading-snug ${active ? 'text-slate-300' : 'text-slate-600'}`}>
              {t.description}
            </div>

            {/* Privacy note — only for selected tier (RS-DC-7) */}
            {active && t.privacy_note && (
              <div className={`mt-2 pt-2 border-t text-[10.5px] leading-snug text-slate-400 ${
                tone === 'emerald' ? 'border-emerald-900/50' :
                tone === 'sky'     ? 'border-sky-900/50'     : 'border-amber-900/50'
              }`}>
                {t.privacy_note}
              </div>
            )}

            {/* Commercial customer-only indicator */}
            {t.id === 'commercial' && active && (
              <div className="mt-1.5 text-[10px] text-amber-400/80 font-medium">
                Customer-only delivery · per-customer EULA required
              </div>
            )}
          </button>
        );
      })}
      <div className="text-[10px] text-slate-600 leading-snug pt-0.5">
        Changing tier resets privacy defaults.
      </div>
    </div>
  );
}

// RS-DC-5 — Styled Intended Use / Out of Scope pair (RS-DC-14: display-first)
function IntentScopePair() {
  const s = useAppState();
  return (
    <div className="grid grid-cols-2 gap-3">
      {/* Intended Use — emerald / positive */}
      <div className="rounded border border-emerald-900/50 bg-emerald-950/20 overflow-hidden">
        <div className="px-3 py-2 border-b border-emerald-900/40 flex items-center gap-2">
          <span className="text-emerald-400 text-[12px] leading-none">✓</span>
          <h3 className="text-[11px] uppercase tracking-[0.15em] text-emerald-600">Intended Use</h3>
        </div>
        <div className="p-3">
          <EditableBlock
            value={s.intendedUse} onChange={s.setIntendedUse}
            rows={4} displayClass="text-emerald-200/90 text-[12px]"
            placeholder="Describe supported use cases…"
          />
        </div>
      </div>

      {/* Out of Scope — amber / caution */}
      <div className="rounded border border-amber-900/50 bg-amber-950/20 overflow-hidden">
        <div className="px-3 py-2 border-b border-amber-900/40 flex items-center gap-2">
          <span className="text-amber-400 text-[12px] leading-none">⚠</span>
          <h3 className="text-[11px] uppercase tracking-[0.15em] text-amber-600">Out of Scope</h3>
        </div>
        <div className="p-3">
          <EditableBlock
            value={s.outOfScope} onChange={s.setOutOfScope}
            rows={4} displayClass="text-amber-200/80 text-[12px]"
            placeholder="Describe limitations and misuse warnings…"
          />
        </div>
      </div>
    </div>
  );
}

// RS-DC-6 — Citation card: display-first + copy buttons
function CitationCard() {
  const s = useAppState();
  const [copiedPlain, setCopiedPlain] = React.useState(false);
  const [copiedBibtex, setCopiedBibtex] = React.useState(false);

  const bibtex = `@misc{${s.pkgName.replace(/[^a-z0-9]/gi,'_').toLowerCase()}_${s.pkgVersion.toLowerCase()},
  title        = {${s.pkgName}},
  author       = {${s.pkgLabel}},
  howpublished = {${s.currentTier?.visibility || 'controlled'} dataset, ${s.currentTier?.spdx}},
  version      = {${s.pkgVersion}},
  year         = {—}
}`;

  const copy = (text, setFlag) => {
    navigator.clipboard.writeText(text).then(() => {
      setFlag(true);
      setTimeout(() => setFlag(false), 1800);
    }).catch(() => {});
  };

  return (
    <Card title="Citation">
      <p className="text-[10.5px] text-slate-500 mb-3">
        Use this citation in papers, evaluations, and reports.
      </p>

      {/* Plain citation — display-first + copy */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] uppercase tracking-wider text-slate-500">Plain</span>
          <button
            onClick={() => copy(s.citation, setCopiedPlain)}
            className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${
              copiedPlain
                ? 'border-emerald-700 bg-emerald-950/40 text-emerald-400'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-600'
            }`}
          >
            {copiedPlain ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <EditableLine value={s.citation} onChange={s.setCitation} placeholder="Add a plain-text citation…" />
      </div>

      {/* BibTeX — display + copy */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] uppercase tracking-wider text-slate-500">BibTeX</span>
          <button
            onClick={() => copy(bibtex, setCopiedBibtex)}
            className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${
              copiedBibtex
                ? 'border-emerald-700 bg-emerald-950/40 text-emerald-400'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-600'
            }`}
          >
            {copiedBibtex ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <pre className="bg-slate-950 border border-slate-800 rounded p-3 text-[11px] text-slate-300 overflow-x-auto">{bibtex}</pre>
      </div>
    </Card>
  );
}

// RS-DC-11 — Dynamic usability score tied to release artifacts
function UsabilityCard() {
  const s = useAppState();
  const hasAnnotations = s.artifacts.ann_sam || s.artifacts.ann_coco || s.artifacts.ann_yolo;
  const splitOk = (s.splits.train + s.splits.val + s.splits.test) === 100;

  const items = [
    { label: 'Cover image',    ok: !!s.coverImageId },
    { label: 'README',         ok: s.artifacts.readme },
    { label: 'Citation',       ok: s.citation.trim().length > 0 },
    { label: 'License',        ok: !!s.licenseTier },
    { label: 'Class manifest', ok: s.artifacts.classes_file },
    { label: 'Checksums',      ok: s.artifacts.checksums },
    { label: 'Annotations',    ok: hasAnnotations },
    { label: 'Split structure',ok: splitOk },
  ];

  const passed  = items.filter(i => i.ok).length;
  const score   = (passed / items.length * 10).toFixed(1);
  const scoreTone = passed >= 7 ? 'text-emerald-300' : passed >= 5 ? 'text-amber-300' : 'text-rose-300';

  return (
    <Card title="Usability">
      <div className="flex items-baseline gap-2 mb-2">
        <span className={`text-[28px] tabular-nums font-bold ${scoreTone}`}>{score}</span>
        <span className="text-[11px] text-slate-500">/ 10 · {passed}/{items.length} checks</span>
      </div>
      <div className="text-[10.5px] space-y-0.5">
        {items.map(({ label, ok }) => (
          <div key={label} className="flex items-center gap-1.5">
            <Dot tone={ok ? 'green' : 'slate'} />
            <span className={ok ? 'text-slate-400' : 'text-slate-600'}>{label}</span>
            {ok
              ? <span className="ml-auto text-emerald-600 text-[9px] uppercase tracking-wider">✓</span>
              : <span className="ml-auto text-slate-700 text-[9px] uppercase tracking-wider">—</span>
            }
          </div>
        ))}
      </div>
    </Card>
  );
}

function DataCardTab() {
  const s = useAppState();
  // RS-DC-1 — layout: hero → stats → [2/3 content | 1/3 rail]
  return (
    <div className="flex-1 overflow-y-auto min-h-0">
      <div className="max-w-[980px] mx-auto p-5 space-y-5">

        {/* ── Hero (RS-DC-2) ── */}
        <DataCardCover />

        {/* ── Quick stats row (RS-DC-3 / RS-DC-12: driven by actual selection) ── */}
        <div className="grid grid-cols-6 gap-3">
          {[
            ['Images',      s.counts.images.toLocaleString(), 'emerald'],
            ['Classes',     s.CLASSES.length,                 'cyan'],
            ['Variants',    s.activeVariants.length,          'sky'],
            ['Runs merged', s.selectedRuns.length,            'slate'],
            ['Est. size',   `${s.sizeEst.total.toFixed(0)} MB`, 'slate'],
            ['License',     s.currentTier?.spdx || '—',
              s.licenseTier === 'open' ? 'emerald' : s.licenseTier === 'research' ? 'sky' : 'amber'],
          ].map(([k, v, tone]) => (
            <div key={k} className="bg-slate-900 border border-slate-800 rounded p-3">
              <div className="text-[10px] uppercase tracking-widest text-slate-500 truncate">{k}</div>
              <div className={`mt-1 text-[15px] tabular-nums font-semibold truncate ${
                tone === 'emerald' ? 'text-emerald-300' :
                tone === 'sky'     ? 'text-sky-300'     :
                tone === 'amber'   ? 'text-amber-300'   :
                tone === 'cyan'    ? 'text-cyan-300'    : 'text-slate-200'
              }`}>{v}</div>
            </div>
          ))}
        </div>

        {/* ── Main content columns ── */}
        <div className="grid grid-cols-3 gap-4">

          {/* Left — 2/3: narrative content */}
          <div className="col-span-2 space-y-4">
            <Card title="About">
              <EditableBlock
                value={s.pkgDescription} onChange={s.setPkgDescription}
                rows={4} displayClass="text-slate-200"
                placeholder="Describe the dataset purpose and contents…"
              />
            </Card>

            {/* RS-DC-4 — public-facing provenance framing */}
            <Card
              title="Capture & Provenance"
              right={<span className="text-[9px] uppercase tracking-wider text-slate-600">public-facing</span>}
            >
              <EditableBlock
                value={s.provenance} onChange={s.setProvenance}
                rows={3} displayClass="text-slate-300"
                placeholder="e.g. Controlled turntable capture · multiple lighting conditions · accepted and reviewed images only"
              />
              <p className="mt-2 text-[10px] text-slate-600 leading-snug">
                Describe the collection environment and methodology in terms useful to dataset consumers.
                Avoid internal rig identifiers or operator-level detail.
              </p>
            </Card>

            {/* RS-DC-5 — Intended Use / Out of Scope semantic pair */}
            <IntentScopePair />

            <CitationCard />
          </div>

          {/* Right — 1/3: trust / metadata rail */}
          <div className="space-y-4">
            {/* RS-DC-7 — License tier with privacy_note */}
            <Card title="License Tier">
              <LicenseTierPicker />
            </Card>

            <Card title="Task Types">
              <TaskTypePicker />
            </Card>

            <Card title="Tags">
              <TagEditor />
            </Card>

            <Card title="Update Cadence">
              {/* RS-DC-10 — helper text changes with selection */}
              {(() => {
                const notes = {
                  'One-time':   'Single release. No planned updates.',
                  'Monthly':    'Planned periodic refresh approximately once per month.',
                  'Quarterly':  'Planned refresh approximately once per quarter.',
                  'Continuous': 'Rolling updates as new approved data becomes available.',
                };
                return (
                  <div className="space-y-2">
                    <Segmented options={['One-time', 'Monthly', 'Quarterly', 'Continuous']} value={s.updateCadence} onChange={s.setUpdateCadence} size="xs" />
                    <p className="text-[10.5px] text-slate-500 leading-snug">{notes[s.updateCadence]}</p>
                  </div>
                );
              })()}
            </Card>

            {/* RS-DC-11 — Dynamic usability score */}
            <UsabilityCard />
          </div>
        </div>

      </div>
    </div>
  );
}

// ============================================================
// Classes tab — per-class sample grid (9 per class) + manifest
// ============================================================

function ClassCard({ cls, splits }) {
  const s = useAppState();
  // pick 9 images for this class (stable)
  const samples = React.useMemo(() => {
    const pool = s.IMAGES.filter(i => i.class_id === cls.id);
    if (pool.length >= 9) return pool.slice(0, 9);
    // pad with class-tinted synthetic items
    const pad = Array.from({ length: 9 - pool.length }, (_, k) => ({
      id: `${cls.id}_sample_${k}`, hue: cls.hue, intensity: 0.5 + ((k%3)*0.15), light: 'W-70%', pose: String(k).padStart(3,'0')
    }));
    return [...pool, ...pad].slice(0, 9);
  }, [cls.id, cls.hue, s.IMAGES]);

  const total = cls.count;
  const train = Math.round(total * splits.train / 100);
  const val = Math.round(total * splits.val / 100);
  const test = total - train - val;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded overflow-hidden">
      <div className="px-3 py-2 border-b border-slate-800 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full" style={{ background: `hsl(${cls.hue} 75% 55%)` }} />
        <div className="flex-1 min-w-0">
          <div className="text-[12px] text-slate-100 truncate">{cls.label}</div>
          <div className="text-[10px] text-slate-500 font-mono truncate">{cls.id}</div>
        </div>
        <span className="text-[11px] text-slate-400 tabular-nums">{total}</span>
      </div>
      <div className="p-2 grid grid-cols-3 gap-1">
        {samples.map((img, i) => (
          <div key={i} className="aspect-square">
            <Thumb img={img} size="sm" overlay={false} />
          </div>
        ))}
      </div>
      <div className="px-3 py-1.5 border-t border-slate-800 flex items-center gap-3 text-[10px]">
        <span className="flex items-center gap-1"><Dot tone="green" /><span className="text-slate-400">train</span><span className="text-emerald-300 tabular-nums">{train}</span></span>
        <span className="flex items-center gap-1"><Dot tone="blue" /><span className="text-slate-400">val</span><span className="text-sky-300 tabular-nums">{val}</span></span>
        <span className="flex items-center gap-1"><Dot tone="amber" /><span className="text-slate-400">test</span><span className="text-amber-300 tabular-nums">{test}</span></span>
      </div>
    </div>
  );
}

function ClassesTab() {
  const s = useAppState();
  const [layout, setLayout] = React.useState('grid'); // grid | table
  const [splitsDraft, setSplitsDraft] = React.useState(s.splits);
  React.useEffect(() => setSplitsDraft(s.splits), [s.splits]);

  const sum = splitsDraft.train + splitsDraft.val + splitsDraft.test;

  return (
    <div className="flex-1 overflow-y-auto min-h-0">
      <div className="max-w-[1200px] mx-auto p-5 space-y-5">
        <div className="flex items-center gap-3">
          <h2 className="text-slate-100 text-[15px] font-bold">Classes</h2>
          <span className="text-[11px] text-slate-500">{s.CLASSES.length} classes · {s.CLASSES.reduce((a, c) => a + c.count, 0)} labeled instances</span>
          <div className="ml-auto"><Segmented options={[{value:'grid',label:'Grid'},{value:'table',label:'Table'}]} value={layout} onChange={setLayout} size="xs" /></div>
        </div>

        <Card title="Train / Val / Test Split" right={<span className={`text-[10px] ${sum===100?'text-emerald-400':'text-amber-400'}`}>sum: {sum}%</span>}>
          <div className="grid grid-cols-4 gap-3 items-end">
            {['train','val','test'].map(k => (
              <div key={k}>
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1 flex justify-between">
                  <span>{k}</span>
                  <span className={k==='train'?'text-emerald-300':k==='val'?'text-sky-300':'text-amber-300'}>{splitsDraft[k]}%</span>
                </div>
                <input type="range" min="0" max="100" value={splitsDraft[k]}
                  onChange={e => setSplitsDraft(d => ({ ...d, [k]: +e.target.value }))}
                  onMouseUp={() => s.setSplits(splitsDraft)}
                  className={`w-full ${k==='train'?'accent-emerald-500':k==='val'?'accent-sky-500':'accent-amber-500'}`} />
              </div>
            ))}
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Seed · stratified</div>
              <div className="flex gap-1">
                <input type="number" value={s.splits.seed} onChange={e => s.setSplits({...s.splits, seed: +e.target.value})}
                  className="w-20 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[11.5px] text-slate-200 font-mono" />
                <label className="flex items-center gap-1.5 text-[11px] text-slate-400 px-2 border border-slate-800 rounded cursor-pointer">
                  <input type="checkbox" checked={s.splits.stratified} onChange={e => s.setSplits({...s.splits, stratified: e.target.checked})}
                    className="appearance-none w-3 h-3 rounded-sm border border-slate-600 bg-slate-950 checked:bg-cyan-500 checked:border-cyan-400" />
                  strat.
                </label>
              </div>
            </div>
          </div>
        </Card>

        {layout === 'grid' ? (
          <div className="grid grid-cols-3 gap-3">
            {s.CLASSES.map(c => <ClassCard key={c.id} cls={c} splits={s.splits} />)}
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded overflow-hidden">
            <div className="grid grid-cols-[auto_1fr_auto_auto_auto_auto] gap-x-4 px-3 py-2 border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-500">
              <span>idx</span><span>class</span><span>total</span><span>train</span><span>val</span><span>test</span>
            </div>
            {s.CLASSES.map((c, i) => {
              const tr = Math.round(c.count * s.splits.train / 100);
              const vl = Math.round(c.count * s.splits.val / 100);
              const te = c.count - tr - vl;
              return (
                <div key={c.id} className="grid grid-cols-[auto_1fr_auto_auto_auto_auto] gap-x-4 px-3 py-1.5 border-b border-slate-800/60 last:border-b-0 text-[12px] items-center">
                  <span className="text-slate-600 font-mono text-[10.5px]">{String(i).padStart(2,'0')}</span>
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: `hsl(${c.hue} 75% 55%)` }} />
                    <span className="text-slate-200 truncate">{c.label}</span>
                    <span className="text-slate-600 font-mono text-[10px] truncate">{c.id}</span>
                  </span>
                  <span className="text-slate-200 tabular-nums">{c.count}</span>
                  <span className="text-emerald-300 tabular-nums">{tr}</span>
                  <span className="text-sky-300 tabular-nums">{vl}</span>
                  <span className="text-amber-300 tabular-nums">{te}</span>
                </div>
              );
            })}
          </div>
        )}

        <Card title="classes.txt preview">
          <pre className="text-[11px] font-mono text-slate-300 bg-slate-950 border border-slate-800 rounded p-3 overflow-x-auto leading-relaxed">{s.CLASSES.map((c, i) => `${String(i).padStart(2,'0')}\t${c.id}\t${c.label}\t${c.count}`).join('\n')}</pre>
        </Card>
      </div>
    </div>
  );
}

// ============================================================
// Changelog tab
// ============================================================

function ChangelogTab() {
  const s = useAppState();
  const versions = [...s.changelog].reverse(); // newest first
  return (
    <div className="flex-1 overflow-y-auto min-h-0">
      <div className="max-w-[760px] mx-auto p-5 space-y-4">
        <div className="flex items-center gap-3">
          <h2 className="text-slate-100 text-[15px] font-bold">Changelog</h2>
          <span className="text-[11px] text-slate-500">{s.changelog.length} versions · opaque aliases (no dates)</span>
          <button className="ml-auto text-[11px] px-2.5 py-1 border border-cyan-800 bg-cyan-950/40 text-cyan-300 rounded hover:bg-cyan-900/40">+ New entry</button>
        </div>

        <div className="relative pl-6">
          <div className="absolute left-2 top-2 bottom-2 w-px bg-slate-800" />
          {versions.map((v, i) => {
            const isCurrent = v.version === s.pkgVersion;
            return (
              <div key={v.version} className="relative mb-5">
                <div className={`absolute -left-[18px] top-1 w-3 h-3 rounded-full border-2 ${isCurrent ? 'border-cyan-400 bg-cyan-500 shadow-[0_0_10px_rgba(34,211,238,.6)]' : 'border-slate-600 bg-slate-950'}`} />
                <div className={`bg-slate-900 border rounded p-3 ${isCurrent ? 'border-cyan-800' : 'border-slate-800'}`}>
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-[12px] font-bold ${isCurrent ? 'text-cyan-300' : 'text-slate-300'}`}>{v.version}</span>
                    {isCurrent && <Chip tone="cyan">current</Chip>}
                    <span className="ml-auto text-[10.5px] text-slate-600 uppercase tracking-wider">alias · no date</span>
                  </div>
                  <div className="mt-0.5 text-[13px] text-slate-100">{v.title}</div>
                  <ul className="mt-2 space-y-1 text-[12px] text-slate-400">
                    {v.items.map((it, j) => (
                      <li key={j} className="flex items-start gap-2"><span className="text-slate-700 mt-1">▸</span><span>{it}</span></li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export { DataCardTab, ClassesTab, ChangelogTab };
