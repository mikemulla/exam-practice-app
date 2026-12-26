// 3D region viewer (bones, muscles, attachment areas, nerves, vessels).
// Loaded lazily from App.jsx so three.js is only downloaded when this page opens.
// Each layer is its own small model file, fetched the first time it is switched on.
import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF, useProgress } from "@react-three/drei";
import * as THREE from "three";
import AnatomyTopBar from "./AnatomyTopBar";
import Studio from "./Studio";
import { useRegionStore } from "./regionStore";
import { KIND_LABEL, REGIONS, loadRegion, modelUrl, regionBase } from "./regions";
import { getBoneFusion } from "./boneFusionData";
import "./anatomy.css";
import "./region.css";

const SELECTED = new THREE.Color("#34d399"); // one clear colour for whatever is selected
const BLACK = new THREE.Color(0x000000);
const ORIGIN_COLOR = "#dc2626";
const INSERTION_COLOR = "#2563eb";
const FRONT = new THREE.Vector3(0, 0.1, 1).normalize(); // camera sits in front of the body

// ---- One layer (one model file) ---------------------------------------------
function Layer({ base, layer, data, onReady }) {
  // useGLTF(url, draco, meshopt): the files are meshopt-compressed.
  const { scene } = useGLTF(modelUrl(base, layer.file), false, true);
  const select = useRegionStore((s) => s.select);

  // Prepare once: every mesh gets its own material copy, so highlighting one never lights up another.
  // A part with two materials (muscle belly and tendon) arrives as a group of two meshes, so each
  // mesh is filed under its part's id: the name of its top-level node in the file.
  useEffect(() => {
    const parts = new Map(); // part id -> [meshes]
    scene.traverse((o) => {
      if (!o.isMesh) return;
      let top = o;
      while (top.parent && top.parent !== scene) top = top.parent;
      if (!o.userData.part) {
        // First time this mesh is seen (the loaded file is cached and reused if the page is reopened).
        o.userData.part = top.name;
        o.material = o.material.clone();
        // Attachment areas are coloured from the structure list (origin red, insertion blue).
        const patch = layer.id === "attachments" ? data.attachments[top.name] : null;
        if (patch) o.material.color.set(patch.kind === "origin" ? ORIGIN_COLOR : INSERTION_COLOR);
        o.userData.baseColor = o.material.color.clone();
      }
      o.visible = false; // stays hidden until the Appearance rules have run
      if (!parts.has(top.name)) parts.set(top.name, []);
      parts.get(top.name).push(o);
    });
    onReady(layer.id, parts);
  }, [scene, layer.id, data, onReady]);

  const onTap = (e) => {
    if (e.delta > 6) return; // the finger was dragging to turn the model, not tapping
    const mesh = e.object;
    if (!mesh.visible) return; // hidden parts can't be picked; the tap carries on to what's behind
    e.stopPropagation(); // only the nearest visible part counts
    const part = mesh.userData.part;
    const owner = layer.id === "attachments" ? data.attachments[part]?.of[0] : data.meshOwner[part];
    if (owner) select(data.byId[owner]);
  };

  return <primitive object={scene} onClick={onTap} />;
}

