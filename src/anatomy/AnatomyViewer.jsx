// OBGYN fetal viewer: fetus + womb in 3D, with layer toggles, womb transparency,
// a gestational-week slider and tap-to-select. Loaded lazily from App.jsx so
// three.js is only downloaded by students who open this page.
import { Component, Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, OrbitControls, useBounds, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import StudentHeader from "../components/StudentHeader";
import { useAnatomyStore } from "./anatomyStore";
import growth from "./fetalGrowth.json";
import "./anatomy.css";

// ---- Model settings -------------------------------------------------------
// baseWeek: the gestational week the downloaded model shows (term = 40).
// hideMeshes: mesh names to hide (for example the womb model's own fetus).
// offset: nudge (in cm) if the fetus doesn't sit in the middle of the womb.
const MODELS = {
  fetus: { url: "/models/fetus.glb", baseWeek: 40, measure: "crl_cm", offset: [0, 0, 0] },
  uterus: { url: "/models/womb.glb", baseWeek: 40, measure: "uterus_cm", hideMeshes: [], offset: [0, 0, 0] },
};
const SYSTEM_LABEL = { fetus: "Fetus", uterus: "Womb" };
const HIGHLIGHT = new THREE.Color("#b45309");
const BLACK = new THREE.Color(0x000000);

// Look up one row of the growth table by week.
const rowFor = (week) => growth.weeks.find((r) => r.week === week) || growth.weeks[growth.weeks.length - 1];

// ---- One model ------------------------------------------------------------
function Model({ system }) {
  const cfg = MODELS[system];
  // useGLTF(url, draco, meshopt): both decoders are switched on.
  const { scene } = useGLTF(cfg.url, true, true);
  const visible = useAnatomyStore((s) => s.visibleSystems[system]);
  const opacity = useAnatomyStore((s) => s.opacity[system]);
  const week = useAnatomyStore((s) => s.gestationalWeek);
  const selected = useAnatomyStore((s) => s.selected);
  const select = useAnatomyStore((s) => s.select);

  // Prepare once: give every mesh its own material copy (so highlighting one
  // mesh never lights up another), centre the model, and work out the factor
  // that turns its file units into centimetres at its base week.
  const prepared = useMemo(() => {
    const hidden = new Set((cfg.hideMeshes || []).map((n) => n.toLowerCase()));
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
      o.userData.system = system;
      if (hidden.has(o.name.toLowerCase())) o.visible = false;
    });
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    scene.position.sub(center); // centre on the origin
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const cmPerUnit = rowFor(cfg.baseWeek)[cfg.measure] / maxDim;
    return { cmPerUnit };
  }, [scene, system, cfg]);

  // Scale for the chosen week: model size in cm x (length this week / length at base week).
  const scale = useMemo(() => {
    const ratio = rowFor(week)[cfg.measure] / rowFor(cfg.baseWeek)[cfg.measure];
    return prepared.cmPerUnit * ratio;
  }, [week, prepared, cfg]);

  // Apply opacity and the selection highlight to every material.
  useEffect(() => {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        m.transparent = opacity < 1;
        m.opacity = opacity;
        m.depthWrite = opacity > 0.6; // see-through layers shouldn't hide what's inside
        if (m.emissive) m.emissive.copy(selected?.id === o.uuid ? HIGHLIGHT : BLACK);
        m.needsUpdate = true;
      });
    });
  }, [scene, opacity, selected]);

  const onTap = (e) => {
    const mesh = e.object;
    if (!mesh.visible) return; // hidden parts (e.g. the womb's own fetus) can't be picked
    select({ id: mesh.uuid, name: mesh.name || "Unnamed part", system });
    // A see-through womb lets the tap fall through to the fetus behind it;
    // otherwise only the nearest mesh under the finger counts.
    if (!(system === "uterus" && opacity < 0.6)) e.stopPropagation();
  };

  return (
    <group visible={visible} scale={scale} position={cfg.offset}>
      <primitive object={scene} onClick={visible ? onTap : undefined} />
    </group>
  );
}

// Shows a friendly message instead of crashing when a model file is missing.
class ModelErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    this.props.onError?.(`${MODELS[this.props.system].url} could not be loaded (${err.message})`);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// "Reset view" button lives inside the canvas so it can reach the camera fitter.
function FitOnLoad({ resetSignal }) {
  const bounds = useBounds();
  useEffect(() => {
    bounds.refresh().clip().fit();
  }, [bounds, resetSignal]);
  return null;
}

