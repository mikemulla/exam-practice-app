// 3D Anatomy Guesser (/anatomy/guesser).
// Reuses Bambo's verified Z-Anatomy / BodyParts3D meshes across all 7 body regions.
// Highlights one named structure at a time, dims context bones, and frames the camera
// onto the target once per structure without mutating shared useGLTF scene materials.
import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import AdSlot from "../components/AdSlot";
import { KIND_LABEL, REGIONS, loadRegion, modelUrl, regionBase } from "./regions";
import Studio from "./Studio";
import { getBoneFusion } from "./boneFusionData";
import "./anatomyGuesser.css";

const STATS_KEY = "bambo_anatomy_guesser_stats";
const LETTERS = ["A", "B", "C", "D"];
const TARGET_DARK = new THREE.Color("#22d3ee");
const TARGET_DARK_EM = new THREE.Color("#0ea5e9");
const TARGET_LIGHT = new THREE.Color("#4f46e5");
const TARGET_LIGHT_EM = new THREE.Color("#3730a3");
const RIGHT_COLOR = new THREE.Color("#34d399");
const RIGHT_EMISSIVE = new THREE.Color("#059669");
const GHOST_LIGHT = new THREE.Color("#d9d0be");
const BLACK = new THREE.Color(0x000000);

const DIFFICULTIES = [
  { id: "easy", title: "Easy", sub: "Bones only", label: "Easy · Bones", layers: ["bones"] },
  { id: "medium", title: "Medium", sub: "Bones & muscles", label: "Medium · Bones & Muscles/Organs", layers: ["bones", "muscles", "organs"] },
  { id: "nerves", title: "Nerves", sub: "Nerves only", label: "Nerves only", layers: ["nerves"] },
  { id: "hard", title: "Hard", sub: "All layers", label: "Hard · All layers", layers: ["bones", "muscles", "organs", "nerves", "vessels", "ligaments"] },
];

function buildClinicalHint(target, fusion) {
  if (!target) return null;
  const baseName = target.name.replace(/\(.*?\)/g, "").trim();
  const redact = (text) => {
    let out = String(text || "");
    const wordsToMask = [target.name, baseName].filter((w) => w && w.length >= 4);
    for (const w of wordsToMask) {
      out = out.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "this structure");
    }
    return out;
  };
  if (Array.isArray(target.card) && target.card.length > 0) {
    const preferred = ["Clinical", "Function", "Action", "Supplies", "Distribution", "Course", "Relations", "Insertion", "Origin", "Nerve", "Blood supply", "Drainage"];
    for (const key of preferred) {
      const hit = target.card.find(([label]) => label.toLowerCase().includes(key.toLowerCase()));
      if (hit && hit[1]) return `${hit[0]}: ${redact(hit[1])}`;
    }
    const first = target.card[0];
    if (first && first[1]) return `${first[0]}: ${redact(first[1])}`;
  }
  if (fusion?.clinical) return `Clinical clue: ${redact(fusion.clinical)}`;
  if (fusion?.fuses) return `Fusion clue: ${redact(fusion.fuses)}`;
  return null;
}