// A missing or broken model file shows a message instead of crashing the page.
class LayerErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    this.props.onError?.(`${this.props.label} could not be loaded (${err.message})`);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// ---- Visibility, highlight and see-through rules -----------------------------
function Appearance({ data, registry, tick }) {
  const layersOn = useRegionStore((s) => s.layersOn);
  const selectedId = useRegionStore((s) => s.selectedId);
  const isolate = useRegionStore((s) => s.isolate);
  const hidden = useRegionStore((s) => s.hidden);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const sel = selectedId ? data.byId[selectedId] : null;
    const selMeshes = new Set(sel?.meshes || []);
    const selPatches = new Set([...(sel?.origins || []), ...(sel?.insertions || [])]);
    const alone = Boolean(isolate && sel);
    const dropped = new Set(data.hiddenMeshes || []);

    for (const [layerId, parts] of Object.entries(registry.current)) {
      for (const [name, meshes] of parts) {
        let show;
        let opacity = 1;
        let glow = null; // null = no glow; "own" = the mesh's own colour
        let glowStrength = 1;
        let picked = false;
        if (layerId === "attachments") {
          const mine = selPatches.has(name);
          const owners = data.attachments[name]?.of || [];
          const ownerHidden = owners.length > 0 && owners.every((id) => hidden[id]);
          show = !dropped.has(name) && !ownerHidden && (mine || (layersOn.attachments && !alone));
          if (mine) {
            glow = "own";
            glowStrength = 0.45;
          }
        } else {
          const owner = data.meshOwner[name];
          picked = selMeshes.has(name);
          show = Boolean(layersOn[layerId]) && !hidden[owner];
          if (alone) {
            // Bones stay as the frame of reference; everything else gives way to the selection.
            if (layerId === "bones") opacity = sel.layer === "bones" && !picked ? 0.25 : 1;
            else show = picked;
          }
          if (picked) {
            glow = SELECTED;
            glowStrength = 0.3;
            // A selected muscle shown alone turns see-through so its attachment areas show on the bone.
            if (alone && sel.layer === "muscles") opacity = 0.45;
          }
        }
        const seeThrough = opacity < 1;
        for (const mesh of meshes) {
          const m = mesh.material;
          mesh.visible = show;
          if (m.transparent !== seeThrough) {
            m.transparent = seeThrough;
            m.needsUpdate = true;
          }
          m.opacity = opacity;
          m.depthWrite = !seeThrough;
          m.color.copy(picked ? SELECTED : mesh.userData.baseColor);
          m.emissive.copy(glow === "own" ? mesh.userData.baseColor : glow || BLACK);
          m.emissiveIntensity = glowStrength;
        }
      }
    }
    invalidate();
  }, [data, registry, tick, layersOn, selectedId, isolate, hidden, invalidate]);

  return null;
}

// ---- Camera: frame the region, or fly to the selection -----------------------
function CameraRig({ data }) {
  const focusTick = useRegionStore((s) => s.focusTick);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const invalidate = useThree((s) => s.invalidate);
  const framed = useRef(null); // the region data the camera was last framed for

  useEffect(() => {
    if (!controls) return;
    const { selectedId } = useRegionStore.getState();
    const sel = selectedId ? data.byId[selectedId] : null;
    const centre = new THREE.Vector3(...(sel ? sel.c : data.home.c));
    // Keep the current viewing direction when flying to a structure; use the front view for "reset".
    const home = FRONT.clone();
    if (data.homeView === "back") home.z *= -1; // regions best seen from behind
    // The first view of a region always starts from its home side, even when a link selects a structure.
    const firstView = framed.current !== data;
    framed.current = data;
    const dir = sel && !firstView ? camera.position.clone().sub(controls.target).normalize() : home;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanH = tanV * camera.aspect;
    let dist;
    if (sel) {
      const radius = Math.max(sel.r, 0.03);
      dist = (radius * 1.5) / Math.min(tanV, tanH);
    } else {
      // Fit the limb's height and width, whichever needs the camera further back (phones are tall and narrow).
      dist = Math.max(data.home.h / 2 / tanV, data.home.w / 2 / tanH) * 1.12 + data.home.d / 2;
    }
    controls.target.copy(centre);
    camera.position.copy(centre).addScaledVector(dir, dist);
    controls.update();
    invalidate();
  }, [focusTick, controls, camera, data, invalidate]);

  return null;
}

function LoadingNote() {
  const { active } = useProgress();
  return active ? <div className="rg-loading" role="status">Loading 3D model…</div> : null;
}

