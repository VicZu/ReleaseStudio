import React from 'react'

// Status dot
function Dot({ tone = 'slate' }) {
  const map = {
    green: 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,.6)]',
    blue: 'bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,.6)]',
    amber: 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,.6)]',
    red: 'bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,.6)]',
    slate: 'bg-slate-600',
    cyan: 'bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,.6)]',
  };
  return <span className={`inline-block w-1.5 h-1.5 rounded-full ${map[tone]}`} />;
}

// Small chip / badge
function Chip({ tone = 'slate', children, className = '', title }) {
  const map = {
    green: 'bg-emerald-950/50 text-emerald-300 border-emerald-800/70',
    blue: 'bg-sky-950/50 text-sky-300 border-sky-800/70',
    amber: 'bg-amber-950/50 text-amber-300 border-amber-800/70',
    red: 'bg-rose-950/50 text-rose-300 border-rose-800/70',
    slate: 'bg-slate-800/70 text-slate-400 border-slate-700',
    cyan: 'bg-cyan-950/50 text-cyan-300 border-cyan-800/70',
    violet: 'bg-violet-950/50 text-violet-300 border-violet-800/70',
  };
  return (
    <span title={title} className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border leading-none whitespace-nowrap ${map[tone]} ${className}`}>
      {children}
    </span>
  );
}

// Section card
function Card({ title, right, children, className = '', dense = false }) {
  return (
    <section className={`bg-slate-900 border border-slate-800 rounded ${className}`}>
      {title && (
        <header className="flex items-center justify-between px-3 py-2 border-b border-slate-800/80">
          <h3 className="text-[11px] uppercase tracking-[0.15em] text-slate-500">{title}</h3>
          {right}
        </header>
      )}
      <div className={dense ? 'p-0' : 'p-3'}>{children}</div>
    </section>
  );
}

// Checkbox row
function CheckRow({ checked, onChange, children, disabled, right, tone = 'cyan', note }) {
  const tmap = {
    cyan: 'checked:bg-cyan-500 checked:border-cyan-400',
    emerald: 'checked:bg-emerald-500 checked:border-emerald-400',
    amber: 'checked:bg-amber-500 checked:border-amber-400',
  };
  return (
    <label className={`flex items-center gap-2.5 py-1.5 text-[12.5px] ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:text-slate-200 text-slate-300'}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className={`appearance-none shrink-0 w-3.5 h-3.5 rounded-sm border border-slate-600 bg-slate-950 relative ${tmap[tone]} after:absolute after:inset-0 after:flex after:items-center after:justify-center after:text-[10px] after:leading-none after:text-slate-950 after:font-bold checked:after:content-['✓']`}
      />
      <span className="flex-1 flex items-center gap-2">{children}</span>
      {right}
      {note && <span className="text-[10px] text-slate-500">{note}</span>}
    </label>
  );
}

