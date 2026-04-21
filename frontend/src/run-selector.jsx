import React from 'react'
import { useAppState } from './state.jsx'

const API = 'http://localhost:8002';

// ── Hover preview popup (fixed to viewport, no clipping) ─────────────────────
function HoverPreview({ run, anchorRect }) {
  if (!run || !anchorRect) return null;
  const POPUP_W = 208;
  const POPUP_H = 190; // image + text
  // Place to right of anchor; flip left if near edge
  const left = anchorRect.right + 12 + POPUP_W > window.innerWidth
    ? anchorRect.left - POPUP_W - 12
    : anchorRect.right + 12;
  const top = Math.max(8, Math.min(anchorRect.top - 20, window.innerHeight - POPUP_H - 8));

  return (
    <div
      className="fixed z-[300] pointer-events-none bg-slate-900 border border-slate-700 rounded-lg shadow-2xl overflow-hidden"
      style={{ left, top, width: POPUP_W }}
    >
      <div className="relative bg-slate-950" style={{ height: 130 }}>
        <img
          src={`${API}/api/release/images/${run.run_id}/images/IMG000001.jpg`}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
          onError={e => { e.target.style.display = 'none'; }}
        />
        {run.annotation_present && (
          <span className="absolute top-1.5 right-1.5 text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-800/70 text-emerald-300 leading-none">
            annotated
          </span>
        )}
      </div>
      <div className="px-2.5 py-2">
        <div className="text-[11px] text-slate-200 truncate leading-snug">{run.project || run.run_id}</div>
        <div className="text-[9px] text-slate-500 font-mono mt-0.5">{run.run_id}</div>
        <div className="text-[9px] text-slate-600 mt-1">{run.image_count} images</div>
      </div>
    </div>
  );
}