// ---- Panels -------------------------------------------------------------------
function StructureCard({ data }) {
  const selectedId = useRegionStore((s) => s.selectedId);
  const isolate = useRegionStore((s) => s.isolate);
  const { setIsolate, hide, select } = useRegionStore.getState();
  const s = selectedId ? data.byId[selectedId] : null;
  const has = (id) => data.layers.some((l) => l.id === id);

  if (!s) {
    return (
      <div className="rg-card">
        <p className="rg-hint">Tap any structure to name it. Drag to turn, pinch or scroll to zoom, drag with two fingers to move.</p>
        <p className="rg-legend">
          {has("attachments") && <span><i className="rg-dot rg-origin" /> Origin</span>}
          {has("attachments") && <span><i className="rg-dot rg-insertion" /> Insertion</span>}
          {has("nerves") && <span><i className="rg-dot rg-nerve" /> Nerve</span>}
          {has("vessels") && <span><i className="rg-dot rg-artery" /> Artery</span>}
          {has("vessels") && <span><i className="rg-dot rg-vein" /> Vein</span>}
        </p>
      </div>
    );
  }

  const isMuscle = s.kind === "muscle";
  const parts = s.meshes.length > 1 ? s.meshes.map((m) => data.partName(m, s)) : [];
  // The nerves and arteries named in the card, as buttons that switch that layer on and fly to them.
  const links = [...(s.nerveIds || []), ...(s.arteryIds || [])].map((id) => data.byId[id]).filter(Boolean);
  return (
    <div className="rg-card">
      <div className="rg-card-head">
        <div>
          <h2>{s.name}</h2>
          <p className="anat-muted anat-small">{KIND_LABEL[s.kind] || "Structure"} · {s.group}</p>
        </div>
        <button type="button" className="rg-x" onClick={() => select(null)} aria-label="Close">✕</button>
      </div>

      {s.card && (
        <dl className="rg-facts">
          {s.card.map(([label, text]) => (
            <div key={label}><dt>{label}</dt><dd>{text}</dd></div>
          ))}
        </dl>
      )}
      {s.layer === "bones" && (() => {
        const fusion = getBoneFusion(s.id, s.name);
        if (!fusion) return null;
        return (
          <dl className="rg-facts" style={{ marginTop: 10, padding: "8px 10px", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 10 }}>
            <div><dt style={{ color: "#b45309" }}>Primary centre</dt><dd>{fusion.primary}</dd></div>
            <div><dt style={{ color: "#b45309" }}>Secondary centre</dt><dd>{fusion.secondary}</dd></div>
            <div><dt style={{ color: "#b45309" }}>Fusion</dt><dd>{fusion.fuses}</dd></div>
            <div><dt style={{ color: "#b45309" }}>Clinical / forensic</dt><dd>{fusion.clinical}</dd></div>
          </dl>
        );
      })()}
      {s.card && (
        <p className="anat-small">
          <Link to={`/anatomy-notes/${data.region}#${s.id}`}>Read the {data.title.toLowerCase()} study notes</Link>
        </p>
      )}

      {links.length > 0 && (
        <div className="rg-links">
          <span className="anat-muted anat-small">Show on the model:</span>
          {links.map((l) => (
            <button key={l.id} type="button" className={`rg-link rg-${l.layer}`} onClick={() => select(l, true)}>{l.name}</button>
          ))}
        </div>
      )}

      {parts.length > 0 && <p className="anat-small"><span className="anat-muted">Parts:</span> {parts.join(", ")}</p>}
      {isMuscle && (
        <p className="rg-legend">
          <span><i className="rg-dot rg-origin" /> Origin{s.origins.length ? "" : " (not marked on this model)"}</span>
          <span><i className="rg-dot rg-insertion" /> Insertion{s.insertions.length ? "" : " (not marked on this model)"}</span>
        </p>
      )}

      <div className="rg-actions">
        <button type="button" className={isolate ? "on" : ""} aria-pressed={isolate} onClick={() => setIsolate(!isolate)}>
          {isolate ? "Show all" : isMuscle ? "Show attachments" : "Show alone"}
        </button>
        <button type="button" onClick={() => hide(s.id)}>Hide</button>
      </div>
    </div>
  );
}

