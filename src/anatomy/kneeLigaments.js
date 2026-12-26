// Procedural knee joint ligaments, menisci, and collagen-fiber materials.
// Anchors every structure directly to vertex-derived landmarks on the loaded
// lower-limb bones (Z-Anatomy / BodyParts3D, Right side), automatically detecting
// lateral (fibula) and anterior (patella) directions so nothing floats or swaps sides.
import * as THREE from "three";

export const KNEE_STRUCTURES = [
  {
    id: "acl",
    name: "Anterior cruciate ligament",
    shortName: "ACL",
    layer: "ligaments",
    role: "One ligament with two functional bundles — anteromedial (AM, taut in flexion) and posterolateral (PL, taut in extension). Prevents anterior tibial translation and resists internal rotation.",
    attachments: "Posteromedial aspect of lateral femoral condyle → anterior intercondylar area of tibia.",
    clinical: "Lachman test (most sensitive) and anterior drawer test. Classic non-contact pivot injury.",
  },
  {
    id: "pcl",
    name: "Posterior cruciate ligament",
    shortName: "PCL",
    layer: "ligaments",
    role: "Stronger, thicker cruciate; prevents posterior translation of the tibia on the femur.",
    attachments: "Anterolateral aspect of medial femoral condyle → posterior intercondylar area of tibia.",
    clinical: "Posterior drawer test & posterior sag sign. Classic dashboard injury in a flexed knee.",
  },
  {
    id: "mcl",
    name: "Medial collateral ligament",
    shortName: "MCL",
    layer: "ligaments",
    role: "Broad flat band resisting valgus (knock-knee) stress; firmly attached to the medial meniscus.",
    attachments: "Medial femoral epicondyle → upper medial shaft of tibia.",
    clinical: "Valgus stress test at 30°. Part of O'Donoghue's unhappy triad (ACL + MCL + medial meniscus).",
  },
  {
    id: "lcl",
    name: "Lateral collateral ligament",
    shortName: "LCL",
    layer: "ligaments",
    role: "Cord-like band resisting varus (bow-leg) stress; separated from the lateral meniscus by popliteus.",
    attachments: "Lateral femoral epicondyle → head of the fibula.",
    clinical: "Varus stress test at 30°. Does not attach directly to the lateral meniscus.",
  },
  {
    id: "medial-meniscus",
    name: "Medial meniscus",
    shortName: "Medial meniscus",
    layer: "menisci",
    role: "C-shaped fibrocartilage wedge that deepens the tibial plateau and absorbs shock.",
    attachments: "Anterior & posterior intercondylar areas; peripheral rim fused to MCL & joint capsule.",
    clinical: "More commonly torn than lateral meniscus due to lower mobility from its MCL attachment.",
  },
  {
    id: "lateral-meniscus",
    name: "Lateral meniscus",
    shortName: "Lateral meniscus",
    layer: "menisci",
    role: "Nearly circular (O-shaped) fibrocartilage disc; more mobile than the medial meniscus.",
    attachments: "Anterior & posterior intercondylar areas; free from LCL.",
    clinical: "McMurray & Thessaly tests assess meniscal tears (joint-line tenderness, locking, clicking).",
  },
  {
    id: "patellar-ligament",
    name: "Patellar ligament",
    shortName: "Patellar lig.",
    layer: "tendons",
    role: "Distal continuation of the quadriceps tendon; transmits knee-extension force to the tibia.",
    attachments: "Apex of the patella → tibial tuberosity.",
    clinical: "Knee-jerk (patellar) reflex tests L3–L4 spinal segments via the femoral nerve.",
  },
];

