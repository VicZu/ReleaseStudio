import React from 'react'
// Mock data resembling a real Dataset Factory run.

// Aliased run IDs — NO dates/timestamps. The real timestamps live in backend but
// this app never shows them. Aliases double as the merge/release identity.
const RUNS = [
  { run_id: 'run-rpi-a', project: 'Raspberry Pi Mini PC Dataset', object_class: 'raspberry_pi_mini_pc',
    image_count: 2000, annotated: 200, accepted: 79, rejected: 21, resolution: '2241×1366',
    calibration_files: 2, selected: true },
  { run_id: 'run-rpi-b', project: 'Raspberry Pi Mini PC Dataset', object_class: 'raspberry_pi_mini_pc',
    image_count: 1600, annotated: 180, accepted: 64, rejected: 16, resolution: '2241×1366',
    calibration_files: 2, selected: true },
  { run_id: 'run-rpi-c', project: 'Raspberry Pi Mini PC Dataset', object_class: 'raspberry_pi_mini_pc',
    image_count: 1800, annotated: 160, accepted: 58, rejected: 20, resolution: '2241×1366',
    calibration_files: 2, selected: false },
  { run_id: 'run-router-a', project: 'D-LINK Router Dataset', object_class: 'dlink_router',
    image_count: 1080, annotated: 108, accepted: 71, rejected: 14, resolution: '2241×1366',
    calibration_files: 2, selected: false },
];

const RUN = { // composite/aggregate view — no timestamps exposed
  release_id: 'rpi-mini-pc-seg',
  project: 'Raspberry Pi Mini PC Dataset',
  object_class: 'raspberry_pi_mini_pc',
  calibration_files: 2,
  resolution: '2241×1366',
};

// ---------- Classes (mock taxonomy) ----------
// Real product would derive these from merged run labels. Seeded for predictable variety.
const CLASSES = [
  { id: 'raspberry_pi_mini_pc',     label: 'Raspberry Pi Mini PC',      count: 79, hue: 210 },
  { id: 'raspberry_pi_case_closed', label: 'RPi Case — closed',         count: 42, hue: 145 },
  { id: 'raspberry_pi_case_open',   label: 'RPi Case — open',           count: 38, hue:  25 },
  { id: 'heatsink_aluminum',        label: 'Heatsink — aluminum',       count: 31, hue: 200 },
  { id: 'heatsink_copper',          label: 'Heatsink — copper',         count: 24, hue:  18 },
  { id: 'sdcard_microsd_32gb',      label: 'microSD — 32 GB',           count: 27, hue:   0 },
  { id: 'power_adapter_usb_c',      label: 'Power adapter — USB-C',     count: 22, hue: 270 },
  { id: 'power_adapter_barrel',     label: 'Power adapter — barrel',    count: 19, hue: 300 },
  { id: 'ribbon_cable_csi',         label: 'Ribbon cable — CSI',        count: 16, hue:  45 },
  { id: 'ribbon_cable_dsi',         label: 'Ribbon cable — DSI',        count: 14, hue:  90 },
  { id: 'camera_module_v2',         label: 'Camera module — v2',        count: 18, hue: 175 },
  { id: 'camera_module_hq',         label: 'Camera module — HQ',        count: 12, hue: 185 },
];

// ---------- Variants (Kaggle's "branches") ----------
// Defaults cover the shapes a customer actually asks for: original, downscaled, cropped, meta-only.
const DEFAULT_VARIANTS = [
  { id: 'original',   name: 'original-size', enabled: true,
    transforms: { resize: null, crop: false, class_subset: null, include_overlays: false },
    purpose: 'Full-resolution training set', short: 'orig' },
  { id: 'resized100', name: '100x100',       enabled: true,
    transforms: { resize: { mode: 'square', value: 100 }, crop: false, class_subset: null, include_overlays: false },
    purpose: 'Lightweight classification baseline', short: '100²' },
  { id: 'crops',      name: 'cropped-roi',   enabled: false,
    transforms: { resize: { mode: 'longest', value: 512 }, crop: true, class_subset: null, include_overlays: false },
    purpose: 'ROI crops for detection fine-tuning', short: 'crop' },
  { id: 'subset3',    name: '3-class-subset', enabled: false,
    transforms: { resize: null, crop: false, class_subset: ['raspberry_pi_mini_pc','heatsink_aluminum','sdcard_microsd_32gb'], include_overlays: false },
    purpose: 'Benchmark subset — 3 high-sample classes', short: '3cls' },
  { id: 'meta',       name: 'meta-only',     enabled: false,
    transforms: { resize: null, crop: false, class_subset: null, include_overlays: false, meta_only: true },
    purpose: 'Annotations + manifest only, no images', short: 'meta' },
];