// ---- Credits ----------------------------------------------------------------
function CreditsPanel({ onClose }) {
  const [credits, setCredits] = useState(null);
  useEffect(() => {
    fetch("/models/credits.json")
      .then((r) => r.json())
      .then(setCredits)
      .catch(() => setCredits([]));
  }, []);
  return (
    <div className="anat-sheet" role="dialog" aria-label="Model credits">
      <div className="anat-sheet-head">
        <strong>3D model credits</strong>
        <button type="button" onClick={onClose} aria-label="Close credits">✕</button>
      </div>
      {!credits && <p>Loading…</p>}
      {credits?.map((c) => (
        <p key={c.title} className="anat-credit">
          {c.link?.startsWith("https://") ? <a href={c.link} target="_blank" rel="noreferrer">“{c.title}”</a> : <>“{c.title}”</>}{" "}
          by {c.author}, licensed under{" "}
          {c.licenseLink ? <a href={c.licenseLink} target="_blank" rel="noreferrer">{c.license}</a> : c.license}.
          {c.changes && <span className="anat-muted"> {c.changes}</span>}
        </p>
      ))}
    </div>
  );
}

// ---- Page -------------------------------------------------------------------
export default function AnatomyViewer() {
  const { visibleSystems, opacity, selected, gestationalWeek } = useAnatomyStore();
  const { toggleSystem, setOpacity, setWeek, clearSelection } = useAnatomyStore();
  const [errors, setErrors] = useState([]);
  const [showCredits, setShowCredits] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const row = rowFor(gestationalWeek);
  const trimester = gestationalWeek <= 13 ? "1st" : gestationalWeek <= 27 ? "2nd" : "3rd";
  const addError = (msg) => setErrors((e) => (e.includes(msg) ? e : [...e, msg]));

  return (
    <div className="anat-page">
      <StudentHeader active="anatomy" />
      <div className="anat-stage">
        <div className="anat-canvas">
        <Canvas
          dpr={[1, 2]} // cap pixel ratio so phones stay smooth
          camera={{ position: [0, 0, 60], fov: 40, near: 0.1, far: 2000 }}
          onPointerMissed={clearSelection} // tap empty space to deselect
        >
          <ambientLight intensity={0.7} />
          <directionalLight position={[30, 40, 50]} intensity={1.6} />
          <directionalLight position={[-30, -20, -40]} intensity={0.5} />
          <Suspense fallback={null}>
            <Bounds margin={1.25}>
              {Object.keys(MODELS).map((system) => (
                <ModelErrorBoundary key={system} system={system} onError={addError}>
                  <Model system={system} />
                </ModelErrorBoundary>
              ))}
              <FitOnLoad resetSignal={resetSignal} />
            </Bounds>
          </Suspense>
          <OrbitControls makeDefault enableDamping enablePan={false} />
        </Canvas>
        </div>

        {selected && (
          <div className="anat-label" role="status">
            <span className="anat-muted">{SYSTEM_LABEL[selected.system]}</span> {selected.name}
          </div>
        )}
        {errors.length > 0 && (
          <div className="anat-error">{errors.map((e) => <div key={e}>{e}</div>)}</div>
        )}
      </div>

      <div className="anat-controls">
        <div className="anat-row anat-week">
          <label htmlFor="anat-week">
            Week <strong>{gestationalWeek}</strong> <span className="anat-muted">({trimester} trimester)</span>
          </label>
          <input id="anat-week" type="range" min={4} max={40} step={1} value={gestationalWeek}
            onChange={(e) => setWeek(Number(e.target.value))} />
          <div className="anat-muted anat-small">
            CRL ≈ {row.crl_cm} cm{row.crl_estimated ? " (est.)" : ""}
            {row.crown_heel_cm ? ` · crown–heel ≈ ${row.crown_heel_cm} cm` : ""} · uterus ≈ {row.uterus_cm} cm
          </div>
        </div>

        <div className="anat-row anat-toggles">
          {Object.keys(MODELS).map((system) => (
            <button key={system} type="button" aria-pressed={visibleSystems[system]}
              className={visibleSystems[system] ? "on" : ""} onClick={() => toggleSystem(system)}>
              {visibleSystems[system] ? "Hide" : "Show"} {SYSTEM_LABEL[system].toLowerCase()}
            </button>
          ))}
          <button type="button" onClick={() => setResetSignal((n) => n + 1)}>Reset view</button>
        </div>

        <div className="anat-row">
          <label htmlFor="anat-womb-opacity">Womb transparency</label>
          <input id="anat-womb-opacity" type="range" min={0.05} max={1} step={0.05}
            value={opacity.uterus} disabled={!visibleSystems.uterus}
            onChange={(e) => setOpacity("uterus", Number(e.target.value))} />
        </div>

        <button type="button" className="anat-link" onClick={() => setShowCredits(true)}>Model credits</button>
      </div>

      {showCredits && <CreditsPanel onClose={() => setShowCredits(false)} />}
    </div>
  );
}
