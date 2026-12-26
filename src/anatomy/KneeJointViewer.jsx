// Interactive 3D Knee Joint & Ligament prototype (/anatomy/knee).
// Loads the real lower-limb bones (Z-Anatomy / BodyParts3D, CC BY-SA) and anchors
// sculpted fibrous procedural ligaments (ACL, PCL, MCL, LCL, Patellar lig.) and
// wedge-shaped menisci directly to vertex-derived bone landmarks.
import { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  KNEE_OSSIFICATION,
  KNEE_STRUCTURES,
  buildKneeSoftTissue,
  buildOssificationAnchors,
  createBoneTextures,
  createLigamentTextures,
  createMeniscusTextures,
  measureKneeLandmarks,
} from "./kneeLigaments";
import "./knee.css";

const BONES_URL = "/models/anatomy/lower-limb/bones.glb";
const SELECTED_COLOR = new THREE.Color("#29A8FF");
const SELECTED_EMISSIVE = new THREE.Color("#0C4A6E");
const BLACK = new THREE.Color(0x000000);

const KEEP_BONES = new Set(["femur", "tibia", "fibula", "patella"]);

const VIEW_DIRECTIONS = {
  anterior: (lm) => new THREE.Vector3(lm.latDir * 0.12, 0.16, lm.antDir * 1.0).normalize(),
  posterior: (lm) => new THREE.Vector3(lm.latDir * -0.1, 0.12, lm.postDir * 1.0).normalize(),
  medial: (lm) => new THREE.Vector3(lm.medDir * 1.0, 0.12, lm.antDir * 0.18).normalize(),
  lateral: (lm) => new THREE.Vector3(lm.latDir * 1.0, 0.12, lm.antDir * 0.18).normalize(),
};

class SceneErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="kj-loading">
          Could not load 3D knee model ({this.state.error.message}).
        </div>
      );
    }
    return this.props.children;
  }
}