// ---------- Changelog (opaque version aliases, no dates) ----------
const CHANGELOG = [
  { version: 'REL-alpha-iso',   title: 'Initial release',                   tone: 'cyan',
    items: ['First internal distribution', '3 capture runs merged', 'SAM annotations only'] },
  { version: 'REL-beta-iso',    title: 'Added COCO export + subset variant', tone: 'blue',
    items: ['COCO JSON added alongside SAM', '3-class subset variant introduced', 'Overlay thickness reduced'] },
  { version: 'REL-gamma-iso',   title: 'Expanded class taxonomy',           tone: 'emerald',
    items: ['12 classes (was 5)', 'Added heatsinks + ribbon cables', 'Re-reviewed reject queue'] },
];

// ---------- License tiers (drives LICENSE file content + privacy defaults) ----------
const LICENSE_TIERS = [
  { id: 'open',         label: 'Open',         spdx: 'CC-BY-SA-4.0',  visibility: 'public',
    description: 'Public portal — anyone can download and redistribute under share-alike.',
    privacy_note: 'No stripping applied. Timestamps, EXIF, and filenames are unchanged.',
    privacy_defaults: { strip_timestamps: false, strip_exif: false, strip_capture_duration: false, strip_rig_ids: false, randomize_filenames: false } },
  { id: 'research',     label: 'Research',     spdx: 'QBOT-Research-1.0', visibility: 'request-gated',
    description: 'Academic / research use. Attribution + share-back on derivatives. Controlled access.',
    privacy_note: 'Timestamps, EXIF, and capture duration stripped. Filenames unchanged.',
    privacy_defaults: { strip_timestamps: true,  strip_exif: true,  strip_capture_duration: true,  strip_rig_ids: true,  randomize_filenames: false } },
  { id: 'commercial',   label: 'Commercial',   spdx: 'QBOT-Commercial-1.0', visibility: 'customer-only',
    description: 'Paid customer delivery. Per-customer EULA, NDA, no redistribution.',
    privacy_note: 'Full strip: timestamps, EXIF, rig IDs removed. Filenames randomized.',
    privacy_defaults: { strip_timestamps: true,  strip_exif: true,  strip_capture_duration: true,  strip_rig_ids: true,  randomize_filenames: true  } },
];

// ---------- Mock image library ----------
const LIGHTS = [
  { key: 'B-10%',    hue: 210, int: 0.25, label: 'Blue 10%'  },
  { key: 'B-50%',    hue: 210, int: 0.65, label: 'Blue 50%'  },
  { key: 'R-10%',    hue: 0,   int: 0.25, label: 'Red 10%'   },
  { key: 'R-50%',    hue: 0,   int: 0.65, label: 'Red 50%'   },
  { key: 'G-50%',    hue: 140, int: 0.65, label: 'Green 50%' },
  { key: 'G-70%',    hue: 140, int: 0.85, label: 'Green 70%' },
  { key: 'W-70%',    hue: 60,  int: 0.85, label: 'White 70%' },
  { key: 'Blackout', hue: 220, int: 0.05, label: 'Blackout'  },
];
const POSES = ['001', '002', '003', '004', '005'];