// Segmented button group
// Options can be strings, {value, label} or {value, label, disabled, title}
function Segmented({ options, value, onChange, size = 'sm' }) {
  const pad = size === 'xs' ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1 text-[11px]';
  return (
    <div className="inline-flex bg-slate-950 border border-slate-800 rounded overflow-hidden">
      {options.map(opt => {
        const v        = typeof opt === 'string' ? opt : opt.value;
        const l        = typeof opt === 'string' ? opt : opt.label;
        const disabled = typeof opt === 'object' && opt.disabled;
        const tip      = typeof opt === 'object' && opt.title;
        const active   = v === value;
        return (
          <button
            key={v}
            onClick={() => !disabled && onChange(v)}
            title={tip || undefined}
            className={`${pad} uppercase tracking-wider transition-colors border-r border-slate-800 last:border-r-0 ${
              disabled
                ? 'text-slate-700 cursor-not-allowed'
                : active
                  ? 'bg-cyan-500/15 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

// Filter pill (multi-select)
function Pill({ active, onClick, children, tone = 'slate' }) {
  const on = {
    slate: 'bg-slate-700 text-slate-100 border-slate-600',
    green: 'bg-emerald-600/30 text-emerald-200 border-emerald-600/60',
    red: 'bg-rose-600/30 text-rose-200 border-rose-600/60',
    amber: 'bg-amber-600/30 text-amber-200 border-amber-600/60',
    cyan: 'bg-cyan-600/30 text-cyan-200 border-cyan-600/60',
  };
  return (
    <button
      onClick={onClick}
      className={`text-[11px] px-2 py-[3px] rounded border transition-colors ${active ? on[tone] : 'bg-slate-900/60 text-slate-500 border-slate-800 hover:text-slate-300 hover:border-slate-700'}`}
    >
      {children}
    </button>
  );
}

// Thumb — shows real image when src_url present, CSS gradient fallback otherwise.
// Pass displaySrc to override the URL (e.g. overlay_url or crop_url for different view modes).
function Thumb({ img, displaySrc, size = 'md', overlay = false, selected = false, highlight = false, onClick }) {
  const dims = size === 'xs' ? 'h-14' : size === 'sm' ? 'h-24' : size === 'lg' ? 'h-full' : 'h-28';
  const border = selected ? 'border-cyan-400 ring-1 ring-cyan-400/60' : highlight ? 'border-slate-700' : 'border-slate-800';
  const base = `relative ${dims} rounded overflow-hidden border ${border} ${onClick ? 'cursor-pointer hover:border-slate-600' : ''} transition-colors group`;

  const src = displaySrc || (img && img.src_url);
  if (src) {
    return (
      <div onClick={onClick} className={base} style={{ background: '#0f172a' }}>
        <img src={src} alt={img?.id} className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
        {/* No annotation badge for non-annotated images in overlay modes */}
        {overlay && img && !img.has_annotation && (
          <div className="absolute inset-0 flex items-end justify-start p-1">
            <span className="text-[8px] text-slate-600 bg-slate-950/70 px-1 rounded leading-none">no ann</span>
          </div>
        )}
      </div>
    );
  }

  const { hue = 220, intensity = 0.5 } = img || {};
  const bgColor = `hsl(${hue} 70% ${10 + intensity * 20}%)`;
  const glow = `hsl(${hue} 95% ${40 + intensity * 20}%)`;
  return (
    <div onClick={onClick} className={base} style={{ background: bgColor }}>
      <div className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[8px]"
           style={{ width: '85%', height: '55%', background: `radial-gradient(ellipse at center, ${glow} 0%, transparent 70%)`, opacity: 0.9 }} />
      <div className="absolute left-1/2 top-[55%] -translate-x-1/2 -translate-y-1/2 w-[55%] h-[30%] rounded-[3px] shadow-[0_8px_18px_rgba(0,0,0,.6)]"
           style={{ background: 'linear-gradient(180deg, #1a2333 0%, #0b1220 100%)' }}>
        <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-1 rounded-sm opacity-40" style={{ background: '#334155' }} />
        <div className="absolute right-1 top-1 w-1 h-1 rounded-full bg-red-400/70" />
      </div>
    </div>
  );
}

// Large preview stage (detail mode).
// mode: 'raw' | 'resized' | 'crop' | 'overlay' | 'raw+overlay' | 'customer'
function PreviewStage({ img, mode }) {
  // SAM annotation loaded lazily for RAW+OVERLAY live render
  const [ann, setAnn] = React.useState(null);
  React.useEffect(() => {
    if (mode === 'raw+overlay' && img?.annotation_url) {
      fetch(img.annotation_url).then(r => r.json()).then(setAnn).catch(() => setAnn(null));
    } else {
      setAnn(null);
    }
  }, [mode, img?.annotation_url]);

  if (img && img.src_url) {
    // Pick display URL per mode
    let displaySrc = img.src_url;
    if (mode === 'overlay' && img.overlay_url)   displaySrc = img.overlay_url;
    if (mode === 'crop'    && img.crop_url)       displaySrc = img.crop_url;

    const isResized = mode === 'resized' || mode === 'customer';
    const isLiveOverlay = mode === 'raw+overlay';

    return (
      <div className="relative w-full h-full rounded overflow-hidden border border-slate-800 bg-slate-950">
        <img
          src={displaySrc}
          alt={img.id}
          className="absolute inset-0 w-full h-full object-contain"
          onError={e => { if (displaySrc !== img.src_url) e.target.src = img.src_url; }}
        />

        {/* RAW+OVERLAY: live SVG polygon render using sam3 data.
            viewBox matches native image dimensions → SVG scales with object-contain perfectly. */}
        {isLiveOverlay && ann && (
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox={`0 0 ${ann.image_width} ${ann.image_height}`}
            preserveAspectRatio="xMidYMid meet"
          >
            {/* Crop ROI — dashed amber rectangle */}
            {ann.crop_roi && (
              <rect
                x={ann.crop_roi.x} y={ann.crop_roi.y}
                width={ann.crop_roi.w} height={ann.crop_roi.h}
                fill="none" stroke="rgba(245,158,11,0.85)" strokeWidth={6} strokeDasharray="22 10"
              />
            )}
            {/* Segmentation mask polygon — cyan fill */}
            {ann.sam3_masks_polygon?.[0] && (
              <polygon
                points={ann.sam3_masks_polygon[0].map(([x, y]) => `${x},${y}`).join(' ')}
                fill="rgba(56,189,248,0.22)"
                stroke="rgba(56,189,248,0.9)"
                strokeWidth={4}
                strokeLinejoin="round"
              />
            )}
            {/* Bounding box — cyan outline */}
            {ann.sam3_bboxes_xywh?.[0] && (() => {
              const [bx, by, bw, bh] = ann.sam3_bboxes_xywh[0];
              return <rect x={bx} y={by} width={bw} height={bh} fill="none" stroke="rgba(56,189,248,0.7)" strokeWidth={3} />;
            })()}
            {/* Class label above bbox */}
            {ann.class_name && ann.sam3_bboxes_xywh?.[0] && (() => {
              const [bx, by] = ann.sam3_bboxes_xywh[0];
              const score = ann.sam3_score != null ? ` · ${ann.sam3_score.toFixed(2)}` : '';
              return (
                <>
                  <rect x={bx} y={by - 36} width={ann.class_name.length * 14 + 80} height={34}
                    fill="rgba(14,165,233,0.9)" rx={4} />
                  <text x={bx + 6} y={by - 10} fill="#0f172a" fontSize={24} fontFamily="monospace" fontWeight="bold">
                    {ann.class_name}{score}
                  </text>
                </>
              );
            })()}
          </svg>
        )}

        {/* Mode-aware availability badge (top-right corner) */}
        {mode === 'crop' && (
          img.has_crop
            ? <div className="absolute top-2 right-2 text-[9px] text-emerald-400 bg-slate-950/80 border border-emerald-900/60 rounded px-2 py-0.5 backdrop-blur">crop</div>
            : <div className="absolute top-2 right-2 text-[9px] text-slate-500 bg-slate-950/80 border border-slate-800 rounded px-2 py-0.5 backdrop-blur">no crop · showing raw</div>
        )}
        {mode === 'overlay' && (
          img.overlay_url
            ? <div className="absolute top-2 right-2 text-[9px] text-emerald-400 bg-slate-950/80 border border-emerald-900/60 rounded px-2 py-0.5 backdrop-blur">overlay</div>
            : <div className="absolute top-2 right-2 text-[9px] text-slate-500 bg-slate-950/80 border border-slate-800 rounded px-2 py-0.5 backdrop-blur">no overlay · showing raw</div>
        )}
        {mode === 'raw+overlay' && !img.has_annotation && (
          <div className="absolute top-2 right-2 text-[9px] text-slate-500 bg-slate-950/80 border border-slate-800 rounded px-2 py-0.5 backdrop-blur">not annotated</div>
        )}

        {/* Resized badge */}
        {isResized && (
          <div className="absolute right-2 top-2 text-[10px] text-cyan-300 bg-slate-950/70 border border-cyan-900/70 rounded px-2 py-0.5 backdrop-blur">
            resized → 1920px longest
          </div>
        )}

        {/* Corner metadata bar */}
        <div className="absolute left-2 bottom-2 flex items-center gap-1.5 text-[10px] text-slate-300 bg-slate-950/80 border border-slate-800 rounded px-2 py-0.5 backdrop-blur">
          <span className="text-slate-500">{img.id}</span>
          <span className="text-slate-700">·</span>
          <span className="font-mono text-[9px] text-slate-400">{img.run_id}</span>
          {img.light && img.light !== 'none' && <><span className="text-slate-700">·</span><span>{img.light}</span></>}
        </div>
      </div>
    );
  }

  // ── CSS gradient fallback (no real image) ────────────────────────────────────
  const { hue = 220, intensity = 0.5 } = img || {};
  const bgColor = `hsl(${hue} 70% ${10 + intensity * 20}%)`;
  const glow = `hsl(${hue} 95% ${40 + intensity * 20}%)`;
  const isCrop = mode === 'crop';
  const isResized = mode === 'resized' || mode === 'customer';
  return (
    <div className="relative w-full h-full rounded overflow-hidden border border-slate-800" style={{ background: bgColor }}>
      <div className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[30px]"
           style={{ width: '70%', height: '55%', background: `radial-gradient(ellipse at center, ${glow} 0%, transparent 70%)`, opacity: 0.95 }} />
      <div className="absolute left-1/2 top-[55%] -translate-x-1/2 -translate-y-1/2 rounded-[6px] shadow-[0_20px_50px_rgba(0,0,0,.75)]"
           style={{ width: isCrop ? '68%' : '48%', height: isCrop ? '38%' : '26%', background: 'linear-gradient(180deg, #1a2333 0%, #0b1220 100%)' }}>
        <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-2 rounded opacity-40" style={{ background: '#334155' }} />
        <div className="absolute right-3 top-3 w-2 h-2 rounded-full bg-red-400/80" />
      </div>
      <div className="absolute left-2 bottom-2 flex items-center gap-1.5 text-[10px] text-slate-300 bg-slate-950/70 border border-slate-800 rounded px-2 py-0.5 backdrop-blur">
        <span className="text-slate-500">{img?.id}</span>
        <span className="text-slate-700">·</span>
        <span>{img?.light}</span>
      </div>
      {isResized && (
        <div className="absolute right-2 bottom-2 text-[10px] text-cyan-300 bg-slate-950/70 border border-cyan-900/70 rounded px-2 py-0.5 backdrop-blur">
          resized → 1920 longest
        </div>
      )}
    </div>
  );
}

export { Dot, Chip, Card, CheckRow, Segmented, Pill, Thumb, PreviewStage };
