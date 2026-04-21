import React from 'react'
import { useAppState } from './state.jsx'
import { Dot, Chip } from './atoms.jsx'

const API = 'http://localhost:8002';

// ── Build request helpers ────────────────────────────────────────────────────

function makeBuildRequest(s, kind) {
  return {
    runs: s.selectedRuns.map(r => ({
      run_id: r.run_id,
      display_name: r.project || r.run_id,
      image_count: r.image_count,
      annotation_present: r.annotation_present,
      has_session_json: false,
      frame_index_path: '',
    })),
    pkg_name: s.pkgName,
    pkg_version: s.pkgVersion,
    pkg_distributor: s.pkgLabel,
    pkg_description: s.pkgDescription,
    citation: s.citation,
    intended_use: s.intendedUse,
    out_of_scope: s.outOfScope,
    provenance: s.provenance,
    task_types: [...s.taskTypes],
    tags: s.tags,
    license_tier: s.licenseTier,
    license_spdx: s.currentTier?.spdx || 'QBOT-Commercial-1.0',
    anonymize: s.anonymize,
    splits: s.splits,
    classes: s.CLASSES.map((c, i) => ({ idx: i, id: c.id, label: c.label, count: c.count })),
    variants: s.variants.map(v => ({
      id: v.id,
      name: v.name,
      enabled: v.enabled,
      transforms: v.transforms,
      purpose: v.purpose,
      short: v.short,
    })),
    artifacts: s.artifacts,
    kaggle: false,
    dry_run: kind === 'preview',
    build_zip: kind === 'zip' || kind === 'release',
    readme_sections: s.readmeSections,
    output_dir: s.outputPath || '',
  };
}

// Poll /build/{job_id}/status every 500 ms until done/failed.
function startPolling(jobId, s) {
  const interval = setInterval(async () => {
    try {
      const res = await fetch(`${API}/api/release/build/${jobId}/status`);
      const data = await res.json();

      s.setBuildProgress(data.progress_pct || 0);
      s.setBuildStep(data.step || '');

      if (data.status === 'done') {
        clearInterval(interval);
        s.setBuildResult(data.result);
        s.setBuildState('success');
      } else if (data.status === 'failed') {
        clearInterval(interval);
        s.setBuildErrors(data.result?.errors || ['Unknown build error']);
        s.setBuildState('failure');
      }
    } catch (err) {
      clearInterval(interval);
      s.setBuildErrors([`Polling error: ${err.message}`]);
      s.setBuildState('failure');
    }
  }, 500);
}

// ── Bottom action bar ────────────────────────────────────────────────────────

