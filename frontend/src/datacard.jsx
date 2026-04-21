import React from 'react'
import { useAppState } from './state.jsx'
import { Dot, Chip, Card, CheckRow, Segmented, Pill, Thumb, PreviewStage } from './atoms.jsx'

// ============================================================
// Data Card tab — Kaggle-style structured release documentation
// ============================================================

function DataCardCover() {
  const s = useAppState();
  const coverImg = s.IMAGES.find(i => i.id === s.coverImageId) || s.IMAGES[0];
  const [pickerOpen, setPickerOpen] = React.useState(false);
  return (
    <div className="bg-slate-900 border border-slate-800 rounded overflow-hidden">
      <div className="flex">
        <div className="w-[280px] shrink-0 aspect-[4/3] border-r border-slate-800">
          <Thumb img={coverImg} size="lg" overlay={false} />
        </div>
        <div className="flex-1 p-5 flex flex-col">
          <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-2">Dataset</div>
          <input
            value={s.pkgName}
            onChange={e => s.setPkgName(e.target.value)}
            className="bg-transparent text-slate-100 text-2xl font-bold tracking-tight focus:outline-none focus:bg-slate-950 rounded px-1 -mx-1"
          />
          <textarea
            value={s.pkgSubtitle}
            onChange={e => s.setPkgSubtitle(e.target.value)}
            rows={2}
            className="mt-1 bg-transparent text-slate-400 text-[13px] focus:outline-none focus:bg-slate-950 rounded px-1 -mx-1 resize-none"
          />
          <div className="mt-auto pt-3 flex items-center gap-3 text-[11px]">
            <span className="text-slate-500">Version</span>
            <span className="text-cyan-300 font-mono">{s.pkgVersion}</span>
            <span className="text-slate-700">·</span>
            <span className="text-slate-500">Distributor</span>
            <span className="text-slate-200">{s.pkgLabel}</span>
            <button onClick={() => setPickerOpen(v => !v)} className="ml-auto text-[10px] text-cyan-400 hover:text-cyan-300 uppercase tracking-wider">
              {pickerOpen ? 'Close picker' : 'Change cover'}
            </button>
          </div>
        </div>
      </div>
      {pickerOpen && (
        <div className="border-t border-slate-800 p-3 bg-slate-950">
          <div className="text-[10px] uppercase tracking-widest text-slate-600 mb-2">Pick cover image</div>
          <div className="grid grid-cols-12 gap-1.5">
            {s.IMAGES.slice(0, 24).map(img => (
              <div key={img.id} onClick={() => { s.setCoverImageId(img.id); setPickerOpen(false); }}>
                <Thumb img={img} size="xs" selected={img.id === s.coverImageId} />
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

function TaskTypePicker() {
  const s = useAppState();
  const opts = [
    ['classification', 'Classification'],
    ['detection', 'Detection'],
    ['segmentation', 'Segmentation'],
    ['keypoint', 'Keypoint / pose'],
    ['pose_6dof', '6DoF pose'],
    ['ocr', 'OCR'],
  ];
  return (
    <div className="flex flex-wrap gap-1.5">
      {opts.map(([k, label]) => (
        <Pill key={k} active={s.taskTypes.has(k)} tone="cyan" onClick={() => s.toggleInSet(s.taskTypes, s.setTaskTypes, k)}>
          {label}
        </Pill>
      ))}
    </div>
  );
}

function LicenseTierPicker() {
  const s = useAppState();
  return (
    <div className="grid grid-cols-3 gap-2">
      {s.LICENSE_TIERS.map(t => {
        const active = s.licenseTier === t.id;
        const tone = t.id === 'open' ? 'emerald' : t.id === 'research' ? 'sky' : 'amber';
        const toneMap = {
          emerald: active ? 'border-emerald-500 bg-emerald-950/40' : 'border-slate-800 hover:border-emerald-900',
          sky: active ? 'border-sky-500 bg-sky-950/40' : 'border-slate-800 hover:border-sky-900',
          amber: active ? 'border-amber-500 bg-amber-950/40' : 'border-slate-800 hover:border-amber-900',
        };
        const labelTone = { emerald: 'text-emerald-300', sky: 'text-sky-300', amber: 'text-amber-300' };
        return (
          <button key={t.id}
            onClick={() => { s.setLicenseTier(t.id); s.applyTierPrivacyDefaults(t.id); }}
            className={`text-left rounded border p-2.5 transition-colors ${toneMap[tone]}`}
          >
            <div className="flex items-center gap-2">
              <span className={`text-[11.5px] font-bold uppercase tracking-wider ${active ? labelTone[tone] : 'text-slate-300'}`}>{t.label}</span>
              <span className={`text-[9px] uppercase tracking-wider ml-auto ${active ? 'text-slate-300' : 'text-slate-600'}`}>{t.visibility}</span>
            </div>
            <div className={`mt-0.5 text-[10px] font-mono ${active ? 'text-slate-200' : 'text-slate-500'}`}>{t.spdx}</div>
            <div className={`mt-1.5 text-[11px] leading-snug ${active ? 'text-slate-300' : 'text-slate-600'}`}>{t.description}</div>
          </button>
        );
      })}
    </div>
  );
}

function DataCardTab() {
  const s = useAppState();
  const totalImages = s.activeVariants.reduce((a, v) => a + s.counts.images, 0);
  return (
    <div className="flex-1 overflow-y-auto min-h-0">
      <div className="max-w-[980px] mx-auto p-5 space-y-5">
        <DataCardCover />

        <div className="grid grid-cols-3 gap-3">
          {[
            ['Images', s.counts.images.toLocaleString(), 'emerald'],
            ['Classes', s.CLASSES.length, 'cyan'],
            ['Variants', s.activeVariants.length, 'sky'],
            ['Runs merged', s.selectedRuns.length, 'slate'],
            ['Est. size', `${s.sizeEst.total.toFixed(0)} MB`, 'slate'],
            ['License', s.currentTier?.spdx || '—', s.licenseTier === 'open' ? 'emerald' : s.licenseTier === 'research' ? 'sky' : 'amber'],
          ].map(([k, v, tone]) => (
            <div key={k} className="bg-slate-900 border border-slate-800 rounded p-3">
              <div className="text-[10px] uppercase tracking-widest text-slate-500">{k}</div>
              <div className={`mt-1 text-[17px] tabular-nums ${
                tone === 'emerald' ? 'text-emerald-300' :
                tone === 'sky' ? 'text-sky-300' :
                tone === 'amber' ? 'text-amber-300' :
                tone === 'cyan' ? 'text-cyan-300' : 'text-slate-200'
              }`}>{v}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-2 space-y-4">
            <Card title="About">
              <textarea
                value={s.pkgDescription} onChange={e => s.setPkgDescription(e.target.value)}
                rows={4}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-[12.5px] text-slate-200 leading-relaxed focus:outline-none focus:border-cyan-700"
              />
            </Card>

            <Card title="Provenance & Capture">
              <textarea
                value={s.provenance} onChange={e => s.setProvenance(e.target.value)}
                rows={3}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-[12.5px] text-slate-300 focus:outline-none focus:border-cyan-700"
              />
            </Card>

            <div className="grid grid-cols-2 gap-3">
              <Card title="Intended Use">
                <textarea
                  value={s.intendedUse} onChange={e => s.setIntendedUse(e.target.value)}
                  rows={4}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-[12px] text-emerald-200/90 focus:outline-none focus:border-cyan-700"
                />
              </Card>
              <Card title="Out of Scope">
                <textarea
                  value={s.outOfScope} onChange={e => s.setOutOfScope(e.target.value)}
                  rows={4}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-[12px] text-amber-200/90 focus:outline-none focus:border-cyan-700"
                />
              </Card>
            </div>

            <Card title="Citation">
              <input
                value={s.citation} onChange={e => s.setCitation(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-[12px] font-mono text-slate-200 focus:outline-none focus:border-cyan-700"
              />
              <div className="mt-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">BibTeX preview</div>
                <pre className="bg-slate-950 border border-slate-800 rounded p-3 text-[11px] text-slate-300 overflow-x-auto">{`@misc{${s.pkgName.replace(/[^a-z0-9]/gi,'_').toLowerCase()}_${s.pkgVersion.toLowerCase()},
  title        = {${s.pkgName}},
  author       = {${s.pkgLabel}},
  howpublished = {${s.currentTier?.visibility || 'controlled'} dataset, ${s.currentTier?.spdx}},
  version      = {${s.pkgVersion}},
  year         = {—}
}`}</pre>
              </div>
            </Card>
          </div>

          <div className="space-y-4">
            <Card title="License Tier">
              <LicenseTierPicker />
              <div className="mt-2.5 text-[11px] text-slate-500 leading-snug">
                Changing tier resets privacy defaults.
                {s.licenseTier === 'commercial' && <span className="text-amber-300"> Commercial tier → per-customer EULA required.</span>}
              </div>
            </Card>

            <Card title="Task Types">
              <TaskTypePicker />
            </Card>

            <Card title="Tags">
              <TagEditor />
            </Card>

            <Card title="Update Cadence">
              <Segmented options={['One-time', 'Monthly', 'Quarterly', 'Continuous']} value={s.updateCadence} onChange={s.setUpdateCadence} size="xs" />
            </Card>

            <Card title="Usability">
              <div className="flex items-baseline gap-2">
                <span className="text-[28px] tabular-nums text-emerald-300 font-bold">9.4</span>
                <span className="text-[11px] text-slate-500">/ 10</span>
              </div>
              <div className="mt-1 text-[10.5px] text-slate-500 space-y-0.5">
                <div className="flex items-center gap-1.5"><Dot tone="green" />Cover image · set</div>
                <div className="flex items-center gap-1.5"><Dot tone="green" />README · auto-generated</div>
                <div className="flex items-center gap-1.5"><Dot tone="green" />Citation · provided</div>
                <div className="flex items-center gap-1.5"><Dot tone="green" />License · {s.currentTier?.spdx}</div>
                <div className="flex items-center gap-1.5"><Dot tone={s.artifacts.classes_file ? 'green' : 'amber'} />Class manifest · {s.artifacts.classes_file ? 'included' : 'missing'}</div>
                <div className="flex items-center gap-1.5"><Dot tone={s.artifacts.checksums ? 'green' : 'slate'} />Checksums · {s.artifacts.checksums ? 'included' : 'optional'}</div>
              </div>
            </Card>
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