// High-yield epiphyseal ossification & fusion data for the knee joint bones.
export const KNEE_OSSIFICATION = [
  {
    id: "epiphysis-femur",
    bone: "femur",
    shortName: "Distal femur",
    name: "Distal femoral epiphysis",
    appears: "At birth (36 wks–term; sole secondary centre usually present at term)",
    fuses: "16–18 yrs (F) · 18–20 yrs (M)",
    growingEnd: "Yes — growing end of femur ('to the knee I flee'). Nutrient artery runs away (proximally).",
    clinical: "Medicolegal sign of fetal maturity/viability at birth. Common site for Salter-Harris fractures & osteosarcoma.",
  },
  {
    id: "epiphysis-tibia",
    bone: "tibia",
    shortName: "Proximal tibia",
    name: "Proximal tibial epiphysis",
    appears: "Shortly before or at birth (includes tibial tuberosity tongue)",
    fuses: "16–18 yrs (F) · 18–20 yrs (M)",
    growingEnd: "Yes — growing end of tibia ('to the knee I flee'). Nutrient artery runs distally.",
    clinical: "Tuberosity fuses last; traction apophysitis in adolescents causes Osgood-Schlatter disease.",
  },
  {
    id: "epiphysis-fibula",
    bone: "fibula",
    shortName: "Proximal fibula",
    name: "Proximal fibular epiphysis",
    appears: "3–4 years",
    fuses: "18–20 years (F slightly earlier than M)",
    growingEnd: "Yes — growing end of fibula (first to appear is distal, last to fuse is proximal).",
    clinical: "Exception to the ossification rule: distal fibula appears first (1–2 yrs) and fuses first (15–17 yrs).",
  },
  {
    id: "epiphysis-patella",
    bone: "patella",
    shortName: "Patella",
    name: "Patella (largest sesamoid bone)",
    appears: "3–6 years (multiple small ossification centres)",
    fuses: "Puberty (~12–15 yrs; centres coalesce into one bone)",
    growingEnd: "Sesamoid bone inside quadriceps tendon (no metaphyseal physis).",
    clinical: "Incomplete fusion creates a bipartite patella (usually superolateral) — don't mistake it for a fracture!",
  },
];

/**
 * Compute live 3D anchor points for clickable leader-line ossification pins.
 * Tibia and fibula pins rotate dynamically with the flexion hinge.
 */
export function buildOssificationAnchors(lm, pivot, flexQ) {
  const s = lm.condyleHalfW;
  const rotTib = (p) => p.clone().sub(pivot).applyQuaternion(flexQ).add(pivot);

  const femAnchor = new THREE.Vector3(
    lm.jointCenter.x + lm.medDir * s * 0.88,
    lm.femMinY + s * 0.72,
    lm.jointCenter.z + lm.antDir * lm.tibHalfD * 0.25,
  );
  const tibAnchor = rotTib(
    new THREE.Vector3(
      lm.tibCenter.x + lm.medDir * lm.tibHalfW * 0.76,
      lm.plateauY - s * 0.56,
      lm.tibCenter.z + lm.antDir * lm.tibHalfD * 0.45,
    ),
  );
  const fibAnchor = rotTib(
    lm.fibHead.clone().add(new THREE.Vector3(lm.latDir * s * 0.14, -s * 0.08, 0)),
  );
  const patAnchor = lm.patApex.clone().add(new THREE.Vector3(0, s * 0.26, lm.antDir * s * 0.12));

  return [
    { id: "epiphysis-femur", side: lm.medDir > 0 ? "right" : "left", anchor: femAnchor },
    { id: "epiphysis-tibia", side: lm.medDir > 0 ? "right" : "left", anchor: tibAnchor },
    { id: "epiphysis-fibula", side: lm.latDir > 0 ? "right" : "left", anchor: fibAnchor },
    { id: "epiphysis-patella", side: lm.latDir > 0 ? "right" : "left", anchor: patAnchor },
  ];
}

// ---- Procedural canvas textures for tactile medical rendering ----------------

