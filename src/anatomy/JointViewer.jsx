// Reusable lightweight 3D Joint & Ossification Viewer (/anatomy/elbow, /ankle, /shoulder, /hip, /wrist).
// Uses frameloop="demand" and dpr={[1, 1.5]} so mid-range phones stay cool and fast,
// and reuses the already-cached upper-limb/bones.glb and lower-limb/bones.glb files.
import { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Canvas, useThree } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { JOINTS } from "./jointsConfig";
import { createLigamentTextures } from "./kneeLigaments";
import "./knee.css";

const SELECTED_COLOR = new THREE.Color("#29A8FF");
const SELECTED_EMISSIVE = new THREE.Color("#0C4A6E");
const BLACK = new THREE.Color(0x000000);

const VIEW_DIR = {
  anterior: (d) => new THREE.Vector3(d.latDir * 0.14, 0.16, d.antDir).normalize(),
  posterior: (d) => new THREE.Vector3(-d.latDir * 0.14, 0.14, -d.antDir).normalize(),
  medial: (d) => new THREE.Vector3(-d.latDir, 0.12, d.antDir * 0.18).normalize(),
  lateral: (d) => new THREE.Vector3(d.latDir, 0.12, d.antDir * 0.18).normalize(),
};

class SceneErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return <div className="kj-loading">Could not load 3D joint ({this.state.error.message}).</div>;
    }
    return this.props.children;
  }
}