const IMAGES = Array.from({ length: 79 }, (_, i) => {
  const idx = i + 1;
  const light = LIGHTS[(i * 3 + 1) % LIGHTS.length];
  const pose = POSES[i % POSES.length];
  const cls = CLASSES[i % CLASSES.length];
  return {
    id: `IMG${String(idx).padStart(6,'0')}`,
    file: `IMG${String(idx).padStart(6,'0')}.jpg`,
    light: light.key,
    light_label: light.label,
    hue: cls.hue, // class-tinted so grid looks like distinct products
    light_hue: light.hue,
    intensity: light.int,
    pose,
    class_id: cls.id,
    status: 'accepted',
    has_annotation: true,
    has_crop: true,
    dim: '2241×1366',
    export_name: `IMG${String(idx).padStart(6,'0')}.jpg`,
  };
});

// ── Frontend logger ─────────────────────────────────────────────────────────
// Logs to browser console AND relays to BE → C:\dev\ReleaseStudio\logs\frontend.log
const _API_LOG = 'http://localhost:8002';
function felog(level, event, data = {}) {
  const ts = new Date().toISOString();
  const tag = `[FE][${level.toUpperCase()}] ${event}`;
  if (level === 'error') console.error(tag, data);
  else if (level === 'warn') console.warn(tag, data);
  else console.log(tag, data);
  fetch(`${_API_LOG}/api/release/felog`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ts, level, event, ...data }),
  }).catch(() => {}); // fire-and-forget — never block UI
}
// ─────────────────────────────────────────────────────────────────────────────

// Global app state
const StateCtx = React.createContext(null);
function useAppState() { return React.useContext(StateCtx); }