function fmtElapsed(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function normalizeName(s = "") {
  return String(s).toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

// #5: Strip "(left)" / "(right)" to identify paired bilateral twins.
function twinKey(name = "") {
  return normalizeName(String(name).replace(/\(\s*(left|right)\s*\)/gi, ""));
}

function hasExplicitSide(name = "") {
  return /\(\s*(left|right)\s*\)/i.test(String(name));
}

function formatDisplayName(s, leftTwinKeys) {
  if (!s) return "";
  if (!hasExplicitSide(s.name) && leftTwinKeys.has(twinKey(s.name))) {
    return `${s.name} (right)`;
  }
  return s.name;
}

// #5: Accept either side in Type mode.
function matchesTarget(input, target) {
  const raw = normalizeName(String(input).replace(/\(\s*(left|right)\s*\)/gi, ""));
  if (!raw || raw.length < 2) return false;
  const fullNoSide = twinKey(target.name);
  const base = normalizeName(String(target.name).replace(/\(.*?\)/g, ""));
  const baseNoKind = base.replace(/\b(nerve|muscle|bone|artery|vein)\b/g, "").replace(/\s+/g, " ").trim();
  const cnMatch = target.name.match(/\((CN\s+[IVX]+)\)/i);
  const cnNorm = cnMatch ? normalizeName(cnMatch[1]) : "";
  return (
    raw === fullNoSide ||
    raw === base ||
    (baseNoKind.length >= 3 && raw === baseNoKind) ||
    (cnNorm && (raw === cnNorm || raw === cnNorm.replace(/\s+/g, "")))
  );
}

function readStats() {
  try {
    return JSON.parse(localStorage.getItem(STATS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function saveStats(statsKey, score, total, bestStreak, elapsedSec) {
  try {
    const prev = readStats();
    const cur = prev[statsKey] || { bestPct: 0, bestStreak: 0, played: 0, bestTimeSec: null };
    const pct = Math.round((score / Math.max(1, total)) * 100);
    const keepTime =
      pct >= 70 && (cur.bestTimeSec == null || elapsedSec < cur.bestTimeSec)
        ? elapsedSec
        : cur.bestTimeSec;
    prev[statsKey] = {
      bestPct: Math.max(cur.bestPct, pct),
      bestStreak: Math.max(cur.bestStreak, bestStreak),
      played: cur.played + 1,
      bestTimeSec: keepTime,
    };
    localStorage.setItem(STATS_KEY, JSON.stringify(prev));
  } catch {
    /* ignore */
  }
}

function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function getPool(regionData, allowedLayers, cranialOnly = false) {
  return (regionData?.structures || []).filter((s) => {
    if (s.kind === "context" || s.layer === "attachments") return false;
    if (!Array.isArray(s.meshes) || s.meshes.length === 0) return false;
    if (!allowedLayers.includes(s.layer)) return false;
    if (cranialOnly && !String(s.name || "").includes("(CN ")) return false;
    return true;
  });
}

function buildLeftTwinKeys(allStructures) {
  const keys = new Set();
  for (const s of allStructures || []) {
    if (/\(\s*left\s*\)/i.test(String(s.name || ""))) {
      keys.add(twinKey(s.name));
    }
  }
  return keys;
}

// #4: Prefer same "group" first, then same "kind", then same layer, then others.
// #5: Never put a structure and its "(left)"/"(right)" twin in the same options.
function buildQuestions(regionData, allowedLayers, count, onlyIds = null, cranialOnly = false) {
  const pool = getPool(regionData, allowedLayers, cranialOnly);
  const candidates = onlyIds ? pool.filter((s) => onlyIds.includes(s.id)) : pool;
  const targets = shuffle(candidates).slice(0, Math.min(count, candidates.length));

  return targets.map((target) => {
    const tTwin = twinKey(target.name);
    const notTwin = (s) => s.id !== target.id && twinKey(s.name) !== tTwin;

    const sameGroup = shuffle(pool.filter((s) => notTwin(s) && s.group && s.group === target.group));
    const sameKind = shuffle(pool.filter((s) => notTwin(s) && s.kind === target.kind && (!target.group || s.group !== target.group)));
    const sameLayer = shuffle(pool.filter((s) => notTwin(s) && s.layer === target.layer && s.kind !== target.kind && (!target.group || s.group !== target.group)));
    const others = shuffle(pool.filter((s) => notTwin(s) && s.layer !== target.layer));

    const wrong = [];
    const usedTwins = new Set([tTwin]);
    for (const s of [...sameGroup, ...sameKind, ...sameLayer, ...others]) {
      if (wrong.length >= 3) break;
      const k = twinKey(s.name);
      if (usedTwins.has(k)) continue;
      usedTwins.add(k);
      wrong.push(s);
    }

    const options = shuffle([target, ...wrong]);
    return { target, options };
  });
}

class SceneErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return <div className="ag-loading">Could not load 3D model ({this.state.error.message}).</div>;
    }
    return this.props.children;
  }
}

// #2: Because useGLTF scenes are shared with RegionViewer, save each mesh's original material
// and visibility state, clone a temporary material for guessing, and restore EVERYTHING on unmount.
function GuesserLayer({ url, layerId, onReady }) {
  const { scene } = useGLTF(url, false, true);

  useEffect(() => {
    const parts = new Map();
    const backups = [];
    scene.traverse((o) => {
      if (!o.isMesh) return;
      let top = o;
      while (top.parent && top.parent !== scene) top = top.parent;
      const origMat = o.material;
      const tempMat = origMat.clone();
      backups.push({
        mesh: o,
        origMat,
        tempMat,
        origVisible: o.visible,
        origRenderOrder: o.renderOrder,
        origColor: origMat.color ? origMat.color.clone() : null,
        origEmissive: origMat.emissive ? origMat.emissive.clone() : null,
        origEmissiveIntensity: origMat.emissiveIntensity,
        origOpacity: origMat.opacity,
        origTransparent: origMat.transparent,
        origDepthWrite: origMat.depthWrite,
        origDepthTest: origMat.depthTest,
      });
      o.material = tempMat;
      o.userData.agBaseColor = tempMat.color ? tempMat.color.clone() : null;
      if (!parts.has(top.name)) parts.set(top.name, []);
      parts.get(top.name).push(o);
    });
    onReady(layerId, parts);

    return () => {
      for (const b of backups) {
        const { mesh, origMat, tempMat } = b;
        if (b.origColor && origMat.color) origMat.color.copy(b.origColor);
        if (b.origEmissive && origMat.emissive) origMat.emissive.copy(b.origEmissive);
        if (origMat.emissiveIntensity !== undefined) origMat.emissiveIntensity = b.origEmissiveIntensity;
        if (origMat.opacity !== undefined) origMat.opacity = b.origOpacity;
        if (origMat.transparent !== undefined) origMat.transparent = b.origTransparent;
        if (origMat.depthWrite !== undefined) origMat.depthWrite = b.origDepthWrite;
        if (origMat.depthTest !== undefined) origMat.depthTest = b.origDepthTest;
        origMat.needsUpdate = true;
        mesh.material = origMat;
        mesh.visible = b.origVisible;
        mesh.renderOrder = b.origRenderOrder;
        delete mesh.userData.agBaseColor;
        tempMat.dispose();
      }
    };
  }, [scene, layerId, onReady]);

  return <primitive object={scene} />;
}

function GuesserScene({ regionData, slug, neededLayers, target, answerState, lightMode, onModelReady }) {
  const { camera, invalidate } = useThree();
  const controlsRef = useRef();
  const registryRef = useRef({});
  const framedTargetRef = useRef("");
  const [tick, setTick] = useState(0);

  const onReady = useCallback((layerId, parts) => {
    registryRef.current[layerId] = parts;
    setTick((t) => t + 1);
  }, []);

  const base = regionBase(slug);
  const layersToLoad = useMemo(
    () => (regionData.layers || []).filter((l) => l.id !== "attachments" && neededLayers.includes(l.id)),
    [regionData, neededLayers],
  );

  // Highlight target (#9: show correct structure in green after right OR wrong answer),
  // ghost bones, and report model readiness (#6).
  useEffect(() => {
    if (!target) return;
    const selMeshes = new Set(target.meshes || []);
    const box = new THREE.Box3();
    let foundAny = false;

    for (const [layerId, parts] of Object.entries(registryRef.current)) {
      for (const [partName, meshes] of parts) {
        const isTarget = selMeshes.has(partName) && layerId === target.layer;
        for (const m of meshes) {
          if (isTarget) {
            m.visible = true;
            m.renderOrder = 3;
            m.material.transparent = false;
            m.material.opacity = 1;
            m.material.depthWrite = true;
            m.material.depthTest = true;
            if (answerState === "right" || answerState === "wrong") {
              m.material.color.copy(RIGHT_COLOR);
              m.material.emissive.copy(RIGHT_EMISSIVE);
              m.material.emissiveIntensity = 0.72;
            } else {
              m.material.color.copy(lightMode ? TARGET_LIGHT : TARGET_DARK);
              m.material.emissive.copy(lightMode ? TARGET_LIGHT_EM : TARGET_DARK_EM);
              m.material.emissiveIntensity = lightMode ? 0.55 : 0.8;
            }
            m.material.needsUpdate = true;
            box.expandByObject(m);
            foundAny = true;
          } else if (layerId === "bones") {
            m.visible = true;
            m.renderOrder = 0;
            if (m.userData.agBaseColor) {
              m.material.color.copy(lightMode ? GHOST_LIGHT : m.userData.agBaseColor);
            }
            m.material.emissive.copy(BLACK);
            m.material.emissiveIntensity = 0;
            m.material.transparent = true;
            m.material.opacity = lightMode
              ? (target.layer === "bones" ? 0.38 : 0.4)
              : (target.layer === "bones" ? 0.36 : 0.3);
            m.material.depthWrite = false;
            m.material.needsUpdate = true;
          } else {
            m.visible = false;
          }
        }
      }
    }

    // #6: Only start timers once the target's 3D model is actually visible in the scene.
    if (foundAny) {
      onModelReady(true);
    }

    // #3: Only move camera when the target changes or its model first loads — never on answerState or lightMode.
    const frameKey = `${slug}:${target.id}`;
    if (foundAny && !box.isEmpty() && framedTargetRef.current !== frameKey) {
      framedTargetRef.current = frameKey;
      const center = box.getCenter(new THREE.Vector3());
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const dist = Math.max(0.18, Math.min(1.4, sphere.radius * 4.4));
      const dir = new THREE.Vector3(0.28, 0.2, 1.0).normalize();
      camera.position.copy(center).addScaledVector(dir, dist);
      if (controlsRef.current) {
        controlsRef.current.target.copy(center);
        controlsRef.current.update();
      }
    }
    invalidate();
  }, [slug, target, answerState, lightMode, tick, camera, invalidate, onModelReady]);

  return (
    <>
      <Studio />

      {layersToLoad.map((l) => (
        <GuesserLayer
          key={`${slug}:${l.id}`}
          url={modelUrl(base, l.file)}
          layerId={l.id}
          onReady={onReady}
        />
      ))}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={0.08}
        maxDistance={2.2}
        enablePan={false}
        onChange={() => invalidate()}
      />
    </>
  );
}

export default function AnatomyGuesserPage() {
  const readyRegions = useMemo(() => REGIONS.filter((r) => r.ready), []);
  const [slug, setSlug] = useState("lower-limb");
  const [diffId, setDiffId] = useState("easy");
  const [answerMode, setAnswerMode] = useState("mcq"); // mcq | type
  const [lightMode, setLightMode] = useState(false);
  const [roundCount, setRoundCount] = useState(10);
  const [timed, setTimed] = useState(false);

  const [phase, setPhase] = useState("setup"); // setup | loading | play | summary
  const [setupData, setSetupData] = useState(null); // #8: preloaded structures.json for selected region
  const [regionData, setRegionData] = useState(null);
  const [cranialOnly, setCranialOnly] = useState(false); // #1
  const [isRetry, setIsRetry] = useState(false); // #7
  const [modelReady, setModelReady] = useState(false); // #6
  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [pickedId, setPickedId] = useState(null);
  const [typed, setTyped] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [missed, setMissed] = useState([]);
  const [showHint, setShowHint] = useState(false);
  const [timeLeft, setTimeLeft] = useState(20);
  const [loadErr, setLoadErr] = useState("");
  const [stats, setStats] = useState(readStats);

  // #8: Load structures.json whenever the selected region changes so empty difficulties are disabled.
  useEffect(() => {
    let alive = true;
    loadRegion(slug)
      .then((d) => {
        if (alive) setSetupData(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [slug]);

  const diffCounts = useMemo(() => {
    const out = {};
    for (const d of DIFFICULTIES) {
      out[d.id] = setupData ? getPool(setupData, d.layers, false).length : null;
    }
    return out;
  }, [setupData]);

  // #8: If the chosen difficulty has 0 structures in the new region, switch to the first available one.
  useEffect(() => {
    if (!setupData) return;
    if (diffCounts[diffId] === 0) {
      const firstValid = DIFFICULTIES.find((d) => (diffCounts[d.id] || 0) > 0);
      if (firstValid) setDiffId(firstValid.id);
    }
  }, [setupData, diffCounts, diffId]);

  const diff = DIFFICULTIES.find((d) => d.id === diffId) || DIFFICULTIES[0];
  const currentQ = questions[idx];
  const answered = pickedId !== null;
  const isCorrect = answered && pickedId === currentQ?.target?.id;
  const statsKey = cranialOnly ? "cranial-nerves" : slug;

  const leftTwinKeys = useMemo(
    () => buildLeftTwinKeys(regionData?.structures || []),
    [regionData],
  );

  const labelFor = useCallback(
    (s) => formatDisplayName(s, leftTwinKeys),
    [leftTwinKeys],
  );

  const startRound = async (onlyIds = null, override = null) => {
    const targetSlug = override?.slug || slug;
    const targetCranial = Boolean(override?.cranialOnly);
    const targetDiff = override?.diffId
      ? DIFFICULTIES.find((d) => d.id === override.diffId) || diff
      : diff;
    const retryMode = Boolean(onlyIds && onlyIds.length > 0);
    setLoadErr("");
    setPhase("loading");
    setModelReady(false);
    try {
      const data = regionData && regionData.region === targetSlug ? regionData : await loadRegion(targetSlug);
      setRegionData(data);
      const qs = buildQuestions(
        data,
        targetDiff.layers,
        retryMode ? onlyIds.length : roundCount,
        onlyIds,
        targetCranial,
      );
      if (qs.length < 1) {
        setLoadErr("Not enough structures in that layer for this region. Try another difficulty.");
        setPhase("setup");
        return;
      }
      setCranialOnly(targetCranial);
      setIsRetry(retryMode);
      setQuestions(qs);
      setIdx(0);
      setPickedId(null);
      setTyped("");
      setElapsedSec(0);
      setScore(0);
      setStreak(0);
      setBestStreak(0);
      setMissed([]);
      setShowHint(false);
      setTimeLeft(20);
      setPhase("play");
    } catch (e) {
      setLoadErr(`Couldn't load region data (${e.message}).`);
      setPhase("setup");
    }
  };

  // #6: Live speedrun timer only runs once the 3D model is visible.
  useEffect(() => {
    if (phase !== "play" || !modelReady) return undefined;
    const id = setInterval(() => setElapsedSec((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [phase, modelReady]);

  // #6: Optional 20-second per-question countdown also waits until the 3D model is visible.
  useEffect(() => {
    if (phase !== "play" || !timed || answered || !modelReady) return undefined;
    if (timeLeft <= 0) {
      setPickedId("__timeout__");
      setStreak(0);
      if (currentQ) setMissed((m) => [...m, currentQ.target]);
      return undefined;
    }
    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [phase, timed, answered, modelReady, timeLeft, currentQ]);

  const choose = (optionId) => {
    if (answered || !currentQ) return;
    setPickedId(optionId);
    if (optionId === currentQ.target.id) {
      setScore((s) => s + 1);
      setStreak((st) => {
        const next = st + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
    } else {
      setStreak(0);
      setMissed((m) => [...m, currentQ.target]);
    }
  };

  const submitTyped = (e) => {
    e?.preventDefault();
    if (answered || !currentQ || !typed.trim()) return;
    if (matchesTarget(typed, currentQ.target)) {
      choose(currentQ.target.id);
    } else {
      choose("__typed_wrong__");
    }
  };

  const revealAnswer = () => {
    if (answered || !currentQ) return;
    choose("__revealed__");
  };

  const nextQuestion = () => {
    if (idx + 1 >= questions.length) {
      // #7: Retry missed rounds never overwrite saved best scores.
      if (!isRetry) {
        saveStats(statsKey, score, questions.length, bestStreak, elapsedSec);
        setStats(readStats());
      }
      setPhase("summary");
      return;
    }
    setIdx((i) => i + 1);
    setPickedId(null);
    setTyped("");
    setShowHint(false);
    setTimeLeft(20);
  };

  // Autocomplete suggestions for Type-to-answer mode (respects cranial-only mode & twin labels).
  const suggestions = useMemo(() => {
    if (answerMode !== "type" || !regionData || !currentQ || answered) return [];
    const q = normalizeName(typed);
    if (q.length < 2) return [];
    return (regionData.structures || [])
      .filter((s) => {
        if (s.layer !== currentQ.target.layer || s.kind === "context") return false;
        if (cranialOnly && !String(s.name || "").includes("(CN ")) return false;
        return normalizeName(labelFor(s)).includes(q);
      })
      .slice(0, 5);
  }, [answerMode, regionData, currentQ, typed, answered, cranialOnly, labelFor]);

  const regionBest = stats[slug];
  const cnBest = stats["cranial-nerves"];
  const activeLayers = useMemo(() => {
    if (cranialOnly) return ["bones", "nerves"];
    return Array.from(new Set(["bones", ...diff.layers]));
  }, [diff.layers, cranialOnly]);

  const fusion = currentQ?.target?.layer === "bones" ? getBoneFusion(currentQ.target.id, currentQ.target.name) : null;
  const clinicalHint = useMemo(() => buildClinicalHint(currentQ?.target, fusion), [currentQ?.target, fusion]);

  const startCranialNerves = () => {
    setSlug("head-neck");
    setDiffId("nerves");
    setAnswerMode("type");
    setLightMode(true);
    startRound(null, { slug: "head-neck", diffId: "nerves", cranialOnly: true });
  };

  return (
    <div className={`ag-page${phase === "play" ? " ag-playing" : ""}`}>
      <header className="ag-topbar">
        {phase === "play" ? (
          <button type="button" className="ag-back" onClick={() => setPhase("setup")}>
            ‹ Quit
          </button>
        ) : (
          <Link to="/anatomy" className="ag-back">
            ‹ Anatomy
          </Link>
        )}

        {phase === "play" ? (
          <div className="ag-hud">
            <span className="ag-pill">{idx + 1} / {questions.length}</span>
            <span className="ag-pill ag-pill-streak">🔥 {streak}</span>
            <span className="ag-pill ag-pill-timer" title="Elapsed time">
              ⏱ {fmtElapsed(elapsedSec)}
            </span>
            {timed && (
              <span className={`ag-pill ag-pill-timer${timeLeft <= 5 ? " low" : ""}`}>
                {timeLeft}s
              </span>
            )}
          </div>
        ) : (
          <strong style={{ fontSize: 15 }}>3D Anatomy Guesser</strong>
        )}

        <span style={{ width: 52 }} aria-hidden="true" />
      </header>

      {(phase === "setup" || phase === "loading") && (
        <main className="ag-setup">
          <div className="ag-hero">
            <div>
              <h1>3D Anatomy Guesser</h1>
              <p>
                Spin the real 3D model, spot the highlighted structure, and beat your best time
                across all 7 verified body regions.
              </p>
            </div>
            <button
              type="button"
              className="ag-quick-cn"
              disabled={phase === "loading"}
              onClick={startCranialNerves}
            >
              ⚡ Quick play: Cranial Nerves
            </button>
          </div>

          {loadErr && (
            <div className="ag-feedback bad" role="alert">{loadErr}</div>
          )}

          <div className="ag-setup-grid">
            {/* Left: balanced 8-tile region grid (7 regions + Cranial Nerves quick tile) */}
            <section className="ag-card">
              <div className="ag-label">1. Pick a region</div>
              <div className="ag-region-grid">
                {readyRegions.map((r) => {
                  const active = slug === r.slug;
                  return (
                    <button
                      key={r.slug}
                      type="button"
                      className={`ag-opt-btn${active ? " on" : ""}`}
                      onClick={() => setSlug(r.slug)}
                    >
                      <span className="ag-opt-btn-body">
                        <strong>{r.title}</strong>
                        <small>{stats[r.slug] ? `Best: ${stats[r.slug].bestPct}%` : r.blurb}</small>
                      </span>
                      <span className="ag-opt-check" aria-hidden="true">{active ? "✓" : ""}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="ag-opt-btn special"
                  disabled={phase === "loading"}
                  onClick={startCranialNerves}
                >
                  <span className="ag-opt-btn-body">
                    <strong>Cranial nerves</strong>
                    <small>
                      {cnBest
                        ? `Best: ${cnBest.bestPct}% · CN I–XII`
                        : "CN I–XII · Type · Light skull"}
                    </small>
                  </span>
                  <span aria-hidden="true" style={{ fontSize: 15, marginTop: 1 }}>⚡</span>
                </button>
              </div>
              {regionBest && (
                <div className="ag-best">
                  Best in {readyRegions.find((r) => r.slug === slug)?.title}:{" "}
                  <strong>{regionBest.bestPct}%</strong> · Streak: <strong>{regionBest.bestStreak}</strong>
                  {regionBest.bestTimeSec != null ? ` · Best time: ${fmtElapsed(regionBest.bestTimeSec)}` : ""}
                  {` · Played ${regionBest.played}×`}
                </div>
              )}
            </section>

            {/* Right: clean segmented controls + always-visible Start CTA */}
            <section className="ag-card">
              <div className="ag-group">
                <div className="ag-label">2. Difficulty</div>
                <div className="ag-diff-grid">
                  {DIFFICULTIES.map((d) => {
                    const count = diffCounts[d.id];
                    const empty = count === 0;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        disabled={empty}
                        className={`ag-diff-btn${diffId === d.id && !empty ? " on" : ""}`}
                        style={empty ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
                        onClick={() => setDiffId(d.id)}
                      >
                        <strong>{d.title}</strong>
                        <small>{empty ? "None in region" : d.sub}</small>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ag-group">
                <div className="ag-label">3. Answer mode</div>
                <div className="ag-seg" role="group" aria-label="Answer mode">
                  <button type="button" className={answerMode === "mcq" ? "on" : ""} onClick={() => setAnswerMode("mcq")}>
                    Multiple choice
                  </button>
                  <button type="button" className={answerMode === "type" ? "on" : ""} onClick={() => setAnswerMode("type")}>
                    Type to answer
                  </button>
                </div>
              </div>

              <div className="ag-group">
                <div className="ag-label">4. Canvas style</div>
                <div className="ag-seg" role="group" aria-label="Canvas style">
                  <button type="button" className={!lightMode ? "on" : ""} onClick={() => setLightMode(false)}>
                    <span className="ag-swatch dark" aria-hidden="true" /> Dark studio
                  </button>
                  <button type="button" className={lightMode ? "on" : ""} onClick={() => setLightMode(true)}>
                    <span className="ag-swatch light" aria-hidden="true" /> Light skull
                  </button>
                </div>
              </div>

              <div className="ag-group">
                <div className="ag-label">5. Questions &amp; timer</div>
                <div className="ag-seg" role="group" aria-label="Round length">
                  {[5, 10, 15].map((n) => (
                    <button key={n} type="button" className={roundCount === n ? "on" : ""} onClick={() => setRoundCount(n)}>
                      {n} Qs
                    </button>
                  ))}
                  <button type="button" className={timed ? "on" : ""} onClick={() => setTimed((t) => !t)}>
                    {timed ? "20s/Q" : "Untimed"}
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="ag-start-btn"
                disabled={phase === "loading" || diffCounts[diffId] === 0}
                onClick={() => startRound(null, { cranialOnly: false })}
              >
                {phase === "loading" ? "Loading 3D region…" : "Start round →"}
              </button>
              <div className="ag-launch-meta">
                {readyRegions.find((r) => r.slug === slug)?.title} · {diffId} ·{" "}
                {answerMode === "type" ? "Type" : "A–D"} · {lightMode ? "Light" : "Dark"} · {roundCount} Qs
              </div>
            </section>
          </div>
        </main>
      )}

      {phase === "play" && currentQ && regionData && (
        <div className="ag-play">
          <main className={`ag-stage${lightMode ? " light" : ""}`} aria-label="3D Anatomy Guesser canvas">
            <div className="ag-stage-badge">
              {cranialOnly ? "Cranial nerves" : regionData.title} · {KIND_LABEL[currentQ.target.kind] || currentQ.target.layer}
            </div>
            <button
              type="button"
              className="ag-theme-toggle"
              onClick={() => setLightMode((v) => !v)}
              aria-label={lightMode ? "Switch to dark studio" : "Switch to light skull view"}
            >
              {lightMode ? "Dark" : "Light"}
            </button>
            <SceneErrorBoundary>
              <Suspense fallback={<div className="ag-loading">Loading 3D model…</div>}>
                <Canvas
                  frameloop="demand"
                  dpr={[1, 1.5]}
                  camera={{ fov: 36, near: 0.01, far: 12 }}
                  gl={{ antialias: true }}
                >
                  <GuesserScene
                    regionData={regionData}
                    slug={slug}
                    neededLayers={activeLayers}
                    target={currentQ.target}
                    answerState={answered ? (isCorrect ? "right" : "wrong") : "idle"}
                    lightMode={lightMode}
                    onModelReady={setModelReady}
                  />
                </Canvas>
              </Suspense>
            </SceneErrorBoundary>
            <div className="ag-stage-hint">Drag to rotate · Pinch/scroll to zoom</div>
          </main>

          <aside className="ag-panel">
            <div className="ag-q-head">
              <h2 className="ag-q-title">Identify the highlighted structure</h2>
              {!answered && clinicalHint && (
                <button
                  type="button"
                  className="ag-hint-btn"
                  onClick={() => setShowHint((h) => !h)}
                >
                  {showHint ? "Hide clue" : "Clinical clue"}
                </button>
              )}
            </div>

            {showHint && !answered && clinicalHint && (
              <div className="ag-hint-box">{clinicalHint}</div>
            )}

            {answerMode === "type" ? (
              <form className="ag-type-form" onSubmit={submitTyped}>
                <input
                  type="text"
                  className="ag-type-input"
                  value={typed}
                  disabled={answered}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={`Type ${KIND_LABEL[currentQ.target.kind]?.toLowerCase() || "structure"} name (e.g. trigeminal, CN VI)…`}
                  autoComplete="off"
                />
                {suggestions.length > 0 && (
                  <ul className="ag-suggestions" role="listbox">
                    {suggestions.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => {
                            const lbl = labelFor(s);
                            setTyped(lbl);
                            choose(s.id === currentQ.target.id || twinKey(s.name) === twinKey(currentQ.target.name) ? currentQ.target.id : s.id);
                          }}
                        >
                          {labelFor(s)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {!answered && (
                  <div className="ag-type-actions">
                    <button type="submit" className="ag-start-btn" style={{ padding: "11px 16px", fontSize: 14.5, flex: 1 }} disabled={!typed.trim()}>
                      Check answer
                    </button>
                    <button type="button" className="ag-hint-btn ag-show-btn" onClick={revealAnswer}>
                      Show answer
                    </button>
                  </div>
                )}
              </form>
            ) : (
              <div className="ag-choices">
                {currentQ.options.map((opt, i) => {
                  const isTarget = opt.id === currentQ.target.id;
                  const isPicked = opt.id === pickedId;
                  const cls = answered
                    ? isTarget
                      ? " right"
                      : isPicked
                        ? " wrong"
                        : ""
                    : "";
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={answered}
                      className={`ag-choice${cls}`}
                      onClick={() => choose(opt.id)}
                    >
                      <span className="ag-letter">{LETTERS[i]}</span>
                      <span>{labelFor(opt)}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {answered && (
              <div className={`ag-feedback${isCorrect ? "" : " bad"}`} role="status">
                <strong>
                  {pickedId === "__timeout__"
                    ? `Time's up! Answer: ${labelFor(currentQ.target)}`
                    : pickedId === "__revealed__"
                      ? `Answer: ${labelFor(currentQ.target)}`
                      : isCorrect
                        ? `Correct! ${labelFor(currentQ.target)}`
                        : `Not quite — it's ${labelFor(currentQ.target)}`}
                </strong>
                {fusion && (
                  <div style={{ marginTop: 4, fontSize: 12 }}>
                    <strong>Fusion:</strong> {fusion.fuses}
                  </div>
                )}
              </div>
            )}

            {answered && (
              <div className="ag-next-row">
                <button type="button" className="ag-start-btn" style={{ padding: "10px 18px", fontSize: 14 }} onClick={nextQuestion}>
                  {idx + 1 >= questions.length ? "See results →" : "Next structure →"}
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {phase === "summary" && (
        <main className="ag-setup">
          <div className="ag-hero">
            <div>
              <h1>{isRetry ? "Practice retry complete" : "Round complete"}</h1>
              <p>
                {cranialOnly ? "Cranial nerves (CN I–XII)" : regionData?.title} · {diff.label}
                {isRetry ? " · Practice retry — best scores unchanged" : ""}
              </p>
            </div>
          </div>

          <section className="ag-card">
            <div className="ag-sum-stats">
              <div className="ag-stat">
                <b>{score} / {questions.length}</b>
                <span>Score</span>
              </div>
              <div className="ag-stat">
                <b>{fmtElapsed(elapsedSec)}</b>
                <span>Time</span>
              </div>
              <div className="ag-stat">
                <b>{bestStreak}</b>
                <span>Best streak</span>
              </div>
            </div>
          </section>

          {missed.length > 0 && (
            <section className="ag-card">
              <div className="ag-label">Missed structures ({missed.length})</div>
              <ul className="ag-missed-list">
                {missed.map((m) => (
                  <li key={m.id} className="ag-missed-item">
                    <span><strong>{labelFor(m)}</strong> · {KIND_LABEL[m.kind] || m.layer}</span>
                    <Link to={`/anatomy/${slug}?show=${m.id}`}>Open in 3D →</Link>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="ag-chip on"
                style={{ alignSelf: "flex-start" }}
                onClick={() => startRound(missed.map((m) => m.id), { slug, diffId, cranialOnly })}
              >
                Retry missed ({missed.length})
              </button>
            </section>
          )}

          {/* #10: One ad slot on the results page only — never during play. */}
          <AdSlot place="results" />

          <div className="ag-row">
            <button type="button" className="ag-start-btn" onClick={() => startRound(null, { slug, diffId, cranialOnly })}>
              Play again
            </button>
            <button type="button" className="ag-chip" onClick={() => setPhase("setup")}>
              Change region / difficulty
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
