import React from 'react'
import { useAppState } from './state.jsx'
import { Dot, Chip, Card, CheckRow, Segmented, Pill, Thumb, PreviewStage } from './atoms.jsx'

function TopBar() {
  const { RUN, selectedRuns } = useAppState();
  return (
    <header className="h-14 bg-slate-900 border-b border-slate-800 flex items-center px-4 shrink-0">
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

      <div className="flex-1 flex items-center justify-center gap-3">
        <span className="text-[11px] uppercase tracking-widest text-slate-600">Release</span>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded">
          <span className="text-[13px] text-cyan-300 font-bold">{RUN.release_id}</span>
          <span className="text-slate-700">·</span>
          <span className="text-[12px] text-slate-400">{selectedRuns.length} run{selectedRuns.length !== 1 ? 's' : ''} merged</span>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button className="text-[11px] px-2.5 py-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded">Scan</button>
        <button className="text-[11px] px-2.5 py-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded">⚙</button>
      </div>
    </header>
  );
}

function StatusStrip() {
  const { counts, sizeEst, selectedRuns, anonymize } = useAppState();
  const totalRaw = selectedRuns.reduce((a, r) => a + r.image_count, 0);
  const totalAccepted = selectedRuns.reduce((a, r) => a + r.accepted, 0);
  const items = [
    { tone: 'green', k: 'Runs', v: `${selectedRuns.length} merged` },
    { tone: 'green', k: 'Raw', v: `${totalRaw.toLocaleString()}` },
    { tone: 'green', k: 'Accepted', v: `${totalAccepted}` },
    { tone: 'cyan', k: 'Selected', v: `${counts.images}` },
    { tone: 'slate', k: 'Est.', v: `${sizeEst.total.toFixed(0)} MB` },
    { tone: anonymize.strip_timestamps ? 'green' : 'amber', k: 'Privacy', v: anonymize.strip_timestamps ? 'timestamps stripped' : 'timestamps exposed' },
  ];
  return (
    <div className="h-8 bg-slate-900/50 border-b border-slate-800 flex items-center gap-6 px-4 shrink-0 overflow-x-auto no-scrollbar">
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