// ── Single table row ──────────────────────────────────────────────────────────
function RunTableRow({ run, selected, onToggle, onHoverStart, onHoverEnd, onOpenFolder }) {
  const rowCls = selected
    ? 'bg-cyan-950/25 hover:bg-cyan-950/35'
    : 'hover:bg-slate-900/60';

  const Dash = () => <span className="text-slate-700">—</span>;

  return (
    <tr
      className={`border-b border-slate-800/40 cursor-pointer transition-colors ${rowCls}`}
      onClick={onToggle}
      onDoubleClick={onToggle}
    >
      {/* Checkbox */}
      <td className="w-9 px-3 py-2.5" onClick={e => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          className="appearance-none w-3.5 h-3.5 rounded-sm border border-slate-600 bg-slate-950 relative
            checked:bg-cyan-500 checked:border-cyan-400
            after:absolute after:inset-0 after:flex after:items-center after:justify-center
            after:text-[10px] after:leading-none after:text-slate-950 after:font-bold
            checked:after:content-['✓'] cursor-pointer"
        />
      </td>

      {/* RUN ID — hover triggers preview */}
      <td className="px-3 py-2.5">
        <span
          className="font-mono text-[11px] text-slate-300 whitespace-nowrap"
          onMouseEnter={e => onHoverStart(run, e.currentTarget.getBoundingClientRect())}
          onMouseLeave={onHoverEnd}
        >
          {run.run_id}
        </span>
      </td>

      {/* IMAGES */}
      <td className="px-3 py-2.5 text-right tabular-nums text-[12px] text-slate-300 whitespace-nowrap">
        {run.image_count}
      </td>

      {/* ANNOTATED */}
      <td className="px-3 py-2.5 text-right tabular-nums text-[12px] whitespace-nowrap">
        {run.annotation_present
          ? <span className="text-emerald-300">{run.annotated ?? run.image_count}</span>
          : <Dash />}
      </td>

      {/* ACCEPTED */}
      <td className="px-3 py-2.5 text-right tabular-nums text-[12px] whitespace-nowrap">
        {run.accepted > 0
          ? <span className="text-emerald-300">{run.accepted}</span>
          : <Dash />}
      </td>

      {/* REJECTED */}
      <td className="px-3 py-2.5 text-right tabular-nums text-[12px] whitespace-nowrap">
        {run.rejected > 0
          ? <span className="text-rose-400">{run.rejected}</span>
          : <Dash />}
      </td>

      {/* CAPTURE NAME — also hover triggers preview */}
      <td className="px-3 py-2.5 max-w-0 w-full">
        <span
          className="block truncate text-[12px] text-slate-200"
          style={{ maxWidth: 320 }}
          onMouseEnter={e => onHoverStart(run, e.currentTarget.getBoundingClientRect())}
          onMouseLeave={onHoverEnd}
        >
          {run.project && run.project !== run.run_id ? run.project : <span className="text-slate-500 italic">no name</span>}
        </span>
      </td>

      {/* Actions */}
      <td className="px-3 py-2.5 whitespace-nowrap text-right" onClick={e => e.stopPropagation()}>
        <button
          onClick={() => onOpenFolder(run.run_id)}
          title="Open folder in Explorer"
          className="text-[9px] text-slate-600 hover:text-cyan-400 border border-transparent hover:border-slate-700 rounded px-1.5 py-0.5 transition-colors"
        >
          open
        </button>
      </td>
    </tr>
  );
}

// ── Main drawer ───────────────────────────────────────────────────────────────
function RunSelectorDrawer() {
  const { runs, setRuns, runSelectorOpen, setRunSelectorOpen, openRunFolder, backendConnected, runsError } = useAppState();

  // Local pending selection — a Set of run_ids
  const [pending, setPending] = React.useState(new Set());
  const [search, setSearch] = React.useState('');

  // Hover preview state
  const [hoverInfo, setHoverInfo] = React.useState(null); // { run, rect }
  const hoverTimer = React.useRef(null);

  // Sync pending with current selection when drawer opens
  React.useEffect(() => {
    if (runSelectorOpen) {
      setPending(new Set(runs.filter(r => r.selected).map(r => r.run_id)));
      setSearch('');
      setHoverInfo(null);
    }
  }, [runSelectorOpen]);

  const toggle = React.useCallback((run_id) => {
    setPending(p => {
      const n = new Set(p);
      n.has(run_id) ? n.delete(run_id) : n.add(run_id);
      return n;
    });
  }, []);

  const apply = () => {
    setRuns(rs => rs.map(r => ({ ...r, selected: pending.has(r.run_id) })));
    setRunSelectorOpen(false);
  };

  const cancel = () => setRunSelectorOpen(false);

  const handleHoverStart = React.useCallback((run, rect) => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setHoverInfo({ run, rect }), 180);
  }, []);

  const handleHoverEnd = React.useCallback(() => {
    clearTimeout(hoverTimer.current);
    setHoverInfo(null);
  }, []);

  // Filter by search
  const filtered = React.useMemo(() => {
    if (!search.trim()) return runs;
    const q = search.toLowerCase();
    return runs.filter(r =>
      r.run_id.toLowerCase().includes(q) ||
      (r.project || '').toLowerCase().includes(q)
    );
  }, [runs, search]);

  const selectedCount = pending.size;
  const totalImages = runs.filter(r => pending.has(r.run_id)).reduce((a, r) => a + r.image_count, 0);

  if (!runSelectorOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
        onClick={cancel}
      />

      {/* Drawer panel */}
      <div className="fixed inset-x-0 z-50 flex flex-col bg-slate-950 border-t border-slate-700 shadow-2xl"
        style={{ top: 48, bottom: 48, margin: '0 auto', maxWidth: 1100, left: '50%', transform: 'translateX(-50%)', borderRadius: 8, borderWidth: 1 }}>

        {/* Header */}
        <div className="flex items-center gap-4 px-5 py-3 border-b border-slate-800 bg-slate-900/80 shrink-0">
          <h2 className="text-[11px] uppercase tracking-[0.2em] text-slate-400 shrink-0">Select Runs</h2>
          <div className="h-3.5 w-px bg-slate-700" />
          <span className="text-[11px] text-cyan-400 tabular-nums shrink-0">
            {selectedCount} selected · {totalImages.toLocaleString()} images
          </span>
          <div className="flex-1" />
          {/* Search */}
          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              placeholder="Search run ID or capture name…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              autoFocus
              className="pl-7 pr-3 py-1.5 w-72 bg-slate-950 border border-slate-700 rounded text-[12px] text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-700 transition-colors"
            />
          </div>
          <button onClick={cancel} className="text-slate-600 hover:text-slate-300 transition-colors p-1" title="Close">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Status banners */}
        {runsError && (
          <div className="px-5 py-2 bg-red-950/40 border-b border-red-900/50 text-[11px] text-red-400 shrink-0">{runsError}</div>
        )}
        {!backendConnected && !runsError && (
          <div className="px-5 py-2 bg-slate-900 border-b border-slate-800 text-[11px] text-slate-500 shrink-0">Connecting to backend…</div>
        )}

        {/* Table */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-900 border-b border-slate-800">
              <tr>
                <th className="w-9 px-3 py-2.5" />
                <th className="px-3 py-2.5 text-left text-[10px] uppercase tracking-wider text-slate-500 font-medium whitespace-nowrap">Run ID</th>
                <th className="px-3 py-2.5 text-right text-[10px] uppercase tracking-wider text-slate-500 font-medium whitespace-nowrap">Images</th>
                <th className="px-3 py-2.5 text-right text-[10px] uppercase tracking-wider text-slate-500 font-medium whitespace-nowrap">Annotated</th>
                <th className="px-3 py-2.5 text-right text-[10px] uppercase tracking-wider text-slate-500 font-medium whitespace-nowrap">Accepted</th>
                <th className="px-3 py-2.5 text-right text-[10px] uppercase tracking-wider text-slate-500 font-medium whitespace-nowrap">Rejected</th>
                <th className="px-3 py-2.5 text-left text-[10px] uppercase tracking-wider text-slate-500 font-medium">Capture Name</th>
                <th className="w-16 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-[12px] text-slate-600">
                    {search ? `No runs match "${search}"` : 'No runs available'}
                  </td>
                </tr>
              )}
              {filtered.map(run => (
                <RunTableRow
                  key={run.run_id}
                  run={run}
                  selected={pending.has(run.run_id)}
                  onToggle={() => toggle(run.run_id)}
                  onHoverStart={handleHoverStart}
                  onHoverEnd={handleHoverEnd}
                  onOpenFolder={openRunFolder}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-3 px-5 py-3 border-t border-slate-800 bg-slate-900/80 shrink-0">
          <span className="text-[11px] text-slate-600">
            {filtered.length !== runs.length
              ? `${filtered.length} of ${runs.length} runs shown`
              : `${runs.length} runs available`}
          </span>
          <div className="flex-1" />
          <button
            onClick={cancel}
            className="px-4 py-1.5 text-[11px] text-slate-400 border border-slate-700 rounded hover:border-slate-500 hover:text-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={apply}
            className="px-5 py-1.5 text-[11px] text-cyan-300 border border-cyan-800 bg-cyan-950/40 rounded hover:bg-cyan-900/50 transition-colors font-medium"
          >
            Apply Selection
          </button>
        </div>
      </div>

      {/* Hover preview — rendered outside drawer to avoid clipping */}
      {hoverInfo && (
        <HoverPreview run={hoverInfo.run} anchorRect={hoverInfo.rect} />
      )}
    </>
  );
}

export { RunSelectorDrawer };