function BottomActionBar() {
  const s = useAppState();
  const blocked = s.hasErrors;

  const build = async (kind) => {
    s.setBuildState('validating');
    s.setBuildProgress(0);
    s.setBuildStep('Sending to backend…');
    s.setBuildErrors([]);
    s.setBuildResult(null);

    try {
      const req = makeBuildRequest(s, kind);
      const res = await fetch(`${API}/api/release/build`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Server error ${res.status}: ${txt}`);
      }
      const { job_id } = await res.json();
      s.setBuildState('building');
      startPolling(job_id, s);
    } catch (err) {
      s.setBuildErrors([err.message]);
      s.setBuildState('failure');
    }
  };

  return (
    <div className="h-16 shrink-0 border-t border-slate-800 bg-slate-900/80 backdrop-blur flex items-center px-4 gap-3">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded bg-slate-950 border border-slate-800 flex items-center justify-center">
          {blocked ? <span className="text-rose-400 text-xs">⚠</span> : <span className="text-emerald-400 text-xs">✓</span>}
        </div>
        <div className="leading-tight">
          <div className="text-[11px] text-slate-200">{s.pkgName}<span className="text-slate-600"> · {s.pkgVersion}</span></div>
          <div className="text-[10px] text-slate-500">
            {s.counts.images} items · ≈ {s.sizeEst.total.toFixed(0)} MB
            {s.artifacts.zip && ` · ZIP ≈ ${s.sizeEst.zip.toFixed(0)} MB`}
          </div>
        </div>
      </div>

      <div className="h-8 w-px bg-slate-800 mx-1" />

      <button className="text-[12px] px-3 py-2 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded border border-slate-800">
        Preview Package
      </button>
      <button className="text-[12px] px-3 py-2 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded border border-slate-800">
        Save Recipe
      </button>

      <div className="ml-auto flex items-center gap-2">
        <button className="text-[11px] text-slate-500 hover:text-slate-300 px-2" onClick={() => s.setBuildState('idle')}>Reset</button>
        <button
          disabled={blocked || !s.artifacts.folder}
          onClick={() => build('folder')}
          className={`text-[12px] px-3 py-2 rounded border transition-colors ${
            blocked || !s.artifacts.folder
              ? 'border-slate-800 text-slate-600 cursor-not-allowed'
              : 'border-slate-700 bg-slate-800/60 text-slate-200 hover:bg-slate-700'
          }`}
        >
          📁 Build Folder
        </button>
        <button
          disabled={blocked || !s.artifacts.zip}
          onClick={() => build('zip')}
          className={`text-[12px] px-3 py-2 rounded border transition-colors ${
            blocked || !s.artifacts.zip
              ? 'border-slate-800 text-slate-600 cursor-not-allowed'
              : 'border-slate-700 bg-slate-800/60 text-slate-200 hover:bg-slate-700'
          }`}
        >
          🗜 Build ZIP
        </button>
        <button
          disabled={blocked}
          onClick={() => build('release')}
          className={`text-[12px] px-4 py-2 rounded font-bold transition-colors border ${
            blocked
              ? 'bg-slate-800 text-slate-600 border-slate-800 cursor-not-allowed'
              : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-400 shadow-[0_0_18px_rgba(34,211,238,.35)]'
          }`}
        >
          ▶ Build Release Package
        </button>
      </div>
    </div>
  );
}

// ── Build progress overlay ───────────────────────────────────────────────────

const BUILD_STEPS = [
  'Validating configuration…',
  'Creating staging folder…',
  'Staging images…',
  'Copying overlay images…',
  'Writing manifest.json…',
  'Rendering README.md…',
  'Computing checksums…',
  'Creating ZIP archive…',
  'Done',
];

function BuildingOverlay() {
  const s = useAppState();
  if (s.buildState !== 'validating' && s.buildState !== 'building') return null;

  const pct = s.buildProgress || 0;
  const stepLabel = s.buildStep || (s.buildState === 'validating' ? 'Sending to backend…' : 'Building…');

  // Match current step label to the ordered list for the "steps log" display
  const matchedIdx = BUILD_STEPS.findIndex(st => stepLabel.startsWith(st.slice(0, 14)));
  const curIdx = matchedIdx >= 0 ? matchedIdx : Math.min(BUILD_STEPS.length - 1, Math.floor(pct / 14));

  return (
    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-40">
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-6 w-[520px]">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-[11px] uppercase tracking-widest text-cyan-300">Building release</span>
          <span className="ml-auto text-[11px] text-slate-500">{Math.round(pct)}%</span>
        </div>
        <div className="text-slate-100 text-sm mb-1">{s.pkgName}</div>
        <div className="text-[10px] text-slate-500 mb-3 truncate">{stepLabel}</div>
        <div className="h-1 bg-slate-800 rounded overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-sky-400 transition-[width] duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-4 space-y-1 text-[11.5px] font-mono">
          {BUILD_STEPS.map((st, i) => (
            <div
              key={i}
              className={`flex items-center gap-2 ${
                i < curIdx ? 'text-slate-500' : i === curIdx ? 'text-slate-100' : 'text-slate-700'
              }`}
            >
              <span>{i < curIdx ? '✓' : i === curIdx ? '▸' : '·'}</span>
              <span>{st}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Success panel ────────────────────────────────────────────────────────────

function SuccessPanel() {
  const s = useAppState();
  if (s.buildState !== 'success') return null;

  const res = s.buildResult || {};
  const folder = res.output_path || `${s.outputPath}/${s.pkgName}`;
  const zip    = res.zip_path   || null;
  const counts = res.counts     || {};

  const openFolder = () => {
    // Reuse the open-in-explorer route with a custom path param isn't wired,
    // so we just copy the path for now. A dedicated /open endpoint can be added.
    navigator.clipboard?.writeText(folder);
  };

  return (
    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-40 p-6">
      <div className="bg-slate-900 border border-emerald-900/50 rounded-lg w-[640px] max-w-full overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-3 bg-emerald-950/20">
          <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center">
            <span className="text-emerald-300 text-lg">✓</span>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-widest text-emerald-400">Package ready</div>
            <div className="text-slate-100 text-[15px] font-bold">
              {s.pkgName} <span className="text-slate-500">{s.pkgVersion}</span>
            </div>
          </div>
          <button onClick={() => s.setBuildState('idle')} className="ml-auto text-slate-500 hover:text-slate-200">✕</button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {[
              ['Images',    counts.images    ?? s.counts.images,      'green'],
              ['Variants',  counts.variants  ?? s.activeVariants.length, 'blue'],
              ['Runs',      counts.runs      ?? s.selectedRuns.length, 'cyan'],
              ['Warnings',  (res.warnings || []).length,               (res.warnings || []).length > 0 ? 'amber' : 'slate'],
            ].map(([k, v, tone], i) => (
              <div key={i} className="bg-slate-950 border border-slate-800 rounded p-2.5">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider">{k}</div>
                <div className="text-slate-100 text-lg font-bold mt-0.5 flex items-center gap-1.5">
                  <Dot tone={tone} /><span>{v}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Real warnings from build */}
          {(res.warnings || []).length > 0 && (
            <div className="bg-amber-950/20 border border-amber-900/40 rounded p-3 space-y-1">
              {res.warnings.map((w, i) => (
                <div key={i} className="text-[11px] text-amber-300 flex gap-2">
                  <span className="shrink-0">⚠</span><span>{w}</span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 text-[12px] font-mono">
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded px-3 py-2">
              <span className="text-slate-500 text-[10px] uppercase tracking-wider w-14">folder</span>
              <span className="text-cyan-300 truncate flex-1">{folder}</span>
              <button onClick={() => navigator.clipboard?.writeText(folder)}
                className="text-[10px] px-2 py-1 text-slate-400 hover:text-slate-100 border border-slate-800 rounded">
                Copy
              </button>
              <button onClick={openFolder}
                className="text-[10px] px-2 py-1 text-slate-200 bg-slate-800 hover:bg-slate-700 rounded">
                Copy path ↗
              </button>
            </div>
            {zip && (
              <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded px-3 py-2">
                <span className="text-slate-500 text-[10px] uppercase tracking-wider w-14">zip</span>
                <span className="text-cyan-300 truncate flex-1">{zip}</span>
                <button onClick={() => navigator.clipboard?.writeText(zip)}
                  className="text-[10px] px-2 py-1 text-slate-400 hover:text-slate-100 border border-slate-800 rounded">
                  Copy
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <Dot tone="green" /><span className="text-slate-300">Manifest</span>
              <span className="ml-auto text-slate-100">written</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Dot tone="green" /><span className="text-slate-300">README</span>
              <span className="ml-auto text-slate-100">written</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Dot tone={s.artifacts.checksums ? 'green' : 'slate'} />
              <span className="text-slate-300">Checksums</span>
              <span className="ml-auto text-slate-100">{s.artifacts.checksums ? 'yes' : 'no'}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-800">
            <button onClick={openFolder}
              className="text-[11.5px] px-3 py-1.5 bg-cyan-500 text-slate-950 rounded font-bold hover:bg-cyan-400">
              Copy Path
            </button>
            <button onClick={() => s.setBuildState('idle')}
              className="text-[11.5px] px-3 py-1.5 text-slate-400 hover:text-slate-200 ml-auto">
              Build another →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Failure panel ────────────────────────────────────────────────────────────

function FailurePanel() {
  const s = useAppState();
  if (s.buildState !== 'failure') return null;

  const errors = s.buildErrors || ['Unknown error'];

  return (
    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-40 p-6">
      <div className="bg-slate-900 border border-rose-900/60 rounded-lg w-[620px] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-3 bg-rose-950/25">
          <div className="w-9 h-9 rounded-full bg-rose-500/20 border border-rose-500/50 flex items-center justify-center text-rose-300 font-bold">!</div>
          <div>
            <div className="text-[11px] uppercase tracking-widest text-rose-400">Build failed</div>
            <div className="text-slate-100 text-[14px]">{s.pkgName}</div>
          </div>
          <button onClick={() => s.setBuildState('idle')} className="ml-auto text-slate-500 hover:text-slate-200">✕</button>
        </div>
        <div className="p-5 space-y-3 text-[12px]">
          <div className="bg-slate-950 border border-rose-900/40 rounded p-3 space-y-2">
            {errors.map((e, i) => (
              <div key={i} className="flex gap-2">
                <span className="text-rose-400 shrink-0">✕</span>
                <span className="text-slate-200 font-mono text-[11px] break-all">{e}</span>
              </div>
            ))}
          </div>
          <div className="text-[11px] text-slate-500">
            Check <span className="text-slate-300 font-mono">C:\dev\ReleaseStudio\logs\backend.log</span> for details.
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={() => s.setBuildState('idle')}
              className="text-[12px] px-3 py-1.5 bg-slate-800 text-slate-200 rounded hover:bg-slate-700">
              Return to Config
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { BottomActionBar, BuildingOverlay, SuccessPanel, FailurePanel };