function BrowseList({ data, onPick }) {
  const [query, setQuery] = useState("");
  const selectedId = useRegionStore((s) => s.selectedId);
  const q = query.trim().toLowerCase();
  const groups = useMemo(() => {
    const out = [];
    for (const layer of data.layers) {
      if (layer.id === "attachments") continue;
      const byGroup = new Map();
      for (const s of data.structures) {
        if (s.layer !== layer.id || (q && !s.name.toLowerCase().includes(q))) continue;
        if (!byGroup.has(s.group)) byGroup.set(s.group, []);
        byGroup.get(s.group).push(s);
      }
      for (const [group, items] of byGroup) out.push({ key: `${layer.id}:${group}`, title: `${layer.label}: ${group}`, items });
    }
    return out;
  }, [data, q]);

  return (
    <div className="rg-browse">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Biceps, median nerve, scaphoid"
        aria-label="Search structures"
      />
      {groups.length === 0 && <p className="anat-muted anat-small">Nothing matches “{query}”.</p>}
      {groups.map((g) => (
        // Groups start closed, except while searching.
        <details key={g.key + (q ? ":q" : "")} open={Boolean(q)}>
          <summary>{g.title} <span className="anat-muted">({g.items.length})</span></summary>
          <ul>
            {g.items.map((s) => (
              <li key={s.id}>
                <button type="button" className={s.id === selectedId ? "on" : ""} onClick={() => onPick(s)}>{s.name}</button>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

function CreditsSheet({ data, onClose }) {
  return (
    <div className="anat-sheet" role="dialog" aria-label="Model credits">
      <div className="anat-sheet-head">
        <strong>3D model credits</strong>
        <button type="button" onClick={onClose} aria-label="Close credits">✕</button>
      </div>
      {data.credits.map((c) => (
        <p key={c.title} className="anat-credit">
          <a href={c.link} target="_blank" rel="noreferrer">“{c.title}”</a> by {c.author}, licensed under{" "}
          <a href={c.licenseLink} target="_blank" rel="noreferrer">{c.license}</a>.
          {c.changes && <span className="anat-muted"> {c.changes}</span>}
        </p>
      ))}
      <p className="anat-credit anat-muted">
        {data.credits.some((c) => c.license.includes("BY-SA"))
          ? "Bambo's edited models on this page are shared under the same licence, CC BY-SA 4.0."
          : "Bambo's edited models on this page are shared under the same licence, CC BY 4.0."}
      </p>
    </div>
  );
}

// ---- Page -----------------------------------------------------------------------
// Adds quick look-up tables to the region file.
function prepare(raw) {
  const byId = {};
  const meshOwner = {};
  for (const s of raw.structures) {
    byId[s.id] = s;
    for (const m of s.meshes) meshOwner[m] = s.id;
  }
  // The starting view frames the limb itself, not the trunk bones kept for reference.
  const box = new THREE.Box3();
  for (const s of raw.structures) {
    if (s.layer !== "bones" || s.kind === "context") continue;
    const c = new THREE.Vector3(...s.c);
    box.expandByPoint(c.clone().addScalar(s.r * 0.6)).expandByPoint(c.clone().addScalar(-s.r * 0.6));
  }
  const size = box.getSize(new THREE.Vector3());
  const home = { c: box.getCenter(new THREE.Vector3()).toArray(), w: size.x, h: size.y, d: size.z };
  const partName = (mesh, s) => {
    const own = / \(left\)$/.test(s.name) ? mesh.replace(/-left$/, "") : mesh;
    const words = own.replace(/-muscles?$/, "").replace(/-of-hand$/, "").replace(/-/g, " ");
    const short = words.replace(new RegExp(`( of)? ${s.name.toLowerCase()}$`), "") || words;
    return short.charAt(0).toUpperCase() + short.slice(1);
  };
  return { ...raw, byId, meshOwner, partName, home };
}

export default function RegionViewer() {
  const { region } = useParams();
  const [params] = useSearchParams();
  const meta = REGIONS.find((r) => r.slug === region && r.ready);
  const [loaded, setLoaded] = useState(null); // { slug, data } or { slug, error }
  const [tick, setTick] = useState(0);
  const [errors, setErrors] = useState([]);
  const [sheet, setSheet] = useState(null); // "browse" | "credits" | null
  const registry = useRef({});
  const layersOn = useRegionStore((s) => s.layersOn);
  const need = useRegionStore((s) => s.everOn); // a layer's file is fetched the first time it is needed, then kept
  const hiddenCount = useRegionStore((s) => Object.keys(s.hidden).length);
  const { toggleLayer, select, unhideAll, resetView } = useRegionStore.getState();
  const base = regionBase(region);
  const data = loaded?.slug === region ? loaded.data : null;
  const loadError = loaded?.slug === region ? loaded.error : null;

  // Load the region's structure list, then apply ?layers= and ?show= from the link.
  const wanted = params.get("layers");
  const show = params.get("show");
  useEffect(() => {
    if (!meta) return undefined;
    let live = true;
    registry.current = {};
    loadRegion(region)
      .then((raw) => {
        if (!live) return;
        const d = prepare(raw);
        const asked = wanted ? wanted.split(",") : null;
        const on = Object.fromEntries(d.layers.map((l) => [l.id, asked ? asked.includes(l.id) : l.on]));
        const store = useRegionStore.getState();
        store.init(on, d.startHidden || []);
        if (show && d.byId[show]) store.select(d.byId[show], true);
        setLoaded({ slug: region, data: d });
      })
      .catch((err) => live && setLoaded({ slug: region, error: err.message }));
    return () => {
      live = false;
    };
  }, [region, meta, wanted, show]);

  const onReady = useCallback((layerId, meshes) => {
    registry.current[layerId] = meshes;
    setTick((n) => n + 1);
  }, []);
  const addError = (msg) => setErrors((e) => (e.includes(msg) ? e : [...e, msg]));
  const pick = (s) => {
    select(s, true);
    setSheet(null);
  };

  if (!meta) {
    return (
      <div className="anat-page rg-page">
        <AnatomyTopBar />
        <div className="rg-missing">
          <p>This region isn't available yet.</p>
          <Link to="/anatomy">Back to the anatomy library</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rg-page">
      <AnatomyTopBar />
      <div className="rg-bar">
        <Link to="/anatomy" className="rg-back">← Anatomy</Link>
        <h1>{meta.title} {data && <span className="anat-muted">({data.side.toLowerCase()})</span>}</h1>
        <button type="button" className="rg-browse-btn" onClick={() => setSheet("browse")}>Search</button>
      </div>

      <div className="rg-body">
        <aside className="rg-side" aria-label="Structures">
          {data && <BrowseList data={data} onPick={pick} />}
        </aside>

        <div className="rg-stage">
          <div className="anat-canvas">
            {data && (
              <Canvas
                frameloop="demand" // only redraw when something changes: kinder to phone batteries
                dpr={[1, 2]}
                camera={{ position: [0, 1.1, 3], fov: 35, near: 0.01, far: 50 }}
                onPointerMissed={() => select(null)} // tap empty space to deselect
              >
                <Studio />
                <Suspense fallback={null}>
                  {data.layers.filter((l) => need[l.id]).map((l) => (
                    <LayerErrorBoundary key={l.id} label={l.label} onError={addError}>
                      <Layer base={base} layer={l} data={data} onReady={onReady} />
                    </LayerErrorBoundary>
                  ))}
                </Suspense>
                <Appearance data={data} registry={registry} tick={tick} />
                <CameraRig data={data} />
                <OrbitControls makeDefault enableDamping minDistance={0.04} maxDistance={4} />
              </Canvas>
            )}
          </div>

          {data && (
            <div className="rg-chips" role="group" aria-label="Layers">
              {data.layers.map((l) => (
                <button key={l.id} type="button" className={layersOn[l.id] ? "on" : ""} aria-pressed={Boolean(layersOn[l.id])}
                  onClick={() => toggleLayer(l.id)}>
                  {l.label}
                </button>
              ))}
            </div>
          )}
          <div className="rg-tools">
            {hiddenCount > 0 && <button type="button" onClick={unhideAll}>Unhide {hiddenCount}</button>}
            <button type="button" onClick={resetView}>Reset view</button>
          </div>
          <LoadingNote />
          {!data && !loadError && <div className="rg-loading" role="status">Loading…</div>}
          {(loadError || errors.length > 0) && (
            <div className="anat-error">
              {loadError && <div>This region could not be loaded ({loadError}).</div>}
              {errors.map((e) => <div key={e}>{e}</div>)}
            </div>
          )}
        </div>

        <div className="rg-panel">
          {data && <StructureCard data={data} />}
          {data && <button type="button" className="anat-link" onClick={() => setSheet("credits")}>Model credits</button>}
        </div>
      </div>

      {sheet === "browse" && data && (
        <div className="anat-sheet rg-sheet" role="dialog" aria-label="Search structures">
          <div className="anat-sheet-head">
            <strong>Find a structure</strong>
            <button type="button" onClick={() => setSheet(null)} aria-label="Close search">✕</button>
          </div>
          <BrowseList data={data} onPick={pick} />
        </div>
      )}
      {sheet === "credits" && data && <CreditsSheet data={data} onClose={() => setSheet(null)} />}
    </div>
  );
}
