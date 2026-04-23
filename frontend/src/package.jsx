import React from 'react'
import { useAppState } from './state.jsx'
import { Dot, Chip, Card, CheckRow, Segmented, Pill, Thumb, PreviewStage } from './atoms.jsx'

function LabeledInput({ label, value, onChange, placeholder, mono = true, right, help }) {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-wider text-slate-500">{label}</label>
      <div className="mt-1 flex items-stretch bg-slate-950 border border-slate-800 rounded focus-within:border-cyan-700">
        <input
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className={`flex-1 bg-transparent px-2.5 py-1.5 text-[12px] ${mono ? 'font-mono' : ''} text-slate-200 placeholder:text-slate-700 focus:outline-none`}
        />
        {right}
      </div>
      {help && <div className="text-[10px] text-slate-600 mt-1">{help}</div>}
    </div>
  );
}

function PackageIdentityCard() {
  const s = useAppState();
  return (
    <Card title="Package Identity">
      <div className="space-y-2.5">
        <LabeledInput label="Package name" value={s.pkgName} onChange={s.setPkgName}
          help="Used for folder and ZIP names" placeholder="raspberry-pi-mini-pc-dataset-v1"
          right={<button className="px-2 text-[10px] text-slate-500 hover:text-slate-200 border-l border-slate-800">Auto</button>}
        />
        <div className="grid grid-cols-2 gap-2">
          <LabeledInput label="Version" value={s.pkgVersion} onChange={s.setPkgVersion} placeholder="v1" />
          <LabeledInput label="Customer label" value={s.pkgLabel} onChange={s.setPkgLabel} placeholder="Internal transfer" mono={false} />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-slate-500">Description</label>
          <textarea
            value={s.pkgDescription} onChange={e => s.setPkgDescription(e.target.value)}
            rows={2}
            className="mt-1 w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-[12px] text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-cyan-700"
          />
        </div>
      </div>
    </Card>
  );
}

