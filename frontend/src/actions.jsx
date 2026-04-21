import React from 'react'
import { useAppState } from './state.jsx'
import { Dot, Chip, Card, CheckRow, Segmented, Pill, Thumb, PreviewStage } from './atoms.jsx'

function BottomActionBar() {
  const s = useAppState();
  const blocked = s.hasErrors;

  const build = (kind) => {
    s.setBuildState('validating');
    s.setBuildProgress(0);
    setTimeout(() => {
      s.setBuildState('building');
      let p = 0;
      const t = setInterval(() => {
        p += 8 + Math.random() * 10;
        s.setBuildProgress(Math.min(100, p));
        if (p >= 100) {
          clearInterval(t);
          s.setBuildState('success');
        }
      }, 120);
    }, 400);
  };

  return (
    <div className="h-16 shrink-0 border-t border-slate-800 bg-slate-900/80 backdrop-blur flex items-center px-4 gap-3">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded bg-slate-950 border border-slate-800 flex items-center justify-center">
          {blocked ? <span className="text-rose-400 text-xs">⚠</span> : <span className="text-emerald-400 text-xs">✓</span>}
        </div>
        <div className="leading-tight">
          <div className="text-[11px] text-slate-200">{s.pkgName}<span className="text-slate-600"> · {s.pkgVersion}</span></div>
          <div className="text-[10px] text-slate-500">{s.counts.images} items · ≈ {s.sizeEst.total.toFixed(0)} MB {s.artifacts.zip && `· ZIP ≈ ${s.sizeEst.zip.toFixed(0)} MB`}</div>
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
        <button className="text-[11px] text-slate-500 hover:text-slate-300 px-2">Reset</button>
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

function BuildingOverlay() {
  const s = useAppState();
  if (s.buildState !== 'validating' && s.buildState !== 'building') return null;
  const steps = [
    'Validating configuration…',
    'Staging images…',
    'Generating overlays…',
    'Writing annotation files…',
    'Rendering README.md…',
    'Computing checksums…',
    'Zipping archive…',
  ];
  const cur = s.buildState === 'validating' ? 0 : Math.min(steps.length - 1, Math.floor(s.buildProgress / 15));
  return (
    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-40">
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-6 w-[520px]">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-[11px] uppercase tracking-widest text-cyan-300">Building release</span>
          <span className="ml-auto text-[11px] text-slate-500">{Math.round(s.buildProgress)}%</span>
        </div>
        <div className="text-slate-100 text-sm mb-3">{s.pkgName}</div>
        <div className="h-1 bg-slate-800 rounded overflow-hidden">
          <div className="h-full bg-gradient-to-r from-cyan-500 to-sky-400 transition-[width]" style={{ width: `${s.buildProgress}%` }} />
        </div>
        <div className="mt-4 space-y-1 text-[11.5px] font-mono">
          {steps.map((st, i) => (
            <div key={i} className={`flex items-center gap-2 ${i < cur ? 'text-slate-500' : i === cur ? 'text-slate-100' : 'text-slate-700'}`}>
              <span>{i < cur ? '✓' : i === cur ? '▸' : '·'}</span>
              <span>{st}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SuccessPanel() {
  const s = useAppState();
  if (s.buildState !== 'success') return null;
  const folder = `${s.outputPath}/${s.pkgName}/`;
  const zip = `${s.outputPath}/${s.pkgName}.zip`;
  return (
    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-40 p-6">
      <div className="bg-slate-900 border border-emerald-900/50 rounded-lg w-[640px] max-w-full overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-3 bg-emerald-950/20">
          <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center">
            <span className="text-emerald-300 text-lg">✓</span>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-widest text-emerald-400">Package ready</div>
            <div className="text-slate-100 text-[15px] font-bold">{s.pkgName} <span className="text-slate-500">{s.pkgVersion}</span></div>
          </div>
          <button onClick={() => s.setBuildState('idle')} className="ml-auto text-slate-500 hover:text-slate-200">✕</button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {[
              ['Images', s.counts.images, 'green'],
              ['Annotations', s.counts.annotations, 'green'],
              ['Overlays', s.counts.overlays, 'blue'],
              ['Size', `${s.sizeEst.zip.toFixed(0)} MB`, 'cyan'],
            ].map(([k, v, tone], i) => (
              <div key={i} className="bg-slate-950 border border-slate-800 rounded p-2.5">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider">{k}</div>
                <div className="text-slate-100 text-lg font-bold mt-0.5 flex items-center gap-1.5"><Dot tone={tone}/><span>{v}</span></div>
              </div>
            ))}
          </div>
          <div className="space-y-2 text-[12px] font-mono">
            {s.artifacts.folder && (
              <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded px-3 py-2">
                <span className="text-slate-500 text-[10px] uppercase tracking-wider w-14">folder</span>
                <span className="text-cyan-300 truncate flex-1">{folder}</span>
                <button className="text-[10px] px-2 py-1 text-slate-400 hover:text-slate-100 border border-slate-800 rounded">Copy</button>
                <button className="text-[10px] px-2 py-1 text-slate-200 bg-slate-800 hover:bg-slate-700 rounded">Open ↗</button>
              </div>
            )}
            {s.artifacts.zip && (
              <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded px-3 py-2">
                <span className="text-slate-500 text-[10px] uppercase tracking-wider w-14">zip</span>
                <span className="text-cyan-300 truncate flex-1">{zip}</span>
                <button className="text-[10px] px-2 py-1 text-slate-400 hover:text-slate-100 border border-slate-800 rounded">Copy</button>
                <button className="text-[10px] px-2 py-1 text-slate-200 bg-slate-800 hover:bg-slate-700 rounded">Reveal ↗</button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="flex items-center gap-1.5"><Dot tone="green"/><span className="text-slate-300">Build time</span><span className="ml-auto text-slate-100">12.4 s</span></div>
            <div className="flex items-center gap-1.5"><Dot tone={s.artifacts.checksums?'green':'slate'}/><span className="text-slate-300">Checksums</span><span className="ml-auto text-slate-100">{s.artifacts.checksums ? 'yes' : 'no'}</span></div>
            <div className="flex items-center gap-1.5"><Dot tone="green"/><span className="text-slate-300">Manifest</span><span className="ml-auto text-slate-100">written</span></div>
          </div>
          <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-800">
            <button className="text-[11.5px] px-3 py-1.5 bg-cyan-500 text-slate-950 rounded font-bold hover:bg-cyan-400">Open Folder</button>
            <button className="text-[11.5px] px-3 py-1.5 bg-slate-800 text-slate-200 rounded hover:bg-slate-700">View README</button>
            <button className="text-[11.5px] px-3 py-1.5 bg-slate-800 text-slate-200 rounded hover:bg-slate-700">View Manifest</button>
            <button className="text-[11.5px] px-3 py-1.5 bg-slate-800 text-slate-200 rounded hover:bg-slate-700">Save Recipe</button>
            <button onClick={() => s.setBuildState('idle')} className="text-[11.5px] px-3 py-1.5 text-slate-400 hover:text-slate-200 ml-auto">Build another →</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FailurePanel() {
  const s = useAppState();
  if (s.buildState !== 'failure') return null;
  return (
    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-40 p-6">
      <div className="bg-slate-900 border border-rose-900/60 rounded-lg w-[620px] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-3 bg-rose-950/25">
          <div className="w-9 h-9 rounded-full bg-rose-500/20 border border-rose-500/50 flex items-center justify-center text-rose-300">!</div>
          <div>
            <div className="text-[11px] uppercase tracking-widest text-rose-400">Build failed</div>
            <div className="text-slate-100 text-[14px]">Overlay generation error</div>
          </div>
          <button onClick={() => s.setBuildState('idle')} className="ml-auto text-slate-500 hover:text-slate-200">✕</button>
        </div>
        <div className="p-5 space-y-3 text-[12px]">
          <div className="bg-slate-950 border border-slate-800 rounded p-3 space-y-1">
            <div className="flex gap-2"><span className="text-slate-500 w-28">Failed step</span><span className="text-rose-300">render_overlays</span></div>
            <div className="flex gap-2"><span className="text-slate-500 w-28">Reason</span><span className="text-slate-200">polygon ring has 2 points (expected ≥3) in IMG000024</span></div>
            <div className="flex gap-2"><span className="text-slate-500 w-28">Completed</span><span className="text-slate-200">23 of 79 overlays</span></div>
            <div className="flex gap-2"><span className="text-slate-500 w-28">Cleanup</span><span className="text-slate-200">staging folder preserved</span></div>
            <div className="flex gap-2"><span className="text-slate-500 w-28">Staging</span><span className="text-cyan-300 truncate">C:\tmp\release_build_001\</span></div>
          </div>
          <div className="flex gap-2">
            <button className="text-[12px] px-3 py-1.5 bg-slate-800 text-slate-200 rounded hover:bg-slate-700">Open Logs</button>
            <button className="text-[12px] px-3 py-1.5 bg-cyan-500 text-slate-950 rounded font-bold hover:bg-cyan-400">Retry Build</button>
            <button onClick={() => s.setBuildState('idle')} className="text-[12px] px-3 py-1.5 text-slate-400 hover:text-slate-200 ml-auto">Return to Config</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { BottomActionBar, BuildingOverlay, SuccessPanel, FailurePanel };