function makeNoise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createLigamentTextures() {
  const size = 512;
  const rng = makeNoise(42);

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d");

  // Warm ivory collagen base
  cCtx.fillStyle = "#E6DFD2";
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Longitudinal striated fiber bundles running along the tube U/V axis
  for (let i = 0; i < 180; i++) {
    const x = rng() * size;
    const w = 1.2 + rng() * 3.8;
    const bright = rng();
    const lum = Math.round(205 + bright * 44);
    const r = Math.min(255, lum + 6);
    const g = Math.min(255, lum);
    const b = Math.max(0, lum - 14);
    cCtx.fillStyle = `rgba(${r},${g},${b},${0.35 + rng() * 0.45})`;

    const bv = Math.round(60 + bright * 175);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.65)`;

    // Subtle waviness mimicking crimped collagen fibrils
    cCtx.beginPath();
    bCtx.beginPath();
    const phase = rng() * Math.PI * 2;
    const amp = 1.5 + rng() * 3;
    for (let y = 0; y <= size; y += 16) {
      const dx = Math.sin((y / size) * Math.PI * 4 + phase) * amp;
      if (y === 0) {
        cCtx.moveTo(x + dx, y);
        bCtx.moveTo(x + dx, y);
      } else {
        cCtx.lineTo(x + dx, y);
        bCtx.lineTo(x + dx, y);
      }
    }
    cCtx.lineWidth = w;
    cCtx.strokeStyle = cCtx.fillStyle;
    cCtx.stroke();

    bCtx.lineWidth = w * 0.9;
    bCtx.strokeStyle = bCtx.fillStyle;
    bCtx.stroke();
  }

  // Dark micro-grooves between fascicles for depth
  for (let i = 0; i < 45; i++) {
    const x = rng() * size;
    cCtx.fillStyle = "rgba(120, 108, 92, 0.20)";
    cCtx.fillRect(x, 0, 1.5, size);
    bCtx.fillStyle = "rgba(25, 25, 25, 0.45)";
    bCtx.fillRect(x, 0, 1.5, size);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1);

  return { map, bumpMap };
}

export function createMeniscusTextures() {
  const size = 256;
  const rng = makeNoise(1337);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#D5E2EC";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const y = rng() * size;
    const lum = Math.round(188 + rng() * 52);
    ctx.fillStyle = `rgba(${lum - 8}, ${lum + 2}, ${lum + 14}, 0.28)`;
    ctx.fillRect(0, y, size, 1 + rng() * 2.5);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return { map };
}

export function createBoneTextures() {
  const size = 512;
  const rng = makeNoise(9001);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#E6DAC5";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 4;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? "rgba(255,248,236,0.09)" : "rgba(155,134,104,0.07)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return { map };
}

// ---- Geometry helpers --------------------------------------------------------

function collectWorldVertices(meshes) {
  const pts = [];
  const v = new THREE.Vector3();
  for (const m of meshes) {
    m.updateWorldMatrix(true, false);
    const pos = m.geometry.attributes.position;
    if (!pos) continue;
    const step = pos.count > 12000 ? 3 : 1;
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      pts.push(v.clone());
    }
  }
  return pts;
}

function mean(pts) {
  const out = new THREE.Vector3();
  if (!pts.length) return out;
  for (const p of pts) out.add(p);
  return out.divideScalar(pts.length);
}

function boundsOf(pts) {
  const box = new THREE.Box3();
  for (const p of pts) box.expandByPoint(p);
  return box;
}

/**
 * Derive exact knee-joint landmarks straight from the real femur, tibia,
 * fibula, and patella meshes so every ligament attaches flush to the bones.
 */
export function measureKneeLandmarks(boneMap) {
  const femurPts = collectWorldVertices(boneMap.femur || []);
  const tibiaPts = collectWorldVertices(boneMap.tibia || []);
  const fibulaPts = collectWorldVertices(boneMap.fibula || []);
  const patellaPts = collectWorldVertices(boneMap.patella || []);

  if (!femurPts.length || !tibiaPts.length) return null;

  const femBox = boundsOf(femurPts);
  const tibBox = boundsOf(tibiaPts);
  const fibBox = fibulaPts.length ? boundsOf(fibulaPts) : null;
  const patBox = patellaPts.length ? boundsOf(patellaPts) : null;

  // Joint line is between the bottom of the femur and top of the tibia.
  const jointY = (femBox.min.y + tibBox.max.y) * 0.5;
  const kneeScale = Math.max(0.055, (femBox.max.x - femBox.min.x) * 0.34);

  // Distal femur slice (~11% of femur length above the joint)
  const femH = Math.max(0.2, femBox.max.y - femBox.min.y);
  const distalFem = femurPts.filter((p) => p.y <= femBox.min.y + femH * 0.14);
  const condyleBase = femurPts.filter((p) => p.y <= femBox.min.y + femH * 0.08);
  const tibH = Math.max(0.2, tibBox.max.y - tibBox.min.y);
  const proxTib = tibiaPts.filter((p) => p.y >= tibBox.max.y - tibH * 0.14);
  const tibPlateauPts = tibiaPts.filter((p) => p.y >= tibBox.max.y - tibH * 0.05);

  const femCenter = mean(distalFem);
  const tibCenter = mean(proxTib);
  const jointCenter = new THREE.Vector3(
    (femCenter.x + tibCenter.x) * 0.5,
    jointY,
    (femCenter.z + tibCenter.z) * 0.5,
  );

  // Automatically determine lateral (+X or -X) from the fibula, and anterior (+Z or -Z) from the patella.
  let latDir = 1;
  if (fibulaPts.length) {
    const fibCenter = mean(fibulaPts);
    latDir = fibCenter.x >= tibCenter.x ? 1 : -1;
  }
  const medDir = -latDir;

  let antDir = 1;
  if (patellaPts.length) {
    const patCenter = mean(patellaPts);
    antDir = patCenter.z >= jointCenter.z ? 1 : -1;
  }
  const postDir = -antDir;

  // Measure actual half-widths from the distal femur condyles and tibial plateau.
  const femSliceBox = boundsOf(condyleBase.length ? condyleBase : distalFem);
  const tibSliceBox = boundsOf(tibPlateauPts.length ? tibPlateauPts : proxTib);
  const condyleHalfW = Math.max(kneeScale * 0.45, (femSliceBox.max.x - femSliceBox.min.x) * 0.5);
  const tibHalfW = Math.max(kneeScale * 0.42, (tibSliceBox.max.x - tibSliceBox.min.x) * 0.5);
  const tibHalfD = Math.max(kneeScale * 0.28, (tibSliceBox.max.z - tibSliceBox.min.z) * 0.5);

  // Use extreme points in the distal femur to pinpoint medial & lateral epicondyles accurately.
  const medFemPts = distalFem.filter((p) => (p.x - femCenter.x) * medDir > condyleHalfW * 0.78);
  const latFemPts = distalFem.filter((p) => (p.x - femCenter.x) * latDir > condyleHalfW * 0.78);
  const medEpicondyle = medFemPts.length
    ? mean(medFemPts)
    : jointCenter.clone().add(new THREE.Vector3(medDir * condyleHalfW * 0.96, femH * 0.065, postDir * tibHalfD * 0.05));
  const latEpicondyle = latFemPts.length
    ? mean(latFemPts)
    : jointCenter.clone().add(new THREE.Vector3(latDir * condyleHalfW * 0.96, femH * 0.065, postDir * tibHalfD * 0.1));

  // Push epicondyles slightly outward onto the cortical surface so collateral bands wrap smoothly.
  medEpicondyle.x += medDir * 0.002;
  latEpicondyle.x += latDir * 0.002;

  // Tibial plateau reference
  const plateauY = tibBox.max.y;

  // Fibular head apex for LCL distal anchor
  let fibHead = jointCenter.clone().add(new THREE.Vector3(latDir * tibHalfW * 0.95, -tibH * 0.08, postDir * tibHalfD * 0.4));
  if (fibulaPts.length && fibBox) {
    const fibH = Math.max(0.15, fibBox.max.y - fibBox.min.y);
    const headPts = fibulaPts.filter((p) => p.y >= fibBox.max.y - fibH * 0.08);
    if (headPts.length) fibHead = mean(headPts);
  }

  // Medial tibial shaft attachment (~6 cm below plateau on medial surface)
  const medTibPts = proxTib.filter(
    (p) => p.y <= plateauY - tibH * 0.08 && (p.x - tibCenter.x) * medDir > tibHalfW * 0.4,
  );
  const mclDistal = medTibPts.length
    ? mean(medTibPts)
    : new THREE.Vector3(tibCenter.x + medDir * tibHalfW * 0.62, plateauY - tibH * 0.12, tibCenter.z);
  mclDistal.x += medDir * 0.003;

  // Intercondylar notch points for ACL & PCL
  const notchY = femBox.min.y + condyleHalfW * 0.42;
  const aclFem = new THREE.Vector3(
    jointCenter.x + latDir * condyleHalfW * 0.19,
    notchY,
    jointCenter.z + postDir * tibHalfD * 0.28,
  );
  const aclTib = new THREE.Vector3(
    tibCenter.x + medDir * tibHalfW * 0.06,
    plateauY - 0.001,
    tibCenter.z + antDir * tibHalfD * 0.36,
  );

  const pclFem = new THREE.Vector3(
    jointCenter.x + medDir * condyleHalfW * 0.18,
    notchY + 0.002,
    jointCenter.z + antDir * tibHalfD * 0.14,
  );
  const pclTib = new THREE.Vector3(
    tibCenter.x + latDir * tibHalfW * 0.05,
    plateauY - 0.007,
    tibCenter.z + postDir * tibHalfD * 0.56,
  );

  // Patellar apex & tibial tuberosity for patellar ligament
  let patApex = jointCenter.clone().add(new THREE.Vector3(0, condyleHalfW * 0.32, antDir * tibHalfD * 1.18));
  if (patellaPts.length && patBox) {
    const pH = Math.max(0.02, patBox.max.y - patBox.min.y);
    const lowPat = patellaPts.filter((p) => p.y <= patBox.min.y + pH * 0.25);
    if (lowPat.length) patApex = mean(lowPat);
  }
  const antTibPts = proxTib.filter(
    (p) =>
      p.y <= plateauY - tibH * 0.06 &&
      p.y >= plateauY - tibH * 0.15 &&
      (p.z - tibCenter.z) * antDir > tibHalfD * 0.55,
  );
  const tibTuberosity = antTibPts.length
    ? mean(antTibPts)
    : new THREE.Vector3(tibCenter.x, plateauY - tibH * 0.11, tibCenter.z + antDir * tibHalfD * 0.96);

  return {
    jointCenter,
    jointY,
    plateauY,
    femMinY: femBox.min.y,
    condyleHalfW,
    tibHalfW,
    tibHalfD,
    latDir,
    medDir,
    antDir,
    postDir,
    aclFem,
    aclTib,
    pclFem,
    pclTib,
    medEpicondyle,
    mclDistal,
    latEpicondyle,
    fibHead,
    patApex,
    tibTuberosity,
    tibCenter,
  };
}

/**
 * Create a sculpted fibrous ligament band with elliptical cross-section,
 * subtle helical twist, and flared attachment entheses.
 */
function buildSculptedBand(points, radiusX, radiusZ, opts = {}) {
  const {
    tubularSegments = 36,
    radialSegments = 16,
    twist = 0.7,
    flare = 1.28,
  } = opts;
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    // Natural hourglass taper: slightly wider at femoral/tibial bone footprints
    const endDist = Math.abs(t - 0.5) * 2; // 0 in middle, 1 at ends
    const taper = 1 + (flare - 1) * Math.pow(endDist, 2.2);
    const angleTwist = (t - 0.5) * twist;
    const ct = Math.cos(angleTwist);
    const st = Math.sin(angleTwist);

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const lx = Math.cos(theta) * radiusX * taper;
      const lz = Math.sin(theta) * radiusZ * taper;

      // Apply twist in the cross-section plane
      const rx = lx * ct - lz * st;
      const rz = lx * st + lz * ct;

      normal.copy(N).multiplyScalar(rx).addScaledVector(B, rz).normalize();
      vertex.copy(P).addScaledVector(N, rx).addScaledVector(B, rz);

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(v, t * 2.5);
    }
  }

  const row = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a realistic wedge-shaped meniscus (thick outer rim, razor-tapered inner rim).
 */
function buildMeniscusGeometry(center, radiusX, radiusZ, startAngle, arcAngle, outerWidth, height) {
  const arcSegs = 40;
  const profile = [
    [0.0, 0.0], // inner inferior lip
    [0.35, height * 0.25], // inner superior concave slope
    [0.75, height * 0.72], // mid superior slope
    [1.0, height], // outer superior rim
    [1.04, height * 0.55], // convex peripheral wall
    [1.0, height * 0.05], // outer inferior rim
    [0.5, -height * 0.06], // slightly cupped tibial underside
  ];
  const profLen = profile.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= arcSegs; i++) {
    const t = i / arcSegs;
    const ang = startAngle + t * arcAngle;
    // Taper horns gently toward anterior/posterior root insertions
    const hornTaper = Math.sin(Math.pow(t, 0.85) * Math.PI);
    const wScale = 0.28 + 0.72 * Math.pow(hornTaper, 0.45);
    const hScale = 0.35 + 0.65 * Math.pow(hornTaper, 0.4);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    for (let j = 0; j < profLen; j++) {
      const [pu, pv] = profile[j];
      const radOffset = (pu - 0.5) * outerWidth * wScale;
      const rx = radiusX + radOffset;
      const rz = radiusZ + radOffset;
      const x = center.x + ca * rx;
      const z = center.z + sa * rz;
      const y = center.y + pv * hScale;
      positions.push(x, y, z);
      uvs.push(t * 2, j / profLen);
    }
  }

  for (let i = 0; i < arcSegs; i++) {
    for (let j = 0; j < profLen; j++) {
      const nj = (j + 1) % profLen;
      const a = i * profLen + j;
      const b = (i + 1) * profLen + j;
      const c = (i + 1) * profLen + nj;
      const d = i * profLen + nj;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build all schematic knee soft-tissue meshes + metadata pin anchors.
 * Accepts optional flexionRad (hinging tibia/fibula posteriorly around pivot).
 * Returns { items: [{ id, layer, group, pin }], texturesToDispose }.
 */
export function buildKneeSoftTissue(lm, flexionRad = 0, existingTextures = null) {
  const ligTex = existingTextures?.ligTex || createLigamentTextures();
  const menTex = existingTextures?.menTex || createMeniscusTextures();
  const s = lm.condyleHalfW; // ~0.04 m on adult human knee

  // Pivot around the femoral condyle epicondylar axis so the tibia rolls cleanly backward in flexion.
  const pivot = lm.medEpicondyle.clone().lerp(lm.latEpicondyle, 0.5);
  pivot.y = lm.femMinY + s * 0.42;
  const flexAxis = new THREE.Vector3(lm.latDir, 0, 0).normalize();
  // Positive flexion swings distal tibia posteriorly (away from antDir).
  const flexSign = lm.antDir > 0 ? -1 : 1;
  const flexQ = new THREE.Quaternion().setFromAxisAngle(flexAxis, flexionRad * flexSign);
  const rotTib = (p) => p.clone().sub(pivot).applyQuaternion(flexQ).add(pivot);

  const aclTib = rotTib(lm.aclTib);
  const pclTib = rotTib(lm.pclTib);
  const mclDistal = rotTib(lm.mclDistal);
  const fibHead = rotTib(lm.fibHead);
  const tibTuberosity = rotTib(lm.tibTuberosity);

  const makeLigMat = (hex = "#ECE4D6", roughness = 0.42) =>
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hex),
      map: ligTex.map,
      bumpMap: ligTex.bumpMap,
      bumpScale: 0.0014,
      roughness,
      metalness: 0.02,
      sheen: 0.45,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color("#CFE5FA"),
      clearcoat: 0.14,
      clearcoatRoughness: 0.5,
      side: THREE.DoubleSide,
    });

  const makeMenMat = () =>
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#C7DDF0"),
      map: menTex.map,
      roughness: 0.24,
      metalness: 0.0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });

  const items = [];

  // 1. ACL — single fibrous ligament built from two tightly nestled, twisting bundles (AM + PL)
  const aclGroup = new THREE.Group();
  const aclMid = lm.aclFem.clone().lerp(aclTib, 0.5);
  const aclCore = buildSculptedBand(
    [
      lm.aclFem,
      aclMid.clone().add(new THREE.Vector3(0, 0, lm.antDir * 0.0012)),
      aclTib,
    ],
    s * 0.14,
    s * 0.105,
    { twist: 0.9, flare: 1.32 },
  );
  const aclAM = buildSculptedBand(
    [
      lm.aclFem.clone().add(new THREE.Vector3(0, 0.0012, lm.antDir * 0.001)),
      aclMid.clone().add(new THREE.Vector3(lm.medDir * 0.0009, 0.0005, lm.antDir * 0.0016)),
      aclTib.clone().add(new THREE.Vector3(lm.medDir * 0.0008, 0, lm.antDir * 0.001)),
    ],
    s * 0.105,
    s * 0.085,
    { twist: 1.0, flare: 1.24 },
  );
  const aclPL = buildSculptedBand(
    [
      lm.aclFem.clone().add(new THREE.Vector3(lm.latDir * 0.001, -0.0014, lm.postDir * 0.0009)),
      aclMid.clone().add(new THREE.Vector3(lm.latDir * 0.0008, -0.0006, lm.postDir * 0.0009)),
      aclTib.clone().add(new THREE.Vector3(lm.latDir * 0.0008, 0, lm.postDir * 0.001)),
    ],
    s * 0.095,
    s * 0.08,
    { twist: 0.85, flare: 1.2 },
  );
  aclGroup.add(new THREE.Mesh(aclCore, makeLigMat("#EAE2D3", 0.36)));
  aclGroup.add(new THREE.Mesh(aclAM, makeLigMat("#EFE7DA", 0.34)));
  aclGroup.add(new THREE.Mesh(aclPL, makeLigMat("#DDD4C3", 0.4)));
  items.push({ id: "acl", layer: "ligaments", group: aclGroup, pin: aclMid.clone() });

  // 2. PCL — thicker, broader cruciate crossing behind ACL
  const pclGroup = new THREE.Group();
  const pclMid = lm.pclFem.clone().lerp(pclTib, 0.5);
  const pclMain = buildSculptedBand(
    [
      lm.pclFem,
      pclMid.clone().add(new THREE.Vector3(lm.medDir * 0.0015, 0.001, lm.postDir * 0.002)),
      pclTib,
    ],
    s * 0.21,
    s * 0.135,
    { twist: -0.65, flare: 1.35 },
  );
  pclGroup.add(new THREE.Mesh(pclMain, makeLigMat("#DCD2BF", 0.44)));
  items.push({ id: "pcl", layer: "ligaments", group: pclGroup, pin: pclMid.clone() });

  // 3. MCL — broad flat medial strap curving snugly over the medial femoral condyle & tibial plateau
  const mclGroup = new THREE.Group();
  const mclMidY = (lm.medEpicondyle.y + mclDistal.y) * 0.55;
  const mclMid = new THREE.Vector3(
    Math.max(lm.medEpicondyle.x * lm.medDir, mclDistal.x * lm.medDir) * lm.medDir + lm.medDir * s * 0.08,
    mclMidY,
    lm.jointCenter.z + lm.postDir * lm.tibHalfD * 0.06,
  );
  const mclMidRot = rotTib(new THREE.Vector3(mclMid.x - lm.medDir * s * 0.04, lm.plateauY - s * 0.14, mclMid.z + lm.antDir * 0.002));
  const mclGeo = buildSculptedBand(
    [
      lm.medEpicondyle,
      new THREE.Vector3(mclMid.x, lm.plateauY + s * 0.18, mclMid.z),
      mclMidRot,
      mclDistal,
    ],
    s * 0.075,
    s * 0.30,
    { twist: 0.18, flare: 1.2 },
  );
  mclGroup.add(new THREE.Mesh(mclGeo, makeLigMat("#E3DAC8", 0.45)));
  items.push({ id: "mcl", layer: "ligaments", group: mclGroup, pin: mclMid.clone() });

  // 4. LCL — sleek taut cord from lateral femoral epicondyle down to fibular head
  const lclGroup = new THREE.Group();
  const lclMid = lm.latEpicondyle.clone().lerp(fibHead, 0.5);
  lclMid.x += lm.latDir * s * 0.12;
  const lclGeo = buildSculptedBand(
    [lm.latEpicondyle, lclMid, fibHead],
    s * 0.095,
    s * 0.095,
    { twist: 0.35, flare: 1.24 },
  );
  lclGroup.add(new THREE.Mesh(lclGeo, makeLigMat("#ECE4D4", 0.42)));
  items.push({ id: "lcl", layer: "ligaments", group: lclGroup, pin: lclMid.clone() });

  // 5. Medial Meniscus — C-shaped wedge sitting right on the medial tibial plateau
  const medMenCenter = new THREE.Vector3(
    lm.tibCenter.x + lm.medDir * lm.tibHalfW * 0.43,
    lm.plateauY - 0.001,
    lm.tibCenter.z + lm.postDir * 0.001,
  );
  // Open side faces toward the intercondylar center (latDir)
  const medCenterAngle = Math.atan2(lm.postDir * 0.0, lm.medDir);
  const medArc = Math.PI * 1.38;
  const medMenGeo = buildMeniscusGeometry(
    medMenCenter,
    lm.tibHalfW * 0.40,
    lm.tibHalfD * 0.66,
    medCenterAngle - medArc / 2,
    medArc,
    lm.tibHalfW * 0.26,
    s * 0.22,
  );
  const medMenGroup = new THREE.Group();
  const medMenMesh = new THREE.Mesh(medMenGeo, makeMenMat());
  medMenMesh.position.sub(pivot);
  medMenGroup.position.copy(pivot);
  medMenGroup.quaternion.copy(flexQ);
  medMenGroup.add(medMenMesh);
  items.push({
    id: "medial-meniscus",
    layer: "menisci",
    group: medMenGroup,
    pin: rotTib(medMenCenter.clone().add(new THREE.Vector3(lm.medDir * lm.tibHalfW * 0.38, s * 0.12, 0))),
  });

  // 6. Lateral Meniscus — nearly circular O-shaped disc
  const latMenCenter = new THREE.Vector3(
    lm.tibCenter.x + lm.latDir * lm.tibHalfW * 0.41,
    lm.plateauY - 0.001,
    lm.tibCenter.z + lm.postDir * 0.001,
  );
  const latCenterAngle = Math.atan2(0, lm.latDir);
  const latArc = Math.PI * 1.62;
  const latMenGeo = buildMeniscusGeometry(
    latMenCenter,
    lm.tibHalfW * 0.35,
    lm.tibHalfD * 0.56,
    latCenterAngle - latArc / 2,
    latArc,
    lm.tibHalfW * 0.27,
    s * 0.24,
  );
  const latMenGroup = new THREE.Group();
  const latMenMesh = new THREE.Mesh(latMenGeo, makeMenMat());
  latMenMesh.position.sub(pivot);
  latMenGroup.position.copy(pivot);
  latMenGroup.quaternion.copy(flexQ);
  latMenGroup.add(latMenMesh);
  items.push({
    id: "lateral-meniscus",
    layer: "menisci",
    group: latMenGroup,
    pin: rotTib(latMenCenter.clone().add(new THREE.Vector3(lm.latDir * lm.tibHalfW * 0.34, s * 0.13, 0))),
  });

  // 7. Patellar ligament — flat anterior strap from patellar apex down to tibial tuberosity
  const patGroup = new THREE.Group();
  const patMid = lm.patApex.clone().lerp(tibTuberosity, 0.5);
  patMid.z += lm.antDir * s * 0.08;
  const patGeo = buildSculptedBand(
    [lm.patApex, patMid, tibTuberosity],
    s * 0.26,
    s * 0.075,
    { twist: 0.08, flare: 1.15 },
  );
  patGroup.add(new THREE.Mesh(patGeo, makeLigMat("#EAE3D7", 0.38)));
  items.push({ id: "patellar-ligament", layer: "tendons", group: patGroup, pin: patMid.clone() });

  return {
    items,
    pivot,
    flexQ,
    textures: existingTextures ? [] : [ligTex.map, ligTex.bumpMap, menTex.map],
  };
}