function OutputTypeCard() {
  const s = useAppState();
  return (
    <Card title="Output">
      <div className="space-y-2.5">
        <div>
          <label className="text-[10px] uppercase tracking-wider text-slate-500">Build as</label>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            {[
              ['folder', '📁', 'Folder'],
              ['zip',    '🗜', 'ZIP'],
              ['both',   '⎘', 'Both'],
            ].map(([k, icon, label]) => {
              const active = (k === 'both' && s.artifacts.folder && s.artifacts.zip) ||
                             (k === 'folder' && s.artifacts.folder && !s.artifacts.zip) ||
                             (k === 'zip' && s.artifacts.zip && !s.artifacts.folder);
              return (
                <button
                  key={k}
                  onClick={() => s.setArtifacts(a => ({ ...a, folder: k !== 'zip', zip: k !== 'folder' }))}
                  className={`py-2 rounded border text-[11px] flex flex-col items-center gap-0.5 transition-colors ${active ? 'border-cyan-600 bg-cyan-950/40 text-cyan-200' : 'border-slate-800 text-slate-400 hover:border-slate-700'}`}
                >
                  <span className="text-base leading-none">{icon}</span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
        <LabeledInput label="Output location" value={s.outputPath} onChange={s.setOutputPath}
          help="Also editable in Advanced Settings (⚙ top-right)"
          right={<button className="px-2 text-[10px] text-slate-500 hover:text-slate-200 border-l border-slate-800">Browse</button>}
        />
      </div>
    </Card>
  );
}

function ImageOutputsCard() {
  const s = useAppState();
  return (
    <Card title="Image Outputs">
      <div className="space-y-0.5">
        <CheckRow checked={s.artifacts.raw_images} onChange={() => s.toggleArtifact('raw_images')}>Include raw images</CheckRow>
        <CheckRow checked={s.artifacts.resized} onChange={() => s.toggleArtifact('resized')}>Include resized images</CheckRow>
        <CheckRow checked={s.artifacts.crops} onChange={() => s.toggleArtifact('crops')}>Include cropped ROI</CheckRow>
        <CheckRow checked={s.artifacts.overlays} onChange={() => s.toggleArtifact('overlays')}>Include overlay images</CheckRow>
      </div>
      {s.artifacts.resized && (
        <div className="mt-3 pt-3 border-t border-slate-800/60 space-y-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-500">Resize options</div>
          <div>
            <div className="text-[10px] text-slate-600 mb-1">Mode</div>
            <Segmented options={[{ value:'longest', label:'Longest' }, { value:'width', label:'Width' }, { value:'height', label:'Height' }, { value:'percent', label:'%' }]} value={s.resize.mode} onChange={v => s.setResize({...s.resize, mode: v})} size="xs" />
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <div className="text-[10px] text-slate-600 mb-1">{s.resize.mode === 'percent' ? 'Percent' : 'Target px'}</div>
              <input type="number" value={s.resize.value} onChange={e => s.setResize({...s.resize, value: +e.target.value})}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-[12px] text-slate-200" />
            </div>
            <div className="flex-1">
              <div className="text-[10px] text-slate-600 mb-1">Format</div>
              <Segmented options={['JPG','PNG']} value={s.resize.format} onChange={v => s.setResize({...s.resize, format: v})} size="xs" />
            </div>
          </div>
          {s.resize.format === 'JPG' && (
            <div>
              <div className="text-[10px] text-slate-600 mb-1 flex justify-between"><span>Quality</span><span className="text-slate-400">{s.resize.quality}</span></div>
              <input type="range" min="50" max="100" value={s.resize.quality} onChange={e => s.setResize({...s.resize, quality: +e.target.value})} className="w-full accent-cyan-500" />
            </div>
          )}
        </div>
      )}
      {s.artifacts.overlays && (
        <div className="mt-3 pt-3 border-t border-slate-800/60 space-y-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-500">Overlay style</div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="text-[10px] text-slate-600 mb-1 flex justify-between"><span>Line</span><span className="text-slate-400">{s.overlayStyle.thickness}px</span></div>
              <input type="range" min="1" max="5" value={s.overlayStyle.thickness} onChange={e => s.setOverlayStyle({...s.overlayStyle, thickness: +e.target.value})} className="w-full accent-cyan-500" />
            </div>
            <div>
              <div className="text-[10px] text-slate-600 mb-1 flex justify-between"><span>Mask α</span><span className="text-slate-400">{s.overlayStyle.opacity}%</span></div>
              <input type="range" min="0" max="100" value={s.overlayStyle.opacity} onChange={e => s.setOverlayStyle({...s.overlayStyle, opacity: +e.target.value})} className="w-full accent-cyan-500" />
            </div>
          </div>
          <Segmented options={[{value:'class',label:'By class'},{value:'status',label:'By status'},{value:'default',label:'Default'}]} value={s.overlayStyle.color} onChange={v => s.setOverlayStyle({...s.overlayStyle, color: v})} size="xs" />
        </div>
      )}
    </Card>
  );
}

function AnnotationsCard() {
  const s = useAppState();
  const disabled = !s.artifacts.ann_sam && !s.artifacts.ann_coco;
  return (
    <Card title="Annotations">
      <div className="space-y-0.5">
        <CheckRow checked={s.artifacts.ann_sam} onChange={() => s.toggleArtifact('ann_sam')}>SAM JSON (per image)</CheckRow>
        <CheckRow checked={s.artifacts.ann_coco} onChange={() => s.toggleArtifact('ann_coco')}>COCO JSON (single file)</CheckRow>
        <CheckRow checked={false} disabled onChange={() => {}}>YOLO labels <Chip tone="slate" className="ml-1">soon</Chip></CheckRow>
      </div>
      <div className="mt-2 pt-2 border-t border-slate-800/60 text-[11px] text-slate-500">
        {disabled
          ? 'No annotations will be included.'
          : <>Only <span className="text-emerald-300">accepted</span> records will be exported (filter).</>
        }
      </div>
    </Card>
  );
}

function MetadataCard() {
  const s = useAppState();
  const [showAdv, setShowAdv] = React.useState(false);
  return (
    <Card title="Metadata">
      <div className="space-y-0.5">
        <CheckRow checked={s.artifacts.calibration} onChange={() => s.toggleArtifact('calibration')}>Calibration files</CheckRow>
        <CheckRow checked={s.artifacts.session_meta} onChange={() => s.toggleArtifact('session_meta')}>Session metadata (sanitized)</CheckRow>
        <CheckRow checked={s.artifacts.manifest} onChange={() => s.toggleArtifact('manifest')}>manifest.json</CheckRow>
        <CheckRow checked={s.artifacts.checksums} onChange={() => s.toggleArtifact('checksums')}>Checksums (SHA-256)</CheckRow>
        <CheckRow checked={s.artifacts.readme} onChange={() => s.toggleArtifact('readme')}>README.md</CheckRow>
      </div>
      <button onClick={() => setShowAdv(v => !v)} className="mt-2 text-[11px] text-cyan-400 hover:text-cyan-300">
        {showAdv ? 'Hide advanced internal options ▴' : 'Show advanced internal options ▾'}
      </button>
      {showAdv && (
        <div className="mt-2 p-2 border border-amber-900/50 bg-amber-950/20 rounded">
          <div className="flex items-center gap-1.5 mb-1 text-[10.5px] text-amber-300 uppercase tracking-wider">
            <span>⚠</span><span>Not recommended for customer release</span>
          </div>
          <CheckRow tone="amber" checked={s.artifacts.internal_telemetry} onChange={() => s.toggleArtifact('internal_telemetry')}>
            Internal telemetry
          </CheckRow>
          <CheckRow tone="amber" checked={false} onChange={() => {}}>Rig metadata</CheckRow>
          <CheckRow tone="amber" checked={false} onChange={() => {}}>Lighting internals</CheckRow>
          <CheckRow tone="amber" checked={false} onChange={() => {}}>Device logs</CheckRow>
        </div>
      )}
    </Card>
  );
}

function SelectedContentSummaryCard() {
  const s = useAppState();
  const rows = [
    { label: 'Approved images', value: s.counts.images, tone: 'green' },
    { label: 'Overlays', value: s.artifacts.overlays ? s.counts.overlays : '—', tone: s.artifacts.overlays ? 'blue' : 'slate' },
    { label: 'Annotation records', value: s.counts.annotations || '—', tone: s.counts.annotations ? 'green' : 'slate' },
    { label: 'Calibration', value: s.counts.calibration || '—', tone: s.counts.calibration ? 'green' : 'slate' },
    { label: 'README', value: s.artifacts.readme ? 'generated' : 'excluded', tone: s.artifacts.readme ? 'cyan' : 'slate' },
    { label: 'ZIP', value: s.artifacts.zip ? 'enabled' : 'disabled', tone: s.artifacts.zip ? 'cyan' : 'slate' },
  ];
  const sz = s.sizeEst;
  return (
    <Card title="Selected Content">
      <div className="space-y-1 text-[11.5px]">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <Dot tone={r.tone} />
            <span className="text-slate-400">{r.label}</span>
            <span className="ml-auto text-slate-100 tabular-nums">{r.value}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 pt-3 border-t border-slate-800/60">
        <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-2">Estimated size</div>
        {[
          ['Images', sz.images, 'MB'],
          ['Annotations', sz.annotations, 'MB'],
          ['Calibration', sz.calibration, 'MB'],
          ['README + manifest', sz.meta, 'MB'],
        ].map(([k, v, u]) => (
          <div key={k} className="flex items-center gap-2 text-[11.5px]">
            <span className="text-slate-500">{k}</span>
            <span className="flex-1 border-b border-dotted border-slate-800 mx-2" />
            <span className="text-slate-300 tabular-nums">{(+v).toFixed(v < 1 ? 2 : 1)} {u}</span>
          </div>
        ))}
        <div className="flex items-center gap-2 pt-1.5 mt-1.5 border-t border-slate-800/60 text-[12px]">
          <span className="text-slate-300">Total</span>
          <span className="flex-1 border-b border-dotted border-slate-800 mx-2" />
          <span className="text-slate-100 tabular-nums font-bold">{sz.total.toFixed(0)} MB</span>
        </div>
        {s.artifacts.zip && (
          <div className="flex items-center gap-2 text-[11.5px]">
            <span className="text-cyan-400">ZIP estimate</span>
            <span className="flex-1 border-b border-dotted border-slate-800 mx-2" />
            <span className="text-cyan-300 tabular-nums">≈ {sz.zip.toFixed(0)} MB</span>
          </div>
        )}
      </div>
    </Card>
  );
}

function ValidationCard() {
  const { validation, hasErrors, hasWarnings } = useAppState();
  const toneFor = l => l === 'pass' ? 'green' : l === 'warn' ? 'amber' : 'red';
  return (
    <Card title="Release Checks" right={
      hasErrors ? <Chip tone="red">{validation.filter(v=>v.level==='error').length} blocker</Chip> :
      hasWarnings ? <Chip tone="amber">ready with {validation.filter(v=>v.level==='warn').length} warning</Chip> :
      <Chip tone="green">all green</Chip>
    }>
      <div className="space-y-1.5">
        {validation.map((v, i) => (
          <div key={i} className={`flex gap-2 items-start text-[11.5px] px-2 py-1.5 rounded border ${
            v.level === 'pass' ? 'border-emerald-900/40 bg-emerald-950/10' :
            v.level === 'warn' ? 'border-amber-900/50 bg-amber-950/15' :
            'border-rose-900/60 bg-rose-950/20'
          }`}>
            <Dot tone={toneFor(v.level)} />
            <div className="flex-1 min-w-0">
              <div className={`uppercase tracking-wider text-[9.5px] ${v.level === 'pass' ? 'text-emerald-400' : v.level === 'warn' ? 'text-amber-400' : 'text-rose-400'}`}>{v.level}</div>
              <div className="text-slate-200">{v.title}</div>
              <div className="text-slate-500 text-[10.5px] truncate">{v.detail}</div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function ReleaseIdentityCard() {
  const s = useAppState();
  const tierTone = s.licenseTier === 'open' ? 'emerald' : s.licenseTier === 'research' ? 'sky' : 'amber';
  const tierBadge = { emerald: 'bg-emerald-950/50 text-emerald-300 border-emerald-800', sky: 'bg-sky-950/50 text-sky-300 border-sky-800', amber: 'bg-amber-950/50 text-amber-300 border-amber-800' }[tierTone];
  return (
    <Card title="Release Identity" right={<span className={`text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded border ${tierBadge}`}>{s.currentTier?.spdx}</span>}>
      <div className="space-y-2.5">
        <LabeledInput label="Package name" value={s.pkgName} onChange={s.setPkgName}
          help="Used for folder and ZIP names" placeholder="rpi-components-360" />
        <div className="grid grid-cols-2 gap-2">
          <LabeledInput label="Version alias" value={s.pkgVersion} onChange={s.setPkgVersion} placeholder="REL-gamma-iso" />
          <LabeledInput label="Distributor" value={s.pkgLabel} onChange={s.setPkgLabel} mono={false} placeholder="QBOT Technologies" />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-slate-500">License tier</label>
          <div className="mt-1 grid grid-cols-3 gap-1">
            {s.LICENSE_TIERS.map(t => {
              const active = s.licenseTier === t.id;
              const toneActive = t.id === 'open' ? 'border-emerald-500 bg-emerald-950/40 text-emerald-300'
                               : t.id === 'research' ? 'border-sky-500 bg-sky-950/40 text-sky-300'
                               : 'border-amber-500 bg-amber-950/40 text-amber-300';
              return (
                <button key={t.id}
                  onClick={() => { s.setLicenseTier(t.id); s.applyTierPrivacyDefaults(t.id); }}
                  className={`text-[11px] py-1.5 rounded border transition-colors ${active ? toneActive : 'border-slate-800 text-slate-400 hover:border-slate-700'}`}>
                  {t.label}
                </button>
              );
            })}
          </div>
          <div className="mt-1 text-[10px] text-slate-600 leading-snug">{s.currentTier?.description}</div>
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-slate-500">Task types</label>
          <div className="mt-1 flex flex-wrap gap-1">
            {['classification','detection','segmentation','keypoint','pose_6dof','ocr'].map(k => (
              <button key={k} onClick={() => s.toggleInSet(s.taskTypes, s.setTaskTypes, k)}
                className={`text-[10.5px] px-1.5 py-0.5 rounded border ${s.taskTypes.has(k) ? 'bg-cyan-600/30 text-cyan-200 border-cyan-600/60' : 'bg-slate-900/60 text-slate-500 border-slate-800 hover:text-slate-300'}`}>
                {k}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-slate-500">Tags</label>
          <div className="mt-1 flex flex-wrap gap-1">
            {s.tags.slice(0, 6).map(t => (
              <span key={t} className="text-[10.5px] px-1.5 py-0.5 rounded-full border border-slate-700 bg-slate-900 text-slate-300">{t}</span>
            ))}
            <button className="text-[10.5px] text-cyan-400 hover:text-cyan-300">edit in Data Card →</button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function VariantsCard() {
  const s = useAppState();
  const [openId, setOpenId] = React.useState(null);
  return (
    <Card title="Variants" right={<span className="text-[10px] text-slate-500">{s.activeVariants.length}/{s.variants.length} enabled</span>}>
      <p className="text-[11px] text-slate-500 mb-2 leading-snug">Multiple sibling packages in one release — like Kaggle branches.</p>
      <div className="space-y-1">
        {s.variants.map(v => {
          const size = s.variantSize(v);
          const isOpen = openId === v.id;
          return (
            <div key={v.id} className={`rounded border ${v.enabled ? 'border-cyan-900/60 bg-cyan-950/20' : 'border-slate-800 bg-slate-900/40'}`}>
              <div className="flex items-center gap-2 px-2 py-1.5">
                <input type="checkbox" checked={v.enabled} onChange={() => s.toggleVariant(v.id)}
                  className="appearance-none shrink-0 w-3.5 h-3.5 rounded-sm border border-slate-600 bg-slate-950 relative checked:bg-cyan-500 checked:border-cyan-400 after:absolute after:inset-0 after:flex after:items-center after:justify-center after:text-[10px] after:text-slate-950 after:font-bold checked:after:content-['✓']" />
                <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setOpenId(isOpen ? null : v.id)}>
                  <div className="text-[12px] text-slate-100 truncate">{v.name}</div>
                  <div className="text-[10px] text-slate-500 truncate">{v.purpose}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`text-[10.5px] tabular-nums ${v.enabled ? 'text-cyan-300' : 'text-slate-600'}`}>{size.total.toFixed(0)} MB</div>
                  <div className="text-[9px] text-slate-600 font-mono">{v.short}</div>
                </div>
                <button onClick={() => setOpenId(isOpen ? null : v.id)} className="text-slate-600 hover:text-slate-300 text-[11px] w-4">{isOpen ? '▾' : '▸'}</button>
              </div>
              {isOpen && (
                <div className="px-2 pb-2 text-[10.5px] text-slate-400 border-t border-slate-800/60 pt-2 space-y-1">
                  <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
                    <span className="text-slate-500">resize</span><span className="text-slate-300">{v.transforms.resize ? `${v.transforms.resize.mode} · ${v.transforms.resize.value}px` : '—'}</span>
                    <span className="text-slate-500">crop</span><span className="text-slate-300">{v.transforms.crop ? 'ROI' : '—'}</span>
                    <span className="text-slate-500">subset</span><span className="text-slate-300 truncate">{v.transforms.class_subset ? `${v.transforms.class_subset.length} classes` : 'all classes'}</span>
                    <span className="text-slate-500">meta-only</span><span className="text-slate-300">{v.transforms.meta_only ? 'yes' : 'no'}</span>
                  </div>
                  <button className="text-[10.5px] text-cyan-400 hover:text-cyan-300 mt-1">Customize transforms →</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <button className="w-full mt-2 text-[11px] py-1.5 border border-dashed border-slate-700 rounded text-slate-400 hover:text-slate-100 hover:border-slate-600">
        + Add custom variant
      </button>
    </Card>
  );
}

function BuildCard() {
  const s = useAppState();
  const isIdle     = s.buildState === 'idle';
  const isBuilding = s.buildState === 'building';
  const isSuccess  = s.buildState === 'success';
  const isFailure  = s.buildState === 'failure';

  const counts = s.buildResult?.counts;
  const outputPath = s.buildResult?.output_path;
  const zipPath    = s.buildResult?.zip_path;

  return (
    <Card title="Build Release Package">
      {/* ── Success result ─────────────────────────────────── */}
      {isSuccess && (
        <div className="mb-3 p-2.5 rounded border border-emerald-800/60 bg-emerald-950/20 space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="text-emerald-400 text-[13px]">✓</span>
            <span className="text-[12px] font-semibold text-emerald-300">Build complete</span>
          </div>
          {counts && (
            <div className="text-[11px] text-slate-400">
              {counts.images?.toLocaleString()} images · {counts.variants} variant{counts.variants !== 1 ? 's' : ''}
            </div>
          )}
          {outputPath && (
            <div className="text-[10.5px] font-mono text-slate-500 truncate" title={outputPath}>{outputPath}</div>
          )}
          {(outputPath || zipPath) && (
            <div className="flex gap-2 mt-1.5">
              {outputPath && (
                <button
                  onClick={() => fetch(`http://localhost:8002/api/release/runs/${encodeURIComponent(outputPath)}/open`, { method: 'POST' }).catch(() => {})}
                  className="text-[10.5px] px-2 py-1 rounded border border-slate-700 text-cyan-400 hover:text-cyan-300 hover:border-cyan-700"
                >
                  📁 Open folder
                </button>
              )}
              {zipPath && (
                <span className="text-[10.5px] px-2 py-1 rounded border border-slate-800 text-slate-400">
                  🗜 {zipPath.split(/[\\/]/).pop()}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Failure result ─────────────────────────────────── */}
      {isFailure && (
        <div className="mb-3 p-2.5 rounded border border-rose-800/60 bg-rose-950/20 space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="text-rose-400 text-[13px]">✗</span>
            <span className="text-[12px] font-semibold text-rose-300">Build failed</span>
          </div>
          {s.buildErrors.map((e, i) => (
            <div key={i} className="text-[10.5px] text-slate-400 leading-snug">{e}</div>
          ))}
        </div>
      )}

      {/* ── Progress bar ────────────────────────────────────── */}
      {isBuilding && (
        <div className="mb-3 space-y-2">
          <div className="text-[11.5px] text-slate-300 truncate">{s.buildStep}</div>
          <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-600 to-cyan-400 transition-all duration-500 ease-out"
              style={{ width: `${s.buildProgress}%` }}
            />
          </div>
          <div className="flex justify-between text-[10.5px] text-slate-600">
            <span>{s.buildProgress}%</span>
            <span className="animate-pulse">building…</span>
          </div>
        </div>
      )}

      {/* ── Build button ─────────────────────────────────────── */}
      <button
        onClick={s.triggerBuild}
        disabled={s.hasErrors || isBuilding}
        className={`w-full py-3 rounded text-[13px] font-semibold tracking-wide transition-all duration-150 ${
          isBuilding
            ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
            : s.hasErrors
            ? 'bg-slate-800/60 text-slate-600 cursor-not-allowed'
            : isSuccess
            ? 'bg-emerald-700 hover:bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
            : 'bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white shadow-lg shadow-cyan-950/40'
        }`}
      >
        {isBuilding ? '▶ Building…' : isSuccess ? '↺ Rebuild' : '▶ Build Release Package'}
      </button>

      {/* ── Blocker hint ─────────────────────────────────────── */}
      {s.hasErrors && !isBuilding && (
        <p className="mt-1.5 text-[10.5px] text-rose-400 text-center">
          Fix blockers in Release Checks above
        </p>
      )}

      {/* ── Output location reminder ─────────────────────────── */}
      {(isIdle || isFailure) && !s.hasErrors && (
        <p className="mt-2 text-[10.5px] text-slate-600 text-center truncate" title={s.outputPath}>
          → {s.outputPath || 'No output path set'}
        </p>
      )}
    </Card>
  );
}

function PackageSidebar() {
  const { tab, gridOrDetail } = useAppState();
  const compact = tab === 'preview' && gridOrDetail === 'detail';
  return (
    <aside className={`${compact ? 'w-[300px]' : 'w-[480px]'} shrink-0 border-l border-slate-800 bg-slate-950 flex flex-col h-full transition-[width] duration-200`}>
      <div className="px-4 py-3 border-b border-slate-800/80">
        <h2 className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Release</h2>
      </div>
      <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-3">
        <ReleaseIdentityCard />
        <VariantsCard />
        <OutputTypeCard />
        <ImageOutputsCard />
        <AnnotationsCard />
        <MetadataCard />
        <SelectedContentSummaryCard />
        <ValidationCard />
        <BuildCard />
      </div>
    </aside>
  );
}

export { PackageSidebar };
