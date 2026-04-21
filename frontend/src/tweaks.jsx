import React from 'react'
import { useAppState } from './state.jsx'

// TWEAKS protocol for parent toolbar.
function Tweaks() {
  const s = useAppState();
  const [open, setOpen] = React.useState(false);
  const [available, setAvailable] = React.useState(false);

  React.useEffect(() => {
    const handler = (e) => {
      if (!e.data || typeof e.data !== 'object') return;
      if (e.data.type === '__activate_edit_mode') setOpen(true);
      if (e.data.type === '__deactivate_edit_mode') setOpen(false);
    };
    window.addEventListener('message', handler);
    setAvailable(true);
    window.parent.postMessage({ type: '__edit_mode_available' }, '*');
    return () => window.removeEventListener('message', handler);
  }, []);

  if (!open) return null;

  const setBuild = (v) => s.setBuildState(v);

  return (
    <div className="absolute bottom-20 right-4 w-80 bg-slate-900 border border-cyan-700/50 rounded-lg shadow-2xl z-50 overflow-hidden">
      <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center gap-2">
        <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
        <span className="text-[11px] uppercase tracking-widest text-cyan-300">Tweaks</span>
        <button onClick={() => setOpen(false)} className="ml-auto text-slate-500 hover:text-slate-200 text-xs">✕</button>
      </div>
      <div className="p-3 space-y-3 text-[11.5px]">
        <div>
          <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Build state</div>
          <div className="grid grid-cols-4 gap-1">
            {['idle','building','success','failure'].map(k => (
              <button key={k} onClick={() => { setBuild(k); if (k==='building') s.setBuildProgress(58); }}
                className={`py-1 rounded text-[10px] border ${s.buildState === k ? 'border-cyan-500 bg-cyan-950/40 text-cyan-200' : 'border-slate-800 text-slate-400 hover:text-slate-100'}`}>
                {k}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Center tab</div>
          <div className="grid grid-cols-4 gap-1">
            {[['preview','Preview'],['readme','README'],['tree','Tree'],['manifest','Manifest']].map(([k,l]) => (
              <button key={k} onClick={() => s.setTab(k)}
                className={`py-1 rounded text-[10px] border ${s.tab === k ? 'border-cyan-500 bg-cyan-950/40 text-cyan-200' : 'border-slate-800 text-slate-400 hover:text-slate-100'}`}>
                {l}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">View mode</div>
          <div className="grid grid-cols-3 gap-1">
            {[['raw','RAW'],['crop','CROP'],['overlay','OVERLAY'],['raw+overlay','RAW+OV'],['resized','RESIZED'],['customer','CUSTOMER']].map(([k,l]) => (
              <button key={k} onClick={() => s.setViewMode(k)}
                className={`py-1 rounded text-[10px] border ${s.viewMode === k ? 'border-cyan-500 bg-cyan-950/40 text-cyan-200' : 'border-slate-800 text-slate-400 hover:text-slate-100'}`}>
                {l}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Layout</div>
          <div className="grid grid-cols-2 gap-1">
            {[['grid','Grid'],['detail','Detail']].map(([k,l]) => (
              <button key={k} onClick={() => s.setGridOrDetail(k)}
                className={`py-1 rounded text-[10px] border ${s.gridOrDetail === k ? 'border-cyan-500 bg-cyan-950/40 text-cyan-200' : 'border-slate-800 text-slate-400 hover:text-slate-100'}`}>
                {l}
              </button>
            ))}
            <button onClick={() => s.setCompareMode(!s.compareMode)}
              className={`py-1 rounded text-[10px] border col-span-2 ${s.compareMode ? 'border-cyan-500 bg-cyan-950/40 text-cyan-200' : 'border-slate-800 text-slate-400 hover:text-slate-100'}`}>
              Compare mode {s.compareMode ? 'ON' : 'off'}
            </button>
          </div>
        </div>

        <div>
          <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1.5">Quick scenarios</div>
          <div className="space-y-1">
            <button
              onClick={() => s.setArtifacts(a => ({ ...a, raw_images: true, overlays: true, ann_sam: true, calibration: false, internal_telemetry: false, checksums: false, readme: true, manifest: true, zip: true, folder: true, resized: false, crops: false }))}
              className="w-full text-left px-2 py-1 rounded bg-slate-950 border border-slate-800 hover:border-cyan-700 text-slate-300 text-[10.5px]">
              ▸ Customer-safe preset
            </button>
            <button
              onClick={() => s.setArtifacts(a => ({ ...a, raw_images: true, overlays: true, ann_sam: true, ann_coco: true, calibration: true, internal_telemetry: true, checksums: true, readme: true, manifest: true, zip: true, folder: true }))}
              className="w-full text-left px-2 py-1 rounded bg-slate-950 border border-slate-800 hover:border-amber-700 text-amber-300 text-[10.5px]">
              ▸ Internal transfer (everything)
            </button>
            <button
              onClick={() => s.setArtifacts(a => ({ ...a, raw_images: false, resized: true, overlays: false, ann_sam: true, calibration: false, internal_telemetry: false }))}
              className="w-full text-left px-2 py-1 rounded bg-slate-950 border border-slate-800 hover:border-cyan-700 text-slate-300 text-[10.5px]">
              ▸ Lean — resized + SAM
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { Tweaks };
