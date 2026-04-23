import React from 'react'
import { useAppState } from './state.jsx'
import { Dot, Chip } from './atoms.jsx'

// ── Advanced Settings Modal ──────────────────────────────────────────────────
function SettingsModal({ onClose }) {
  const s = useAppState();
  const [localRunsRoot,   setLocalRunsRoot]   = React.useState(s.runsRoot);
  const [localOutputPath, setLocalOutputPath] = React.useState(s.outputPath);
  const [saved, setSaved] = React.useState(false);

  const handleSave = () => {
    s.setRunsRoot(localRunsRoot.trim());
    s.setOutputPath(localOutputPath.trim());
    setSaved(true);
    setTimeout(onClose, 700);
  };

  return (
    /* Overlay */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Dialog */}
      <div className="w-[520px] bg-slate-900 border border-slate-700 rounded-lg shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="text-[18px]">⚙</span>
            <div>
              <div className="text-[13px] font-semibold text-slate-100">Advanced Settings</div>
              <div className="text-[10.5px] text-slate-500">Dataset paths · build configuration</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-200 text-[18px] leading-none px-1"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-5">

          {/* Runs Root */}
          <div>
            <label className="text-[10.5px] uppercase tracking-wider text-slate-400 font-semibold">
              Runs Root Path
            </label>
            <div className="text-[10.5px] text-slate-600 mt-0.5 mb-1.5">
              Folder containing all capture runs (scanned by the backend on startup and when changed).
            </div>
            <div className="flex items-stretch bg-slate-950 border border-slate-800 rounded focus-within:border-cyan-700">
              <span className="px-2.5 flex items-center text-slate-600 text-[12px] shrink-0">📁</span>
              <input
                type="text"
                value={localRunsRoot}
                onChange={e => setLocalRunsRoot(e.target.value)}
                className="flex-1 bg-transparent px-1 py-2 text-[12px] font-mono text-slate-200 placeholder:text-slate-700 focus:outline-none"
                placeholder={String.raw`C:\dev\GLMCV\runs`}
              />
            </div>
            <div className="mt-1 text-[10px] text-slate-700">
              Current server default: <span className="font-mono text-slate-600">{String.raw`C:\dev\GLMCV\runs`}</span>
            </div>
          </div>

          {/* Output / Builds Path */}
          <div>
            <label className="text-[10.5px] uppercase tracking-wider text-slate-400 font-semibold">
              Builds Output Path
            </label>
            <div className="text-[10.5px] text-slate-600 mt-0.5 mb-1.5">
              Folder where release packages and ZIPs are written. Created automatically if it doesn't exist.
            </div>
            <div className="flex items-stretch bg-slate-950 border border-slate-800 rounded focus-within:border-cyan-700">
              <span className="px-2.5 flex items-center text-slate-600 text-[12px] shrink-0">🗜</span>
              <input
                type="text"
                value={localOutputPath}
                onChange={e => setLocalOutputPath(e.target.value)}
                className="flex-1 bg-transparent px-1 py-2 text-[12px] font-mono text-slate-200 placeholder:text-slate-700 focus:outline-none"
                placeholder={String.raw`C:\dev\ReleaseStudio\builds`}
              />
            </div>
            <div className="mt-1 text-[10px] text-slate-700">
              Current server default: <span className="font-mono text-slate-600">{String.raw`C:\dev\ReleaseStudio\builds`}</span>
            </div>
          </div>

          {/* Info strip */}
          <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 text-[10.5px] text-slate-500 leading-snug">
            <span className="text-slate-400">ℹ</span>&nbsp;
            Changing the Runs Root re-fetches the run list from the backend immediately.
            Both paths are passed to the server at build time — they are never persisted between page reloads.
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-800 bg-slate-950/40">
          <button
            onClick={onClose}
            className="text-[12px] px-3 py-1.5 rounded border border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-600"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className={`text-[12px] px-4 py-1.5 rounded font-semibold transition-colors ${
              saved
                ? 'bg-emerald-700 text-white'
                : 'bg-cyan-600 hover:bg-cyan-500 text-white'
            }`}
          >
            {saved ? '✓ Saved' : 'Save & Apply'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── TopBar ───────────────────────────────────────────────────────────────────
function TopBar() {
  const { RUN, selectedRuns } = useAppState();
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  return (
    <>
      <header className="h-14 bg-slate-900 border-b border-slate-800 flex items-center px-4 shrink-0">
        {/* Logo + title */}
        <div className="flex items-center gap-3 w-[320px]">
          <div className="w-6 h-6 rounded-sm bg-gradient-to-br from-cyan-400 to-sky-600 flex items-center justify-center">
            <div className="w-2 h-2 bg-slate-950 rounded-[1px]" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-bold text-slate-100">Dataset Factory</span>
              <Chip tone="cyan">RELEASE STUDIO</Chip>
            </div>
            <span className="text-[10px] text-slate-600 uppercase tracking-wider">Stage 3 · packaging</span>
          </div>
        </div>

        {/* Release badge */}
        <div className="flex-1 flex items-center justify-center gap-3">
          <span className="text-[11px] uppercase tracking-widest text-slate-600">Release</span>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded">
            <span className="text-[13px] text-cyan-300 font-bold">{RUN.release_id}</span>
            <span className="text-slate-700">·</span>
            <span className="text-[12px] text-slate-400">
              {selectedRuns.length} run{selectedRuns.length !== 1 ? 's' : ''} merged
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1">
          <button className="text-[11px] px-2.5 py-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded">
            Scan
          </button>

          {/* Advanced Settings button — bigger, with label */}
          <button
            onClick={() => setSettingsOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded transition-colors"
            title="Advanced Settings"
          >
            <span className="text-[16px] leading-none">⚙</span>
            <span className="text-[11px]">Advanced Settings</span>
          </button>
        </div>
      </header>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </>
  );
}

// ── StatusStrip ──────────────────────────────────────────────────────────────
function StatusStrip() {
  const { counts, sizeEst, selectedRuns, anonymize } = useAppState();
  const totalRaw = selectedRuns.reduce((a, r) => a + r.image_count, 0);
  const totalAccepted = selectedRuns.reduce((a, r) => a + r.accepted, 0);
  const items = [
    { tone: 'green', k: 'Runs',     v: `${selectedRuns.length} merged` },
    { tone: 'green', k: 'Raw',      v: `${totalRaw.toLocaleString()}` },
    { tone: 'green', k: 'Accepted', v: `${totalAccepted}` },
    { tone: 'cyan',  k: 'Selected', v: `${counts.images}` },
    { tone: 'slate', k: 'Est.',     v: `${sizeEst.total.toFixed(0)} MB` },
    { tone: anonymize.strip_timestamps ? 'green' : 'amber',
      k: 'Privacy',
      v: anonymize.strip_timestamps ? 'timestamps stripped' : 'timestamps exposed' },
  ];
  return (
    <div className="h-8 bg-slate-900/50 border-b border-slate-800 flex items-center gap-6 px-4 shrink-0 overflow-hidden">
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-1.5 shrink-0">
          <Dot tone={it.tone} />
          <span className="text-[10.5px] uppercase tracking-wider text-slate-500">{it.k}</span>
          <span className="text-[11px] text-slate-300">{it.v}</span>
        </div>
      ))}
    </div>
  );
}

export { TopBar, StatusStrip };