function KneeScene({ selectedId, onSelect, layers, showPins, viewKey, viewTick, flexionDeg }) {
  const { scene } = useGLTF(BONES_URL, false, true);
  const { camera } = useThree();
  const controlsRef = useRef();
  const targetPos = useRef(null);
  const targetLook = useRef(null);

  const boneTex = useMemo(() => createBoneTextures(), []);
  const sharedTex = useMemo(
    () => ({ ligTex: createLigamentTextures(), menTex: createMeniscusTextures() }),
    [],
  );

  // Clone the bone scene cleanly once, keep only knee bones, apply warm ivory material.
  const { femurGroup, tibFibGroup, boneMap, landmarks } = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);
    const map = {};
    const femGrp = new THREE.Group();
    const tfGrp = new THREE.Group();
    const found = [];

    clone.traverse((o) => {
      if (!o.isMesh) return;
      let top = o;
      while (top.parent && top.parent !== clone) top = top.parent;
      const id = (top.name || "").toLowerCase();
      if (!KEEP_BONES.has(id)) {
        o.visible = false;
        return;
      }
      const hasUv = Boolean(o.geometry?.attributes?.uv);
      o.material = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#ECE2D0"),
        ...(hasUv ? { map: boneTex.map } : {}),
        roughness: 0.56,
        metalness: 0.0,
        sheen: 0.22,
        sheenColor: new THREE.Color("#FFF8EC"),
        clearcoat: 0.08,
        clearcoatRoughness: 0.5,
      });
      o.castShadow = true;
      o.receiveShadow = true;
      found.push({ id, mesh: o });
      if (!map[id]) map[id] = [];
      map[id].push(o);
    });

    const lm = measureKneeLandmarks(map);
    const pivot = lm
      ? new THREE.Vector3(
          (lm.medEpicondyle.x + lm.latEpicondyle.x) * 0.5,
          lm.femMinY + lm.condyleHalfW * 0.42,
          (lm.medEpicondyle.z + lm.latEpicondyle.z) * 0.5,
        )
      : new THREE.Vector3();

    // Use Three.js attach() to preserve exact world transform, rotation, and scale cleanly.
    tfGrp.position.copy(pivot);
    femGrp.updateMatrixWorld(true);
    tfGrp.updateMatrixWorld(true);
    found.forEach(({ id, mesh }) => {
      if (id === "tibia" || id === "fibula") {
        tfGrp.attach(mesh);
      } else {
        femGrp.attach(mesh);
      }
    });

    return { femurGroup: femGrp, tibFibGroup: tfGrp, boneMap: map, landmarks: lm };
  }, [scene, boneTex]);

  const flexionRad = (flexionDeg * Math.PI) / 180;

  // Build procedural ligaments & menisci anchored to the live flexed bone positions.
  const softTissue = useMemo(() => {
    if (!landmarks) return null;
    return buildKneeSoftTissue(landmarks, flexionRad, sharedTex);
  }, [landmarks, flexionRad, sharedTex]);

  // Apply the exact same hinge rotation to the tibia + fibula group.
  useEffect(() => {
    if (!softTissue) return;
    tibFibGroup.position.copy(softTissue.pivot);
    tibFibGroup.quaternion.copy(softTissue.flexQ);
  }, [tibFibGroup, softTissue]);

  useEffect(() => {
    return () => {
      softTissue?.items.forEach(({ group }) => {
        group.traverse((m) => {
          if (m.isMesh) {
            m.geometry?.dispose();
            m.material?.dispose();
          }
        });
      });
    };
  }, [softTissue]);

  useEffect(() => {
    return () => {
      boneTex.map.dispose();
      sharedTex.ligTex.map.dispose();
      sharedTex.ligTex.bumpMap.dispose();
      sharedTex.menTex.map.dispose();
    };
  }, [boneTex, sharedTex]);

  // Apply layer visibility for bones & patella.
  useEffect(() => {
    Object.entries(boneMap).forEach(([id, meshes]) => {
      const show = id === "patella" ? layers.bones && layers.patella : layers.bones;
      meshes.forEach((m) => {
        m.visible = show;
      });
    });
  }, [boneMap, layers.bones, layers.patella]);

  // Apply layer visibility & luminous blue highlight for ligaments / menisci / tendons.
  useEffect(() => {
    if (!softTissue) return;
    softTissue.items.forEach(({ id, layer, group }) => {
      const isSelected = id === selectedId;
      const show =
        layer === "ligaments"
          ? layers.ligaments
          : layer === "menisci"
            ? layers.menisci
            : layers.tendons;
      group.visible = show || isSelected;
      group.traverse((m) => {
        if (!m.isMesh) return;
        if (!m.userData.baseColor) m.userData.baseColor = m.material.color.clone();
        if (isSelected) {
          m.material.color.copy(SELECTED_COLOR);
          m.material.emissive.copy(SELECTED_EMISSIVE);
          m.material.emissiveIntensity = 0.72;
          m.material.roughness = 0.28;
          m.material.clearcoat = 0.35;
        } else {
          m.material.color.copy(m.userData.baseColor);
          m.material.emissive.copy(BLACK);
          m.material.emissiveIntensity = 0;
          m.material.roughness = layer === "menisci" ? 0.28 : 0.42;
          m.material.clearcoat = layer === "menisci" ? 0.45 : 0.14;
        }
      });
    });
  }, [softTissue, selectedId, layers]);

  // Position camera tightly on the knee joint whenever view changes or model loads.
  useEffect(() => {
    if (!landmarks) return;
    const dist = Math.max(0.24, landmarks.condyleHalfW * 5.9);
    const dir = (VIEW_DIRECTIONS[viewKey] || VIEW_DIRECTIONS.anterior)(landmarks);
    const goal = landmarks.jointCenter.clone().addScaledVector(dir, dist);
    const look = landmarks.jointCenter.clone();
    if (viewTick === 0) {
      camera.position.copy(goal);
      if (controlsRef.current) {
        controlsRef.current.target.copy(look);
        controlsRef.current.update();
      }
      targetPos.current = null;
      targetLook.current = null;
    } else {
      targetPos.current = goal;
      targetLook.current = look;
    }
  }, [landmarks, viewKey, viewTick, camera]);

  // Smooth camera transition when switching preset angles.
  useFrame((_, delta) => {
    if (!targetPos.current || !targetLook.current || !controlsRef.current) return;
    const k = 1 - Math.exp(-8 * Math.min(delta, 0.05));
    camera.position.lerp(targetPos.current, k);
    controlsRef.current.target.lerp(targetLook.current, k);
    controlsRef.current.update();
    if (camera.position.distanceTo(targetPos.current) < 0.002) {
      targetPos.current = null;
      targetLook.current = null;
    }
  });

  const selectedItem = softTissue?.items.find((i) => i.id === selectedId);
  const ossPins = useMemo(() => {
    if (!landmarks || !softTissue || !showPins || !layers.bones) return [];
    return buildOssificationAnchors(landmarks, softTissue.pivot, softTissue.flexQ).filter(
      (p) => p.id !== "epiphysis-patella" || layers.patella,
    );
  }, [landmarks, softTissue, showPins, layers.bones, layers.patella]);

  return (
    <>
      <ambientLight intensity={0.42} color="#dce8f8" />
      <hemisphereLight args={["#eef4ff", "#1c2d4a", 0.72]} />
      <directionalLight position={[0.8, 1.1, 1.2]} intensity={1.75} color="#fff7ea" />
      <directionalLight position={[-1.0, 0.4, -0.8]} intensity={0.95} color="#9bc9ff" />
      <directionalLight position={[0.2, -0.8, 0.9]} intensity={0.45} color="#bcd7ff" />

      <primitive object={femurGroup} />
      <primitive object={tibFibGroup} />

      {softTissue?.items.map(({ id, group }) => (
        <primitive
          key={id}
          object={group}
          onClick={(e) => {
            if (e.delta > 6) return;
            e.stopPropagation();
            onSelect(id);
          }}
        />
      ))}

      {selectedItem && (
        <Html position={selectedItem.pin} center zIndexRange={[5, 0]}>
          <div className="kj-pin" aria-hidden="true" />
        </Html>
      )}

      {ossPins.map((pin) => {
        const meta = KNEE_OSSIFICATION.find((o) => o.id === pin.id);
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
              aria-label={`Show ossification and fusion info for ${meta.shortName}`}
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
        minDistance={0.12}
        maxDistance={0.75}
        enablePan={false}
        onStart={() => {
          targetPos.current = null;
          targetLook.current = null;
        }}
      />
    </>
  );
}

export default function KneeJointViewer() {
  const [selectedId, setSelectedId] = useState("acl");
  const [viewKey, setViewKey] = useState("anterior");
  const [viewTick, setViewTick] = useState(0);
  const [flexionDeg, setFlexionDeg] = useState(22);
  const [showPins, setShowPins] = useState(true);
  const [layers, setLayers] = useState({
    bones: true,
    ligaments: true,
    menisci: true,
    patella: false, // hidden by default so the ACL & PCL are immediately visible
    tendons: false,
  });

  const selectedOss = useMemo(
    () => KNEE_OSSIFICATION.find((o) => o.id === selectedId) || null,
    [selectedId],
  );
  const selected = useMemo(
    () => KNEE_STRUCTURES.find((s) => s.id === selectedId) || KNEE_STRUCTURES[0],
    [selectedId],
  );

  const toggleLayer = (key) =>
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));

  const switchView = (key) => {
    setViewKey(key);
    setViewTick((t) => t + 1);
  };

  return (
    <div className="kj-page">
      <header className="kj-topbar">
        <Link to="/anatomy" className="kj-back">
          ‹ Anatomy
        </Link>
        <div className="kj-title-wrap">
          <h1 className="kj-title">Knee joint</h1>
          <span className="kj-badge">Schematic prototype</span>
        </div>
        <span style={{ width: 64 }} aria-hidden="true" />
      </header>

      <div className="kj-body">
        <main className="kj-stage" aria-label="Interactive 3D knee joint viewer">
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
                onClick={() => switchView(k)}
              >
                {label}
              </button>
            ))}
          </div>

          <SceneErrorBoundary>
            <Suspense fallback={<div className="kj-loading">Loading 3D knee bones…</div>}>
              <Canvas
                dpr={[1, 1.5]}
                camera={{ fov: 36, near: 0.01, far: 10 }}
                gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
              >
                <KneeScene
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  layers={layers}
                  showPins={showPins}
                  viewKey={viewKey}
                  viewTick={viewTick}
                  flexionDeg={flexionDeg}
                />
              </Canvas>
            </Suspense>
          </SceneErrorBoundary>

          <div className="kj-hint">Drag to rotate · Pinch/scroll to zoom · Tap any ligament</div>
        </main>

        <aside className="kj-sheet" aria-label="Selected structure details">
          <div className="kj-struct-row" role="listbox" aria-label="Knee structures">
            {KNEE_STRUCTURES.map((s) => (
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

          {selectedOss ? (
            <>
              <div className="kj-oss-badge">Epiphysis &amp; fusion</div>
              <h2 className="kj-sel-name">{selectedOss.name}</h2>
              <div className="kj-meta kj-meta-oss">
                <div>
                  <strong>Appears:</strong> {selectedOss.appears}
                </div>
                <div>
                  <strong>Fuses:</strong> {selectedOss.fuses}
                </div>
                <div>
                  <strong>Growing end:</strong> {selectedOss.growingEnd}
                </div>
                <div>
                  <strong>Clinical / forensic:</strong> {selectedOss.clinical}
                </div>
              </div>
            </>
          ) : (
            <>
              <h2 className="kj-sel-name">{selected.name}</h2>
              <p className="kj-sel-role">{selected.role}</p>

              <div className="kj-meta">
                <div>
                  <strong>Attachments:</strong> {selected.attachments}
                </div>
                <div>
                  <strong>Clinical note:</strong> {selected.clinical}
                </div>
              </div>
            </>
          )}

          <div className="kj-flex-control" role="group" aria-label="Knee flexion angle">
            <label htmlFor="kj-flex-range">Flexion</label>
            <input
              id="kj-flex-range"
              type="range"
              min="0"
              max="35"
              step="1"
              value={flexionDeg}
              onChange={(e) => setFlexionDeg(Number(e.target.value))}
            />
            <span>{flexionDeg}°</span>
          </div>

          <div className="kj-layers" role="group" aria-label="Visible layers">
            {[
              ["bones", "Bones"],
              ["ligaments", "Ligaments"],
              ["menisci", "Menisci"],
              ["patella", "Patella"],
              ["tendons", "Patellar lig."],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={layers[k]}
                className={`kj-layer-btn${layers[k] ? " on" : ""}`}
                onClick={() => toggleLayer(k)}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={showPins}
              className={`kj-layer-btn kj-pin-toggle${showPins ? " on" : ""}`}
              onClick={() => setShowPins((p) => !p)}
            >
              Fusion pins
            </button>
          </div>

          <p className="kj-credit">
            Bones: Z-Anatomy (CC BY-SA 4.0) &amp; BodyParts3D (CC BY-SA 2.1 JP). Ligaments and
            menisci are procedural schematic geometry pending anatomy review before exam use.
          </p>
        </aside>
      </div>
    </div>
  );
}

useGLTF.preload(BONES_URL, false, true);