function JointScene({ cfg, selectedId, onSelect, showBones, showLigaments, showPins, viewKey, viewTick }) {
  const { scene } = useGLTF(cfg.bonesUrl, false, true);
  const { camera, invalidate } = useThree();
  const controlsRef = useRef();
  const ligTex = useMemo(() => createLigamentTextures(), []);

  const { boneGroup, boneMeshes, built } = useMemo(() => {
    const keep = new Set(cfg.keepBones);
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);
    const map = {};
    const meshes = [];

    clone.traverse((o) => {
      if (!o.isMesh) return;
      let top = o;
      while (top.parent && top.parent !== clone) top = top.parent;
      const id = (top.name || "").toLowerCase();
      if (!keep.has(id)) {
        o.visible = false;
        return;
      }
      o.material = new THREE.MeshStandardMaterial({
        color: new THREE.Color("#ECE2D0"),
        roughness: 0.62,
        metalness: 0.0,
      });
      if (!map[id]) map[id] = [];
      map[id].push(o);
      meshes.push(o);
    });
    const res = cfg.build(map);
    return { boneGroup: clone, boneMeshes: meshes, built: res };
  }, [scene, cfg]);

  const bandItems = useMemo(() => {
    if (!built) return [];
    return built.bands.map((b) => ({
      id: b.id,
      pin: b.pin,
      mesh: new THREE.Mesh(
        b.geo,
        new THREE.MeshStandardMaterial({
          color: new THREE.Color("#E8DFCF"),
          map: ligTex.map,
          bumpMap: ligTex.bumpMap,
          bumpScale: 0.0012,
          roughness: 0.44,
          metalness: 0.02,
          side: THREE.DoubleSide,
        }),
      ),
    }));
  }, [built, ligTex]);

  useEffect(() => {
    return () => {
      ligTex.map.dispose();
      ligTex.bumpMap.dispose();
      bandItems.forEach((b) => {
        b.mesh.geometry?.dispose();
        b.mesh.material?.dispose();
      });
    };
  }, [ligTex, bandItems]);

  useEffect(() => {
    boneMeshes.forEach((m) => { m.visible = showBones; });
    invalidate();
  }, [boneMeshes, showBones, invalidate]);

  useEffect(() => {
    bandItems.forEach(({ id, mesh }) => {
      const sel = id === selectedId;
      mesh.visible = showLigaments || sel;
      if (!mesh.userData.baseColor) mesh.userData.baseColor = mesh.material.color.clone();
      if (sel) {
        mesh.material.color.copy(SELECTED_COLOR);
        mesh.material.emissive.copy(SELECTED_EMISSIVE);
        mesh.material.emissiveIntensity = 0.72;
        mesh.material.roughness = 0.3;
      } else {
        mesh.material.color.copy(mesh.userData.baseColor);
        mesh.material.emissive.copy(BLACK);
        mesh.material.emissiveIntensity = 0;
        mesh.material.roughness = 0.44;
      }
    });
    invalidate();
  }, [bandItems, selectedId, showLigaments, invalidate]);

  useEffect(() => {
    if (!built) return;
    const dir = (VIEW_DIR[viewKey] || VIEW_DIR.anterior)(built);
    camera.position.copy(built.center).addScaledVector(dir, built.dist);
    if (controlsRef.current) {
      controlsRef.current.target.copy(built.center);
      controlsRef.current.update();
    }
    invalidate();
  }, [built, viewKey, viewTick, camera, invalidate]);

  return (
    <>
      <ambientLight intensity={0.48} color="#dce8f8" />
      <hemisphereLight args={["#eef4ff", "#1c2d4a", 0.72]} />
      <directionalLight position={[0.8, 1.1, 1.2]} intensity={1.7} color="#fff7ea" />
      <directionalLight position={[-1.0, 0.4, -0.8]} intensity={0.95} color="#9bc9ff" />

      <primitive object={boneGroup} />

      {bandItems.map(({ id, mesh }) => (
        <primitive
          key={id}
          object={mesh}
          onClick={(e) => {
            if (e.delta > 6) return;
            e.stopPropagation();
            onSelect(id);
          }}
        />
      ))}

      {showPins && showBones && built?.pins.map((pin) => {
        const meta = cfg.ossification.find((o) => o.id === pin.id);
        if (!meta) return null;
        const active = selectedId === pin.id;
        return (
          <Html key={pin.id} position={pin.anchor} zIndexRange={[10, 0]}>
            <button
              type="button"
              className={`kj-leader kj-leader-${pin.side}${active ? " active" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(pin.id);
              }}
              aria-label={`Show ossification info for ${meta.shortName}`}
            >
              <span className="kj-leader-dot" />
              <span className="kj-leader-line" />
              <span className="kj-leader-tag">{meta.shortName}</span>
            </button>
          </Html>
        );
      })}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={0.1}
        maxDistance={0.8}
        enablePan={false}
        onChange={() => invalidate()}
      />
    </>
  );
}

export default function JointViewer({ jointSlug }) {
  const params = useParams();
  const slug = jointSlug || params.joint;
  const cfg = JOINTS[slug];

  const [selectedId, setSelectedId] = useState(cfg?.defaultSelected || "");
  const [viewKey, setViewKey] = useState("anterior");
  const [viewTick, setViewTick] = useState(0);
  const [showBones, setShowBones] = useState(true);
  const [showLigaments, setShowLigaments] = useState(true);
  const [showPins, setShowPins] = useState(true);

  useEffect(() => {
    if (cfg) {
      setSelectedId(cfg.defaultSelected);
      setViewKey("anterior");
    }
  }, [cfg]);

  if (!cfg) {
    return (
      <div className="kj-page">
        <header className="kj-topbar">
          <Link to="/anatomy" className="kj-back">‹ Anatomy</Link>
          <h1 className="kj-title">Joint not found</h1>
          <span style={{ width: 64 }} aria-hidden="true" />
        </header>
        <div className="kj-loading" style={{ position: "static", color: "#0f2747", padding: 32 }}>
          Unknown joint. <Link to="/anatomy" style={{ marginLeft: 6 }}>Back to Anatomy</Link>
        </div>
      </div>
    );
  }

  const selOss = cfg.ossification.find((o) => o.id === selectedId) || null;
  const selStruct = cfg.structures.find((s) => s.id === selectedId) || cfg.structures[0];

  return (
    <div className="kj-page">
      <header className="kj-topbar">
        <Link to="/anatomy" className="kj-back">‹ Anatomy</Link>
        <div className="kj-title-wrap">
          <h1 className="kj-title">{cfg.title}</h1>
          <span className="kj-badge">Schematic prototype</span>
        </div>
        <span style={{ width: 64 }} aria-hidden="true" />
      </header>

      <div className="kj-body">
        <main className="kj-stage" aria-label={`Interactive 3D ${cfg.title} viewer`}>
          <div className="kj-views" role="tablist" aria-label="Camera views">
            {[
              ["anterior", "Anterior"],
              ["posterior", "Posterior"],
              ["medial", "Medial"],
              ["lateral", "Lateral"],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={viewKey === k}
                className={`kj-view-btn${viewKey === k ? " active" : ""}`}
                onClick={() => {
                  setViewKey(k);
                  setViewTick((t) => t + 1);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <SceneErrorBoundary>
            <Suspense fallback={<div className="kj-loading">Loading 3D bones…</div>}>
              <Canvas
                frameloop="demand"
                dpr={[1, 1.5]}
                camera={{ fov: 36, near: 0.01, far: 10 }}
                gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06 }}
              >
                <JointScene
                  cfg={cfg}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  showBones={showBones}
                  showLigaments={showLigaments}
                  showPins={showPins}
                  viewKey={viewKey}
                  viewTick={viewTick}
                />
              </Canvas>
            </Suspense>
          </SceneErrorBoundary>

          <div className="kj-hint">Drag to rotate · Pinch/scroll to zoom · Tap any pin</div>
        </main>

        <aside className="kj-sheet" aria-label="Selected structure details">
          <div className="kj-struct-row" role="listbox" aria-label={`${cfg.title} structures`}>
            {cfg.structures.map((s) => (
              <button
                key={s.id}
                type="button"
                role="option"
                aria-selected={selectedId === s.id}
                className={`kj-chip${selectedId === s.id ? " active" : ""}`}
                onClick={() => setSelectedId(s.id)}
              >
                {s.shortName}
              </button>
            ))}
          </div>

          {selOss ? (
            <>
              <div className="kj-oss-badge">Epiphysis &amp; fusion</div>
              <h2 className="kj-sel-name">{selOss.name}</h2>
              <div className="kj-meta kj-meta-oss">
                <div><strong>Appears:</strong> {selOss.appears}</div>
                <div><strong>Fuses:</strong> {selOss.fuses}</div>
                <div><strong>Growing end:</strong> {selOss.growingEnd}</div>
                <div><strong>Clinical / forensic:</strong> {selOss.clinical}</div>
              </div>
            </>
          ) : (
            <>
              <h2 className="kj-sel-name">{selStruct.name}</h2>
              <p className="kj-sel-role">{selStruct.role}</p>
              <div className="kj-meta">
                <div><strong>Attachments:</strong> {selStruct.attachments}</div>
                <div><strong>Clinical note:</strong> {selStruct.clinical}</div>
              </div>
            </>
          )}

          <div className="kj-layers" role="group" aria-label="Visible layers">
            <button type="button" aria-pressed={showBones} className={`kj-layer-btn${showBones ? " on" : ""}`} onClick={() => setShowBones((v) => !v)}>Bones</button>
            <button type="button" aria-pressed={showLigaments} className={`kj-layer-btn${showLigaments ? " on" : ""}`} onClick={() => setShowLigaments((v) => !v)}>Ligaments</button>
            <button type="button" aria-pressed={showPins} className={`kj-layer-btn kj-pin-toggle${showPins ? " on" : ""}`} onClick={() => setShowPins((v) => !v)}>Fusion pins</button>
          </div>

          <p className="kj-credit">{cfg.credits}</p>
        </aside>
      </div>
    </div>
  );
}