function AppStateProvider({ children }) {
  const [artifacts, setArtifacts] = React.useState({
    raw_images: true,
    resized: false,
    crops: false,
    overlays: true,
    ann_sam: true,
    ann_coco: false,
    ann_yolo: false,
    calibration: false,
    session_meta: true,
    internal_telemetry: false,
    readme: true,
    manifest: true,
    checksums: false,
    zip: true,
    folder: true,
    classes_file: true,   // classes.txt / dictionary.txt
    cover_image: true,    // pack cover image into release
    papers: false,        // attach supplementary PDFs
  });

  // filters
  const [statusFilter, setStatusFilter] = React.useState('accepted');
  const [lightFilter, setLightFilter] = React.useState(new Set());
  const [poseFilter, setPoseFilter] = React.useState(new Set());
  const [classFilter, setClassFilter] = React.useState(new Set()); // empty = all

  // release identity
  const [pkgName, setPkgName] = React.useState('rpi-components-360');
  const [pkgSubtitle, setPkgSubtitle] = React.useState('A multi-angle dataset of Raspberry Pi and components for classification and pose');
  const [pkgVersion, setPkgVersion] = React.useState('REL-gamma-iso');
  const [pkgLabel, setPkgLabel] = React.useState('QBOT Technologies');
  const [pkgDescription, setPkgDescription] = React.useState('Controlled-lighting turntable captures across 12 classes of Raspberry Pi and accessories. Accepted set only.');
  const [citation, setCitation] = React.useState('QBOT Technologies, RPi Components 360 dataset, 2026–');
  const [taskTypes, setTaskTypes] = React.useState(new Set(['classification', 'segmentation']));
  const [tags, setTags] = React.useState(['Image', 'Classification', 'Robotics', 'Industrial']);
  const [intendedUse, setIntendedUse] = React.useState('Model training and benchmarking for industrial component recognition, pose estimation, and multimodal grounding.');
  const [outOfScope, setOutOfScope] = React.useState('Not suitable for outdoor or cluttered-scene detection. Not a substitute for customer-specific capture.');
  const [provenance, setProvenance] = React.useState('Turntable rig · 3 rpm motor · Logitech C920 RGB · 8 controlled lighting profiles · white paper backdrop · flood-fill matting.');
  const [coverImageId, setCoverImageId] = React.useState('IMG000011');
  // coverSrc: explicit URL for the cover photo (object_reference or user-picked).
  // null → fall back to coverImageId lookup in IMAGES array (mock mode).
  const [coverSrc, setCoverSrc] = React.useState(null);
  const [updateCadence, setUpdateCadence] = React.useState('Monthly');

  // variants
  const [variants, setVariants] = React.useState(DEFAULT_VARIANTS);
  const toggleVariant = (id) => setVariants(vs => vs.map(v => v.id === id ? { ...v, enabled: !v.enabled } : v));
  const activeVariants = variants.filter(v => v.enabled);

  // splits (per-release default; variants inherit)
  const [splits, setSplits] = React.useState({ train: 70, val: 15, test: 15, seed: 42, stratified: true });

  // license tier
  const [licenseTier, setLicenseTier] = React.useState('commercial');
  const currentTier = LICENSE_TIERS.find(t => t.id === licenseTier);

  // classes
  const [classes, setClasses] = React.useState(CLASSES);

  // backend connection
  const API = 'http://localhost:8002';
  const [backendConnected, setBackendConnected] = React.useState(false);
  const [runsError, setRunsError] = React.useState(null);
  const [realImages, setRealImages] = React.useState([]);
  const RUN_HUES = [210, 145, 25, 200, 18, 0, 270, 300, 175, 300, 45, 90];

  // multi-run selection — starts empty; populated from BE on mount
  const [runs, setRuns] = React.useState([]);
  const toggleRun = (id) => setRuns(rs => rs.map(r => r.run_id === id ? { ...r, selected: !r.selected } : r));
  const selectedRuns = runs.filter(r => r.selected);

  // paths — editable in Advanced Settings (declared HERE, before any effect that reads them)
  const [runsRoot, setRunsRoot] = React.useState(String.raw`C:\dev\GLMCV\runs`);
  const [outputPath, setOutputPath] = React.useState(String.raw`C:\dev\ReleaseStudio\builds`);

  // fetch real runs from backend — re-runs when runsRoot changes
  React.useEffect(() => {
    const params = runsRoot ? `?runs_root=${encodeURIComponent(runsRoot)}` : '';
    fetch(`${API}/api/release/runs${params}`)
      .then(r => r.json())
      .then(data => {
        const mapped = data.runs.map(r => ({
          run_id: r.run_id,
          project: r.display_name || r.run_id,
          run_path: r.run_path,
          image_count: r.image_count,
          accepted: r.image_count,
          rejected: 0,
          annotated: r.annotation_present ? r.image_count : 0,
          resolution: 'unknown',
          calibration_files: 0,
          selected: false,
          annotation_present: r.annotation_present,
        }));
        setRuns(mapped);
        setBackendConnected(true);
      })
      .catch(err => setRunsError(`Backend not reachable: ${err.message}`));
  }, [runsRoot]); // re-fetch when runs root path changes

  // fetch frames + annotation assets when selected runs change.
  // RACE CONDITION FIX: each effect invocation owns a `cancelled` flag.
  // If the run selection changes before a slow fetch finishes, the cleanup
  // sets cancelled=true so the stale result is never written to state.
  React.useEffect(() => {
    if (!backendConnected || selectedRuns.length === 0) {
      felog('info', 'images_cleared', { reason: 'no_runs_selected' });
      setRealImages([]);
      return;
    }

    let cancelled = false;
    const runIds = selectedRuns.map(r => r.run_id);
    felog('info', 'frames_effect_start', { runs: runIds });

    Promise.all(
      selectedRuns.map((run, ri) => {
        felog('info', 'frames_fetch_start', { run_id: run.run_id });
        return Promise.all([
          fetch(`${API}/api/release/runs/${run.run_id}/frames`).then(r => r.json()),
          fetch(`${API}/api/release/runs/${run.run_id}/annotation_assets`).then(r => r.json()).catch(() => ({})),
        ]).then(([frames, assets]) => {
          const annSet     = new Set(assets.annotated || []);
          const overlaySet = new Set(assets.overlaid  || []);
          const cropSet    = new Set(assets.cropped   || []);
          felog('info', 'frames_loaded', {
            run_id: run.run_id,
            frames: frames.length,
            annotated: annSet.size, overlaid: overlaySet.size, cropped: cropSet.size,
          });
          return frames.map(f => {
            const filename = (f.image_rel_path || '').split('/').pop();
            const imageId = filename.replace(/\.jpe?g$/i, '');  // e.g. "IMG000001"
            const hasAnn     = annSet.has(imageId);
            const hasOverlay = overlaySet.has(imageId);
            const hasCrop    = cropSet.has(imageId);
            return {
              id: f.frame_id,
              file: filename,
              run_id: run.run_id,
              src_url: `${API}/api/release/images/${run.run_id}/${f.image_rel_path}`,
              overlay_url:    hasOverlay ? `${API}/api/release/images/${run.run_id}/overlays/${imageId}` : null,
              crop_url:       hasCrop    ? `${API}/api/release/images/${run.run_id}/crops/${imageId}`    : null,
              annotation_url: hasAnn     ? `${API}/api/release/annotations/${run.run_id}/${imageId}`     : null,
              hue: RUN_HUES[ri % RUN_HUES.length],
              intensity: 0.5,
              light: f.illumination_state_label || f.lighting_preset_id || 'none',
              light_label: f.illumination_state_label || f.lighting_preset_id || 'none',
              pose: String(f.turntable_step_idx ?? 0).padStart(3, '0'),
              class_id: '',
              status: 'accepted',
              has_annotation: hasAnn,
              has_crop: hasCrop,
              dim: f.camera_resolution || 'unknown',
              export_name: filename,
            };
          });
        }).catch(err => {
          felog('error', 'frames_fetch_error', { run_id: run.run_id, error: err.message });
          return [];
        });
      })
    ).then(arrays => {
      if (cancelled) {
        felog('warn', 'images_stale_discarded', { runs: runIds, reason: 'selection_changed_during_fetch' });
        return;
      }
      const allImages = arrays.flat();
      felog('info', 'images_committed', { count: allImages.length, runs: runIds });
      setRealImages(allImages);
    });

    // Cleanup: mark this effect invocation as stale when runs change again
    return () => {
      cancelled = true;
      felog('info', 'frames_effect_cancelled', { runs: runIds });
    };
  }, [selectedRuns.map(r => r.run_id).join(','), backendConnected]);

  // Auto-set cover to object_reference_full.jpg of the first selected run.
  // Set the URL immediately (no HEAD probe) — DataCardCover's onError handler
  // resets coverSrc to null if the image 404s, so no broken image is shown.
  React.useEffect(() => {
    if (selectedRuns.length === 0) { setCoverSrc(null); return; }
    const run_id = selectedRuns[0].run_id;
    setCoverSrc(`${API}/api/release/images/${run_id}/setup/object_reference/object_reference_full.jpg`);
  }, [selectedRuns.map(r => r.run_id).join(',')]);

  // anonymize — controlled by license tier but user-overridable
  const [anonymize, setAnonymize] = React.useState(LICENSE_TIERS.find(t => t.id === 'commercial').privacy_defaults);
  // When user changes license tier via UI, offer to reset defaults
  const applyTierPrivacyDefaults = (tierId) => {
    const tier = LICENSE_TIERS.find(t => t.id === tierId);
    if (tier) setAnonymize(tier.privacy_defaults);
  };

  // resize / annotation options (still available at release level; variants can override)
  const [resize, setResize] = React.useState({ mode: 'longest', value: 1920, format: 'JPG', quality: 90 });
  const [annFormat, setAnnFormat] = React.useState('SAM');
  const [overlayStyle, setOverlayStyle] = React.useState({ thickness: 2, opacity: 50, labels: true, color: 'class' });

  const [sampleSize, setSampleSize] = React.useState(25);

  // run selector drawer
  const [runSelectorOpen, setRunSelectorOpen] = React.useState(false);

  // view / tabs — new tabs added
  const [viewMode, setViewMode] = React.useState('raw+overlay');
  const [tab, setTab] = React.useState('preview'); // preview | datacard | classes | changelog | readme | tree | manifest
  const [gridOrDetail, setGridOrDetail] = React.useState('grid');
  const [selectedImg, setSelectedImg] = React.useState(null);
  const [compareMode, setCompareMode] = React.useState(false);

  // run filter shared between GridView and DetailView so they always navigate
  // the same image subset (prevents detail view jumping to a different run)
  const [runFilter, setRunFilter] = React.useState('all');

  // Reset run filter when the selected-runs set changes (stale run ID in filter)
  React.useEffect(() => {
    if (runFilter === 'all') return;
    const stillSelected = selectedRuns.some(r => r.run_id === runFilter);
    if (!stillSelected) setRunFilter('all');
  }, [selectedRuns.map(r => r.run_id).join(',')]);

  // readme sections
  const [readmeSections, setReadmeSections] = React.useState({
    overview: true, structure: true, image_format: true, annotation_format: true,
    calibration: false, usage: true, notes: true, license: true, checksums: false, contact: false,
  });
  const [readmeCustomized, setReadmeCustomized] = React.useState(false);

  // build state
  const [buildState, setBuildState] = React.useState('idle'); // idle | validating | building | success | failure
  const [buildProgress, setBuildProgress] = React.useState(0);
  const [buildStep, setBuildStep] = React.useState('');
  const [buildResult, setBuildResult] = React.useState(null);   // last successful build result from BE
  const [buildErrors, setBuildErrors] = React.useState([]);     // errors from last failed build

  // changelog (editable list)
  const [changelog, setChangelog] = React.useState(CHANGELOG);

  // filtered images — real when backend connected, empty otherwise
  const images = React.useMemo(() => {
    if (backendConnected) {
      return statusFilter === 'all' ? realImages : realImages.filter(i => i.status === 'accepted');
    }
    return [];
  }, [backendConnected, realImages, statusFilter]);

  // aggregate counts — used across variants
  const counts = React.useMemo(() => {
    const totalAccepted = selectedRuns.reduce((a, r) => a + r.accepted, 0);
    const img = statusFilter === 'accepted'
      ? Math.min(images.length, totalAccepted)
      : images.length * Math.max(1, selectedRuns.length);
    return {
      images: img,
      overlays: artifacts.overlays ? img : 0,
      annotations: artifacts.ann_sam || artifacts.ann_coco ? img : 0,
      calibration: artifacts.calibration ? selectedRuns.length * 2 : 0,
      runs: selectedRuns.length,
      classes: classFilter.size > 0 ? classFilter.size : classes.length,
    };
  }, [images, artifacts, selectedRuns, statusFilter, classes, classFilter]);

  // per-variant size estimates
  const variantSize = (v) => {
    const imgCount = counts.images;
    // cheap per-image size heuristics
    let perImg = 1.9; // raw
    if (v.transforms.meta_only) perImg = 0;
    else if (v.transforms.resize) {
      const s = v.transforms.resize.value;
      if (s <= 128) perImg = 0.015;
      else if (s <= 512) perImg = 0.18;
      else perImg = 0.4;
    }
    if (v.transforms.crop) perImg *= 0.5;
    const classFactor = v.transforms.class_subset ? Math.min(1, v.transforms.class_subset.length / Math.max(1, classes.length)) : 1;
    const imgs = imgCount * classFactor * perImg;
    const anns = (artifacts.ann_sam || artifacts.ann_coco) ? imgCount * classFactor * 0.32 : 0;
    return { images: imgs, annotations: anns, total: imgs + anns + 0.02 };
  };

  const sizeEst = React.useMemo(() => {
    let total = 0, images_mb = 0, annotations_mb = 0;
    activeVariants.forEach(v => {
      const s = variantSize(v);
      total += s.total;
      images_mb += s.images;
      annotations_mb += s.annotations;
    });
    const meta = 0.02 + (artifacts.cover_image ? 0.4 : 0) + (artifacts.papers ? 3.5 : 0);
    total += meta;
    return { images: images_mb, annotations: annotations_mb, meta, total, zip: total * 0.72, calibration: artifacts.calibration ? counts.calibration * 0.002 : 0 };
  }, [activeVariants, artifacts, counts]);

  // validation
  const validation = React.useMemo(() => {
    const checks = [];
    checks.push({ level: selectedRuns.length > 0 ? 'pass' : 'error',
      title: selectedRuns.length > 0 ? `${selectedRuns.length} source run${selectedRuns.length>1?'s':''} merged` : 'No source runs selected',
      detail: selectedRuns.map(r => r.run_id).join(' · ') || 'Select at least one run' });
    checks.push({ level: activeVariants.length > 0 ? 'pass' : 'error',
      title: activeVariants.length > 0 ? `${activeVariants.length} variant${activeVariants.length>1?'s':''} enabled` : 'No variants enabled',
      detail: activeVariants.map(v => v.name).join(' · ') || 'Enable at least one variant in the Variants panel' });
    if (counts.images > 0) checks.push({ level: 'pass', title: `${counts.images} approved images selected`, detail: `${counts.classes} classes · filter: accepted only` });
    else checks.push({ level: 'error', title: 'No images selected', detail: 'Relax filters or enable another status' });

    if (outputPath && outputPath.length > 3) checks.push({ level: 'pass', title: 'Output location writable', detail: outputPath });
    else checks.push({ level: 'error', title: 'Invalid output location', detail: 'Choose a folder to write to' });

    if (!pkgName.trim()) checks.push({ level: 'error', title: 'Package name empty', detail: 'Required for folder / ZIP name' });

    if (licenseTier === 'commercial' && !anonymize.strip_timestamps) checks.push({ level: 'warn', title: 'Commercial release without timestamp stripping', detail: 'Customer deliveries should hide capture timing' });

    if (artifacts.internal_telemetry) checks.push({ level: 'warn', title: 'Internal telemetry included', detail: 'Acknowledged — not recommended for customer release' });
    if (artifacts.zip) checks.push({ level: 'pass', title: 'ZIP archive will be created', detail: `Estimated ${sizeEst.zip.toFixed(0)} MB` });

    if (!artifacts.readme) checks.push({ level: 'warn', title: 'README.md disabled', detail: 'Recommended for all release tiers' });
    if (licenseTier !== 'open' && !pkgLabel.trim()) checks.push({ level: 'warn', title: 'No distributor label', detail: 'Research/commercial tiers should name the distributor' });

    return checks;
  }, [counts, artifacts, outputPath, pkgName, sizeEst, selectedRuns, anonymize, activeVariants, licenseTier, pkgLabel]);

  const hasErrors = validation.some(v => v.level === 'error');
  const hasWarnings = validation.some(v => v.level === 'warn');

  const toggleArtifact = (k) => setArtifacts(a => ({ ...a, [k]: !a[k] }));
  const openRunFolder = (run_id) => {
    fetch(`${API}/api/release/runs/${run_id}/open`, { method: 'POST' }).catch(console.error);
  };
  const toggleInSet = (set, setter, v) => {
    const n = new Set(set); if (n.has(v)) n.delete(v); else n.add(v); setter(n);
  };

  // ── Build trigger ──────────────────────────────────────────────────────────
  const triggerBuild = React.useCallback(async () => {
    if (hasErrors) return;
    setBuildState('building');
    setBuildProgress(0);
    setBuildStep('Starting…');
    setBuildErrors([]);
    setBuildResult(null);

    const payload = {
      runs: selectedRuns.map(r => ({
        run_id: r.run_id,
        display_name: r.project || r.run_id,
        image_count: r.image_count,
        annotation_present: Boolean(r.annotation_present),
        has_session_json: Boolean(r.has_session_json),
        frame_index_path: r.frame_index_path || '',
      })),
      pkg_name: pkgName,
      pkg_version: pkgVersion,
      pkg_distributor: pkgLabel,
      pkg_description: pkgDescription,
      citation,
      intended_use: intendedUse,
      out_of_scope: outOfScope,
      provenance,
      task_types: [...taskTypes],
      tags,
      license_tier: licenseTier,
      license_spdx: currentTier?.spdx || 'QBOT-Commercial-1.0',
      anonymize,
      splits,
      classes: classes.map(c => ({ id: c.id, label: c.label, count: c.count || 0 })),
      variants: variants.map(v => ({
        id: v.id,
        name: v.name,
        enabled: v.enabled,
        transforms: v.transforms,
        purpose: v.purpose,
        short: v.short,
      })),
      artifacts,
      cover_image_id: coverImageId,
      build_zip: Boolean(artifacts.zip),
      readme_sections: readmeSections,
      output_dir: outputPath || '',
      runs_root: runsRoot || '',
    };

    felog('info', 'build_trigger', { pkg: pkgName, runs: selectedRuns.length, variants: variants.filter(v=>v.enabled).length });

    let pollHandle = null;
    try {
      const res = await fetch(`${API}/api/release/build`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Build request failed (${res.status}): ${err}`);
      }
      const { job_id } = await res.json();

      // Poll for progress every 800 ms
      pollHandle = setInterval(async () => {
        try {
          const sr = await fetch(`${API}/api/release/build/${job_id}/status`);
          if (!sr.ok) return;
          const status = await sr.json();
          setBuildProgress(status.progress_pct || 0);
          setBuildStep(status.step || '');

          if (status.status === 'done') {
            clearInterval(pollHandle);
            setBuildState('success');
            setBuildResult(status.result || null);
            felog('info', 'build_done', { output: status.result?.output_path, images: status.result?.counts?.images });
          } else if (status.status === 'failed') {
            clearInterval(pollHandle);
            setBuildState('failure');
            setBuildErrors(status.result?.errors || ['Build failed — check server logs.']);
            felog('error', 'build_failed', { errors: status.result?.errors });
          }
        } catch (pollErr) {
          clearInterval(pollHandle);
          setBuildState('failure');
          setBuildErrors([`Polling error: ${pollErr.message}`]);
        }
      }, 800);

    } catch (err) {
      if (pollHandle) clearInterval(pollHandle);
      setBuildState('failure');
      setBuildErrors([err.message]);
      felog('error', 'build_trigger_error', { error: err.message });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedRuns, pkgName, pkgVersion, pkgLabel, pkgDescription,
    citation, intendedUse, outOfScope, provenance, taskTypes, tags,
    licenseTier, currentTier, anonymize, splits, classes, variants,
    artifacts, coverImageId, readmeSections, outputPath, runsRoot, hasErrors,
  ]);

  const value = {
    RUN, RUNS, runs, setRuns, toggleRun, selectedRuns,
    runSelectorOpen, setRunSelectorOpen,
    anonymize, setAnonymize, applyTierPrivacyDefaults,
    backendConnected, runsError, openRunFolder,
    IMAGES, LIGHTS, POSES, CLASSES: classes,
    LICENSE_TIERS, licenseTier, setLicenseTier, currentTier,
    variants, setVariants, toggleVariant, activeVariants, variantSize,
    splits, setSplits,
    changelog, setChangelog,
    citation, setCitation, taskTypes, setTaskTypes, tags, setTags,
    intendedUse, setIntendedUse, outOfScope, setOutOfScope, provenance, setProvenance,
    coverImageId, setCoverImageId, coverSrc, setCoverSrc, updateCadence, setUpdateCadence,
    pkgSubtitle, setPkgSubtitle,
    classFilter, setClassFilter,
    artifacts, setArtifacts, toggleArtifact,
    statusFilter, setStatusFilter,
    lightFilter, setLightFilter, poseFilter, setPoseFilter, toggleInSet,
    pkgName, setPkgName, pkgVersion, setPkgVersion, pkgLabel, setPkgLabel, pkgDescription, setPkgDescription,
    resize, setResize, annFormat, setAnnFormat, overlayStyle, setOverlayStyle,
    runsRoot, setRunsRoot, outputPath, setOutputPath, sampleSize, setSampleSize,
    viewMode, setViewMode, tab, setTab, gridOrDetail, setGridOrDetail,
    selectedImg, setSelectedImg, compareMode, setCompareMode,
    runFilter, setRunFilter,
    readmeSections, setReadmeSections, readmeCustomized, setReadmeCustomized,
    buildState, setBuildState, buildProgress, setBuildProgress,
    buildStep, setBuildStep, buildResult, setBuildResult, buildErrors, setBuildErrors,
    triggerBuild,
    images, counts, sizeEst, validation, hasErrors, hasWarnings,
  };

  return <StateCtx.Provider value={value}>{children}</StateCtx.Provider>;
}

export { AppStateProvider, useAppState };
