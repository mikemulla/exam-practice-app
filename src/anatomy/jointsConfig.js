// Data-driven configuration & landmark builders for the 5 additional 3D joints:
// Elbow, Ankle, Shoulder, Hip, and Wrist.
// Reuses the existing cached upper-limb/bones.glb and lower-limb/bones.glb files
// (zero extra GLB downloads) and anchors every schematic ligament & fusion pin
// directly to live vertex-derived bone bounds.
import * as THREE from "three";

const COLLECT = (meshes) => {
  const pts = [];
  const v = new THREE.Vector3();
  for (const m of meshes || []) {
    m.updateWorldMatrix(true, false);
    const pos = m.geometry?.attributes?.position;
    if (!pos) continue;
    const step = pos.count > 10000 ? 4 : 1;
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      pts.push(v.clone());
    }
  }
  return pts;
};

const BOX = (pts) => {
  const b = new THREE.Box3();
  pts.forEach((p) => b.expandByPoint(p));
  return b;
};

const MEAN = (pts) => {
  const o = new THREE.Vector3();
  if (!pts.length) return o;
  pts.forEach((p) => o.add(p));
  return o.divideScalar(pts.length);
};

// Build a clean smooth tubular/elliptical ligament band between 2–4 points.
export function buildBandGeo(points, rx, rz, flare = 1.25) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 28;
  const radSegs = 12;
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [];
  const nrm = [];
  const uvs = [];
  const idx = [];
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vx = new THREE.Vector3();
  const nm = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const endDist = Math.abs(t - 0.5) * 2;
    const taper = 1 + (flare - 1) * Math.pow(endDist, 2.2);
    for (let j = 0; j <= radSegs; j++) {
      const v = j / radSegs;
      const th = v * Math.PI * 2;
      const lx = Math.cos(th) * rx * taper;
      const lz = Math.sin(th) * rz * taper;
      nm.copy(N).multiplyScalar(lx).addScaledVector(B, lz).normalize();
      vx.copy(P).addScaledVector(N, lx).addScaledVector(B, lz);
      pos.push(vx.x, vx.y, vx.z);
      nrm.push(nm.x, nm.y, nm.z);
      uvs.push(v, t * 2);
    }
  }
  const row = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export const JOINTS = {
  elbow: {
    slug: "elbow",
    title: "Elbow joint",
    subtitle: "CRITOE ossification centres & collateral ligaments",
    bonesUrl: "/models/anatomy/upper-limb/bones.glb",
    keepBones: ["humerus", "radius", "ulna"],
    credits: "Bones: Z-Anatomy (CC BY-SA 4.0) & BodyParts3D (CC BY-SA 2.1 JP). Ligaments are schematic geometry pending anatomy review.",
    defaultSelected: "ucl",
    structures: [
      {
        id: "ucl",
        shortName: "UCL",
        name: "Ulnar (medial) collateral ligament",
        role: "Resists valgus (outward) stress across the medial elbow; anterior bundle is the primary stabilizer.",
        attachments: "Medial epicondyle of humerus → coronoid process & olecranon of ulna.",
        clinical: "Injured in overhead throwing athletes; valgus stress test & 'Tommy John' reconstruction.",
      },
      {
        id: "rcl",
        shortName: "RCL",
        name: "Radial (lateral) collateral ligament",
        role: "Resists varus stress and blends with the annular ligament around the radial head.",
        attachments: "Lateral epicondyle of humerus → annular ligament & crista supinatoris of ulna.",
        clinical: "Involved in posterolateral rotatory instability after elbow dislocation.",
      },
      {
        id: "annular",
        shortName: "Annular lig.",
        name: "Annular ligament of radius",
        role: "Strong fibro-osseous ring wrapping the radial head so it pivots smoothly during pronation/supination.",
        attachments: "Anterior and posterior margins of the radial notch of the ulna.",
        clinical: "Pulled elbow (nursemaid's elbow) in toddlers occurs when the radial head slips under this ligament.",
      },
    ],
    ossification: [
      {
        id: "critoe-c",
        shortName: "Capitellum · 1y",
        name: "Capitellum (C in CRITOE)",
        appears: "~1 year",
        fuses: "14–16 yrs (F) · 15–16 yrs (M) — fuses with trochlea & lateral epicondyle first.",
        growingEnd: "No — distal humerus is NOT the growing end ('from the elbow I flee').",
        clinical: "First elbow ossification centre to appear. Key landmark on paediatric anterior humeral line.",
      },
      {
        id: "critoe-r",
        shortName: "Radial head · 3y",
        name: "Radial head (R in CRITOE)",
        appears: "~3–5 years",
        fuses: "14–16 yrs (F) · 16–17 yrs (M)",
        growingEnd: "No — distal radius is the growing end.",
        clinical: "Check the radiocapitellar line on every paediatric elbow X-ray to exclude dislocation.",
      },
      {
        id: "critoe-i",
        shortName: "Med. epi. · 5y",
        name: "Internal / medial epicondyle (I in CRITOE)",
        appears: "~5–7 years",
        fuses: "16–18 yrs (last distal humeral centre to fuse).",
        growingEnd: "Apophysis (traction site for wrist flexors & UCL).",
        clinical: "Most commonly avulsed elbow apophysis; ulnar nerve runs directly behind it ('funny bone').",
      },
      {
        id: "critoe-t",
        shortName: "Trochlea · 7y",
        name: "Trochlea (T in CRITOE)",
        appears: "~7–8 years",
        fuses: "14–16 yrs (with capitellum & lateral epicondyle).",
        growingEnd: "No.",
        clinical: "Often appears fragmented/irregular initially — normal variant, not a fracture.",
      },
      {
        id: "critoe-o",
        shortName: "Olecranon · 9y",
        name: "Olecranon (O in CRITOE)",
        appears: "~9–10 years",
        fuses: "14–16 yrs (F) · 16–18 yrs (M)",
        growingEnd: "No — distal ulna is the growing end.",
        clinical: "Wait until ~9 yrs before expecting it on lateral X-ray; avoid calling it an avulsion.",
      },
      {
        id: "critoe-e",
        shortName: "Lat. epi. · 11y",
        name: "External / lateral epicondyle (E in CRITOE)",
        appears: "~11 years",
        fuses: "14–16 yrs (unites with capitellum/trochlea).",
        growingEnd: "Apophysis (common extensor origin).",
        clinical: "Site of lateral epicondylitis ('tennis elbow'). Remember CRITOE: 1–3–5–7–9–11!",
      },
    ],
    build(boneMap) {
      const hum = COLLECT(boneMap.humerus);
      const rad = COLLECT(boneMap.radius);
      const uln = COLLECT(boneMap.ulna);
      if (!hum.length || !rad.length || !uln.length) return null;
      const humB = BOX(hum);
      const radB = BOX(rad);
      const ulnB = BOX(uln);
      const humH = humB.max.y - humB.min.y;
      const distHum = hum.filter((p) => p.y <= humB.min.y + humH * 0.16);
      const proxRad = rad.filter((p) => p.y >= radB.max.y - (radB.max.y - radB.min.y) * 0.12);
      const proxUln = uln.filter((p) => p.y >= ulnB.max.y - (ulnB.max.y - ulnB.min.y) * 0.15);
      const center = MEAN(distHum);
      const radHead = MEAN(proxRad);
      const ulnHead = MEAN(proxUln);
      const jointY = (humB.min.y + radB.max.y) * 0.5;
      center.y = jointY;

      const latDir = radHead.x >= ulnHead.x ? 1 : -1;
      const medDir = -latDir;
      const dhB = BOX(distHum);
      const halfW = Math.max(0.025, (dhB.max.x - dhB.min.x) * 0.5);
      const halfD = Math.max(0.014, (dhB.max.z - dhB.min.z) * 0.5);

      const medEpi = new THREE.Vector3(center.x + medDir * halfW * 0.98, jointY + halfW * 0.25, center.z);
      const latEpi = new THREE.Vector3(center.x + latDir * halfW * 0.92, jointY + halfW * 0.22, center.z);
      const uclDist = new THREE.Vector3(ulnHead.x + medDir * halfW * 0.32, jointY - halfW * 0.58, ulnHead.z);
      const rclDist = new THREE.Vector3(radHead.x + latDir * halfW * 0.26, radHead.y - halfW * 0.26, radHead.z);

      const bands = [
        {
          id: "ucl",
          geo: buildBandGeo([medEpi, medEpi.clone().lerp(uclDist, 0.5).add(new THREE.Vector3(medDir * halfW * 0.08, 0, 0)), uclDist], halfW * 0.11, halfW * 0.2),
          pin: medEpi.clone().lerp(uclDist, 0.5),
        },
        {
          id: "rcl",
          geo: buildBandGeo([latEpi, latEpi.clone().lerp(rclDist, 0.5).add(new THREE.Vector3(latDir * halfW * 0.08, 0, 0)), rclDist], halfW * 0.1, halfW * 0.14),
          pin: latEpi.clone().lerp(rclDist, 0.5),
        },
      ];
      // Annular ring wrapping the radial head
      const annPts = [];
      const annR = Math.max(0.01, halfW * 0.36);
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        annPts.push(new THREE.Vector3(radHead.x + Math.cos(a) * annR, radHead.y - halfW * 0.12, radHead.z + Math.sin(a) * annR));
      }
      bands.push({
        id: "annular",
        geo: buildBandGeo(annPts, halfW * 0.07, halfW * 0.11, 1.0),
        pin: new THREE.Vector3(radHead.x + latDir * annR, radHead.y - halfW * 0.12, radHead.z + halfD * 0.5),
      });

      const pins = [
        { id: "critoe-c", side: latDir > 0 ? "right" : "left", anchor: new THREE.Vector3(center.x + latDir * halfW * 0.42, jointY + halfW * 0.08, center.z + halfD * 0.7) },
        { id: "critoe-r", side: latDir > 0 ? "right" : "left", anchor: radHead.clone().add(new THREE.Vector3(latDir * halfW * 0.22, -halfW * 0.05, 0)) },
        { id: "critoe-i", side: medDir > 0 ? "right" : "left", anchor: medEpi.clone() },
        { id: "critoe-t", side: medDir > 0 ? "right" : "left", anchor: new THREE.Vector3(center.x + medDir * halfW * 0.32, jointY + halfW * 0.02, center.z + halfD * 0.65) },
        { id: "critoe-o", side: medDir > 0 ? "right" : "left", anchor: new THREE.Vector3(ulnHead.x, ulnB.max.y - halfW * 0.12, ulnHead.z - halfD * 0.85) },
        { id: "critoe-e", side: latDir > 0 ? "right" : "left", anchor: latEpi.clone() },
      ];
      return { center, dist: Math.max(0.2, halfW * 6.2), latDir, antDir: 1, bands, pins };
    },
  },

  ankle: {
    slug: "ankle",
    title: "Ankle joint",
    subtitle: "ATFL, CFL, deltoid ligament & distal tibia/fibula fusion",
    bonesUrl: "/models/anatomy/lower-limb/bones.glb",
    keepBones: ["tibia", "fibula", "talus", "calcaneus"],
    credits: "Bones: Z-Anatomy (CC BY-SA 4.0) & BodyParts3D (CC BY-SA 2.1 JP). Ligaments are schematic geometry pending anatomy review.",
    defaultSelected: "atfl",
    structures: [
      {
        id: "atfl",
        shortName: "ATFL",
        name: "Anterior talofibular ligament",
        role: "Resists anterior subluxation and inversion of the talus in plantarflexion.",
        attachments: "Anterior border of lateral malleolus → lateral neck of talus.",
        clinical: "Most commonly sprained ligament in the human body (inversion ankle injury). Tested with anterior drawer test.",
      },
      {
        id: "cfl",
        shortName: "CFL",
        name: "Calcaneofibular ligament",
        role: "Resists inversion in dorsiflexion and neutral ankle positions.",
        attachments: "Tip of lateral malleolus → lateral surface of calcaneus.",
        clinical: "Second most commonly injured ligament in lateral ankle sprains; tested with talar tilt test.",
      },
      {
        id: "deltoid",
        shortName: "Deltoid lig.",
        name: "Deltoid (medial collateral) ligament",
        role: "Broad, strong fan-shaped ligament resisting eversion of the ankle.",
        attachments: "Medial malleolus → talus, calcaneus (sustentaculum tali) & navicular.",
        clinical: "Stronger than the lateral ligaments — eversion forces often avulse the medial malleolus before tearing it.",
      },
      {
        id: "aitfl",
        shortName: "Syndesmosis",
        name: "Anterior inferior tibiofibular ligament",
        role: "Stabilizes the ankle mortise by holding distal tibia and fibula together.",
        attachments: "Anterior tubercle of distal tibia → anterior distal fibula.",
        clinical: "Torn in 'high ankle sprains' (external rotation injuries); squeeze test reproduces pain.",
      },
    ],
    ossification: [
      {
        id: "ank-tibia",
        shortName: "Distal tibia",
        name: "Distal tibial epiphysis",
        appears: "~1 year",
        fuses: "15–17 yrs (F) · 17–18 yrs (M)",
        growingEnd: "No — proximal tibia is the growing end.",
        clinical: "Closes asymmetrically (central → medial → lateral); creates Tillaux fracture pattern in teens.",
      },
      {
        id: "ank-fibula",
        shortName: "Distal fibula",
        name: "Distal fibular epiphysis",
        appears: "1–2 years (appears BEFORE proximal fibula!)",
        fuses: "15–17 yrs (fuses FIRST — exception to the law of ossification).",
        growingEnd: "No.",
        clinical: "Classic viva exception: distal fibula both appears first and fuses first.",
      },
      {
        id: "ank-calc",
        shortName: "Calcaneus",
        name: "Calcaneus",
        appears: "3–5 months IUL (body) · 6–8 yrs (posterior apophysis)",
        fuses: "14–16 yrs (F) · 16–18 yrs (M)",
        growingEnd: "Apophysis at Achilles tendon insertion.",
        clinical: "Heel pain in active children = Sever's disease (calcaneal apophysitis).",
      },
      {
        id: "ank-talus",
        shortName: "Talus",
        name: "Talus",
        appears: "6–7 months IUL",
        fuses: "No secondary centre typically (os trigonum occasionally persists).",
        growingEnd: "No muscular attachments.",
        clinical: "Talar neck fracture risks avascular necrosis of the talar body.",
      },
    ],
    build(boneMap) {
      const tib = COLLECT(boneMap.tibia);
      const fib = COLLECT(boneMap.fibula);
      const tal = COLLECT(boneMap.talus);
      const cal = COLLECT(boneMap.calcaneus);
      if (!tib.length || !fib.length || !tal.length) return null;
      const tibB = BOX(tib);
      const fibB = BOX(fib);
      const talB = BOX(tal);
      const calB = cal.length ? BOX(cal) : talB;
      const talC = MEAN(tal);
      const calC = cal.length ? MEAN(cal) : talC.clone().add(new THREE.Vector3(0, -0.03, -0.02));
      const tibDist = MEAN(tib.filter((p) => p.y <= tibB.min.y + 0.05));
      const fibDist = MEAN(fib.filter((p) => p.y <= fibB.min.y + 0.05));
      const latDir = fibDist.x >= tibDist.x ? 1 : -1;
      const medDir = -latDir;
      const s = Math.max(0.03, (talB.max.x - talB.min.x) * 0.65);

      const latMal = new THREE.Vector3(fibDist.x, fibB.min.y + s * 0.35, fibDist.z);
      const medMal = new THREE.Vector3(tibDist.x + medDir * s * 0.72, tibB.min.y + s * 0.45, tibDist.z);
      const talNeck = new THREE.Vector3(talC.x + latDir * s * 0.35, talC.y + s * 0.05, talB.max.z - s * 0.15);
      const calLat = new THREE.Vector3(calC.x + latDir * s * 0.55, calC.y + s * 0.15, calC.z - s * 0.1);
      const medFoot = new THREE.Vector3(talC.x + medDir * s * 0.58, talC.y - s * 0.18, talC.z + s * 0.1);
      const syndTib = new THREE.Vector3(tibDist.x + latDir * s * 0.32, tibB.min.y + s * 1.1, tibDist.z + s * 0.45);
      const syndFib = new THREE.Vector3(fibDist.x, fibB.min.y + s * 0.9, fibDist.z + s * 0.35);

      const bands = [
        { id: "atfl", geo: buildBandGeo([latMal, talNeck], s * 0.13, s * 0.08), pin: latMal.clone().lerp(talNeck, 0.5) },
        { id: "cfl", geo: buildBandGeo([latMal, calLat], s * 0.1, s * 0.1), pin: latMal.clone().lerp(calLat, 0.5) },
        { id: "deltoid", geo: buildBandGeo([medMal, medFoot], s * 0.12, s * 0.32), pin: medMal.clone().lerp(medFoot, 0.5) },
        { id: "aitfl", geo: buildBandGeo([syndTib, syndFib], s * 0.13, s * 0.08), pin: syndTib.clone().lerp(syndFib, 0.5) },
      ];
      const pins = [
        { id: "ank-tibia", side: medDir > 0 ? "right" : "left", anchor: medMal.clone().add(new THREE.Vector3(medDir * s * 0.1, s * 0.45, 0)) },
        { id: "ank-fibula", side: latDir > 0 ? "right" : "left", anchor: latMal.clone().add(new THREE.Vector3(latDir * s * 0.12, s * 0.15, 0)) },
        { id: "ank-calc", side: latDir > 0 ? "right" : "left", anchor: calLat.clone().add(new THREE.Vector3(0, -s * 0.2, -s * 0.3)) },
        { id: "ank-talus", side: medDir > 0 ? "right" : "left", anchor: talC.clone().add(new THREE.Vector3(0, s * 0.15, s * 0.4)) },
      ];
      return { center: talC.clone().add(new THREE.Vector3(0, s * 0.55, 0)), dist: Math.max(0.22, s * 6.8), latDir, antDir: 1, bands, pins };
    },
  },

  shoulder: {
    slug: "shoulder",
    title: "Shoulder joint",
    subtitle: "Glenohumeral, AC & coracoclavicular ligaments + fusion pins",
    bonesUrl: "/models/anatomy/upper-limb/bones.glb",
    keepBones: ["humerus", "scapula", "clavicle"],
    credits: "Bones: Z-Anatomy (CC BY-SA 4.0) & BodyParts3D (CC BY-SA 2.1 JP). Ligaments are schematic geometry pending anatomy review.",
    defaultSelected: "cc",
    structures: [
      {
        id: "cc",
        shortName: "Coracoclavicular",
        name: "Coracoclavicular ligament (conoid + trapezoid)",
        role: "Strongest stabilizer of the acromioclavicular (AC) joint; suspends the upper limb from the clavicle.",
        attachments: "Coracoid process of scapula → conoid tubercle & trapezoid line on underside of clavicle.",
        clinical: "Complete rupture causes Grade III+ AC separation ('step-off' deformity of the distal clavicle).",
      },
      {
        id: "ca",
        shortName: "Coracoacromial",
        name: "Coracoacromial ligament",
        role: "Forms the coracoacromial arch above the humeral head protecting the rotator cuff from superior dislocation.",
        attachments: "Coracoid process → tip of acromion.",
        clinical: "Contributes to subacromial impingement syndrome of the supraspinatus tendon.",
      },
      {
        id: "gh",
        shortName: "Glenohumeral",
        name: "Anterior glenohumeral ligament band",
        role: "Reinforces the anterior shoulder capsule; inferior band resists anterior dislocation in abduction/ER.",
        attachments: "Anterior glenoid labrum/rim → anatomical neck of humerus.",
        clinical: "Detached in a Bankart lesion during traumatic anterior shoulder dislocation.",
      },
    ],
    ossification: [
      {
        id: "sh-hum",
        shortName: "Prox. humerus",
        name: "Proximal humeral epiphysis",
        appears: "Head: 1 yr · Greater tubercle: 3 yrs · Lesser: 5 yrs (fuse together ~6 yrs)",
        fuses: "18–20 yrs (F slightly earlier than M)",
        growingEnd: "Yes — growing end of humerus ('to the shoulder I go').",
        clinical: "Salter-Harris injuries here remodel remarkably well because it is the growing end.",
      },
      {
        id: "sh-clav",
        shortName: "Clavicle",
        name: "Clavicle (sternal & acromial ends)",
        appears: "Shaft: 5–6 wks IUL (first bone to ossify) · Sternal end: 18–20 yrs",
        fuses: "Sternal end: 21–25 yrs (LAST long-bone epiphysis to fuse!)",
        growingEnd: "Intramembranous ossification in shaft.",
        clinical: "Best single bone for forensic age estimation between 18 and 25 years.",
      },
      {
        id: "sh-scap",
        shortName: "Acromion / coracoid",
        name: "Scapula (acromion & coracoid)",
        appears: "Coracoid: 1 yr · Acromion: 15–16 yrs",
        fuses: "Coracoid: 15–17 yrs · Acromion: 18–20 yrs",
        growingEnd: "No.",
        clinical: "Persistent unfused acromion (os acromiale) can mimic a fracture on trauma radiographs.",
      },
    ],
    build(boneMap) {
      const hum = COLLECT(boneMap.humerus);
      const sca = COLLECT(boneMap.scapula);
      const cla = COLLECT(boneMap.clavicle);
      if (!hum.length || !sca.length || !cla.length) return null;
      const humB = BOX(hum);
      const claB = BOX(cla);
      const scaB = BOX(sca);
      const humTop = MEAN(hum.filter((p) => p.y >= humB.max.y - 0.06));
      const latDir = humTop.x >= MEAN(sca).x ? 1 : -1;
      const s = 0.04;
      const acromion = new THREE.Vector3(scaB.max.x * (latDir > 0 ? 1 : 0) + scaB.min.x * (latDir < 0 ? 1 : 0), scaB.max.y - 0.015, humTop.z);
      const coracoid = new THREE.Vector3(humTop.x - latDir * 0.042, humTop.y + 0.025, humTop.z + 0.022);
      const claLat = new THREE.Vector3(claB.max.x * (latDir > 0 ? 1 : 0) + claB.min.x * (latDir < 0 ? 1 : 0), claB.max.y - 0.01, humTop.z);
      const glen = new THREE.Vector3(humTop.x - latDir * 0.032, humTop.y - 0.008, humTop.z + 0.02);

      const bands = [
        { id: "cc", geo: buildBandGeo([coracoid, claLat.clone().lerp(MEAN(cla), 0.2)], s * 0.14, s * 0.12), pin: coracoid.clone().lerp(claLat, 0.4) },
        { id: "ca", geo: buildBandGeo([coracoid, acromion], s * 0.11, s * 0.18), pin: coracoid.clone().lerp(acromion, 0.5) },
        { id: "gh", geo: buildBandGeo([glen, humTop.clone().add(new THREE.Vector3(0, -0.015, 0.025))], s * 0.14, s * 0.2), pin: glen.clone().lerp(humTop, 0.5) },
      ];
      const pins = [
        { id: "sh-hum", side: latDir > 0 ? "right" : "left", anchor: humTop.clone().add(new THREE.Vector3(latDir * 0.025, -0.025, 0)) },
        { id: "sh-clav", side: latDir > 0 ? "left" : "right", anchor: MEAN(cla) },
        { id: "sh-scap", side: latDir > 0 ? "left" : "right", anchor: acromion.clone() },
      ];
      return { center: humTop.clone().add(new THREE.Vector3(-latDir * 0.04, 0.0, 0)), dist: 0.34, latDir, antDir: 1, bands, pins };
    },
  },

  hip: {
    slug: "hip",
    title: "Hip joint",
    subtitle: "Iliofemoral (Y), pubofemoral & ischiofemoral + pelvic fusion",
    bonesUrl: "/models/anatomy/lower-limb/bones.glb",
    keepBones: ["hip-bone", "femur"],
    credits: "Bones: Z-Anatomy (CC BY-SA 4.0) & BodyParts3D (CC BY-SA 2.1 JP). Ligaments are schematic geometry pending anatomy review.",
    defaultSelected: "iliofemoral",
    structures: [
      {
        id: "iliofemoral",
        shortName: "Iliofemoral (Y)",
        name: "Iliofemoral ligament (Y-ligament of Bigelow)",
        role: "Strongest ligament in the human body; prevents hyperextension of the hip while standing.",
        attachments: "AIIS & acetabular rim → intertrochanteric line of femur.",
        clinical: "Allows passive standing balance with minimal muscular effort. Inverted-Y shape.",
      },
      {
        id: "pubofemoral",
        shortName: "Pubofemoral",
        name: "Pubofemoral ligament",
        role: "Reinforces the anteroinferior capsule; resists excessive abduction and extension.",
        attachments: "Superior pubic ramus → inferior intertrochanteric line.",
        clinical: "Tightens during hip abduction (classic exam pearl).",
      },
      {
        id: "ischiofemoral",
        shortName: "Ischiofemoral",
        name: "Ischiofemoral ligament",
        role: "Reinforces the posterior capsule; resists hyperextension and internal rotation.",
        attachments: "Ischial rim of acetabulum → base of greater trochanter.",
        clinical: "Weakest of the three capsular ligaments — posterior hip dislocation is most common ('dashboard injury').",
      },
    ],
    ossification: [
      {
        id: "hip-crest",
        shortName: "Iliac crest",
        name: "Iliac crest apophysis (Risser sign)",
        appears: "14–16 years (lateral → medial)",
        fuses: "20–23 years",
        growingEnd: "Apophysis.",
        clinical: "Used clinically to grade skeletal maturity in adolescent idiopathic scoliosis (Risser stages 0–5).",
      },
      {
        id: "hip-trirad",
        shortName: "Triradiate cart.",
        name: "Triradiate cartilage (acetabulum)",
        appears: "Ilium, ischium & pubis meet in Y-shaped cartilage from birth.",
        fuses: "12–15 years",
        growingEnd: "Pelvic growth plate.",
        clinical: "Do not mistake the triradiate cartilage for an acetabular fracture in children!",
      },
      {
        id: "hip-head",
        shortName: "Femoral head",
        name: "Femoral head epiphysis",
        appears: "6 months – 1 year",
        fuses: "17–19 years (F slightly earlier than M)",
        growingEnd: "No — distal femur is the growing end.",
        clinical: "Slipped capital femoral epiphysis (SCFE) occurs in obese adolescents before fusion.",
      },
      {
        id: "hip-gt",
        shortName: "Greater troch.",
        name: "Greater trochanter apophysis",
        appears: "3–4 years",
        fuses: "17–18 years",
        growingEnd: "Apophysis (abductor insertion).",
        clinical: "Maintains neck-shaft angle geometry during childhood growth.",
      },
    ],
    build(boneMap) {
      const fem = COLLECT(boneMap.femur);
      const hip = COLLECT(boneMap["hip-bone"]);
      if (!fem.length || !hip.length) return null;
      const femB = BOX(fem);
      const hipB = BOX(hip);
      const femTop = MEAN(fem.filter((p) => p.y >= femB.max.y - 0.08));
      const hipC = MEAN(hip);
      const latDir = femTop.x >= hipC.x ? 1 : -1;
      const s = 0.05;
      const head = new THREE.Vector3(femTop.x - latDir * 0.02, femB.max.y - 0.025, femTop.z);
      const gt = new THREE.Vector3(femTop.x + latDir * 0.032, femB.max.y - 0.045, femTop.z);
      const aiis = new THREE.Vector3(hipC.x + latDir * 0.04, hipC.y + 0.02, hipB.max.z - 0.03);
      const pubis = new THREE.Vector3(hipC.x - latDir * 0.025, hipB.min.y + 0.045, hipB.max.z - 0.02);
      const isch = new THREE.Vector3(hipC.x + latDir * 0.015, hipB.min.y + 0.055, hipB.min.z + 0.03);
      const crest = new THREE.Vector3(hipC.x + latDir * 0.06, hipB.max.y - 0.02, hipC.z);

      const bands = [
        { id: "iliofemoral", geo: buildBandGeo([aiis, gt.clone().add(new THREE.Vector3(-latDir * 0.01, -0.02, 0.025))], s * 0.16, s * 0.2), pin: aiis.clone().lerp(gt, 0.5) },
        { id: "pubofemoral", geo: buildBandGeo([pubis, head.clone().add(new THREE.Vector3(0, -0.035, 0.02))], s * 0.12, s * 0.12), pin: pubis.clone().lerp(head, 0.5) },
        { id: "ischiofemoral", geo: buildBandGeo([isch, gt.clone().add(new THREE.Vector3(0, -0.015, -0.025))], s * 0.14, s * 0.14), pin: isch.clone().lerp(gt, 0.5) },
      ];
      const pins = [
        { id: "hip-crest", side: latDir > 0 ? "right" : "left", anchor: crest },
        { id: "hip-trirad", side: latDir > 0 ? "left" : "right", anchor: head.clone().add(new THREE.Vector3(-latDir * 0.015, 0.015, 0.01)) },
        { id: "hip-head", side: latDir > 0 ? "left" : "right", anchor: head.clone() },
        { id: "hip-gt", side: latDir > 0 ? "right" : "left", anchor: gt.clone() },
      ];
      return { center: head.clone().add(new THREE.Vector3(-latDir * 0.02, 0.01, 0)), dist: 0.42, latDir, antDir: 1, bands, pins };
    },
  },

  wrist: {
    slug: "wrist",
    title: "Wrist joint",
    subtitle: "Radiocarpal ligaments & carpal bone-age ossification",
    bonesUrl: "/models/anatomy/upper-limb/bones.glb",
    keepBones: ["radius", "ulna", "capitate-bone", "hamate-bone", "lunate-bone", "pisiform-bone", "scaphoid-bone", "trapezium-bone", "trapezoid-bone", "triquetrum-bone"],
    credits: "Bones: Z-Anatomy (CC BY-SA 4.0) & BodyParts3D (CC BY-SA 2.1 JP). Ligaments are schematic geometry pending anatomy review.",
    defaultSelected: "palmar-rc",
    structures: [
      {
        id: "palmar-rc",
        shortName: "Palmar RC",
        name: "Palmar radiocarpal ligament",
        role: "Strong broad band carrying the hand with the radius during pronation/supination.",
        attachments: "Distal anterior radius → lunate, capitate & scaphoid.",
        clinical: "Much stronger than the dorsal radiocarpal ligament.",
      },
      {
        id: "rcl-w",
        shortName: "Radial collat.",
        name: "Radial collateral ligament of wrist",
        role: "Prevents excessive ulnar deviation.",
        attachments: "Radial styloid process → scaphoid & trapezium.",
        clinical: "Classic tender landmark directly adjacent to the anatomical snuffbox.",
      },
      {
        id: "ucl-w",
        shortName: "Ulnar collat.",
        name: "Ulnar collateral ligament of wrist",
        role: "Prevents excessive radial deviation.",
        attachments: "Ulnar styloid process → triquetrum & pisiform.",
        clinical: "Associated with TFCC injuries during falls on an outstretched hand.",
      },
    ],
    ossification: [
      { id: "wr-rad", shortName: "Distal radius · 1y", name: "Distal radial epiphysis", appears: "~1 year", fuses: "17–19 years (growing end!)", growingEnd: "Yes — distal radius is the growing end.", clinical: "Classic site of Colles' fracture and Salter-Harris type II injury." },
      { id: "wr-uln", shortName: "Distal ulna · 5y", name: "Distal ulnar epiphysis", appears: "5–6 years", fuses: "17–20 years (growing end!)", growingEnd: "Yes — distal ulna is the growing end.", clinical: "Appears much later than the distal radius." },
      { id: "wr-cap", shortName: "Capitate · 2m", name: "Capitate (1st carpal)", appears: "2–3 months", fuses: "Single centre; mature by adolescence", growingEnd: "No.", clinical: "First carpal bone visible on paediatric hand/wrist X-ray." },
      { id: "wr-sca", shortName: "Scaphoid · 5y", name: "Scaphoid (5th carpal)", appears: "4–6 years", fuses: "Single centre; mature by adolescence", growingEnd: "No.", clinical: "Most commonly fractured carpal; retrograde blood supply risks AVN." },
      { id: "wr-pis", shortName: "Pisiform · 10y", name: "Pisiform (last carpal)", appears: "8–12 years", fuses: "Sesamoid bone in FCU tendon", growingEnd: "No.", clinical: "Last carpal bone to ossify — marks approach of puberty." },
    ],
    build(boneMap) {
      const rad = COLLECT(boneMap.radius);
      const uln = COLLECT(boneMap.ulna);
      const cap = COLLECT(boneMap["capitate-bone"]);
      const sca = COLLECT(boneMap["scaphoid-bone"]);
      const pis = COLLECT(boneMap["pisiform-bone"]);
      if (!rad.length || !uln.length || !cap.length) return null;
      const radB = BOX(rad);
      const ulnB = BOX(uln);
      const radD = MEAN(rad.filter((p) => p.y <= radB.min.y + 0.04));
      const ulnD = MEAN(uln.filter((p) => p.y <= ulnB.min.y + 0.04));
      const capC = MEAN(cap);
      const scaC = sca.length ? MEAN(sca) : capC.clone();
      const pisC = pis.length ? MEAN(pis) : ulnD.clone().add(new THREE.Vector3(0, -0.02, 0));
      const latDir = radD.x >= ulnD.x ? 1 : -1;
      const medDir = -latDir;
      const s = 0.025;

      const bands = [
        { id: "palmar-rc", geo: buildBandGeo([radD.clone().add(new THREE.Vector3(0, -0.005, 0.01)), capC.clone().add(new THREE.Vector3(0, 0, 0.008))], s * 0.22, s * 0.1), pin: radD.clone().lerp(capC, 0.5).add(new THREE.Vector3(0, 0, 0.012)) },
        { id: "rcl-w", geo: buildBandGeo([radD.clone().add(new THREE.Vector3(latDir * 0.012, -0.005, 0)), scaC.clone().add(new THREE.Vector3(latDir * 0.006, 0, 0))], s * 0.1, s * 0.1), pin: radD.clone().lerp(scaC, 0.5).add(new THREE.Vector3(latDir * 0.012, 0, 0)) },
        { id: "ucl-w", geo: buildBandGeo([ulnD.clone().add(new THREE.Vector3(medDir * 0.006, -0.005, 0)), pisC], s * 0.1, s * 0.1), pin: ulnD.clone().lerp(pisC, 0.5) },
      ];
      const pins = [
        { id: "wr-rad", side: latDir > 0 ? "right" : "left", anchor: radD.clone().add(new THREE.Vector3(latDir * 0.01, 0.01, 0)) },
        { id: "wr-uln", side: medDir > 0 ? "right" : "left", anchor: ulnD.clone().add(new THREE.Vector3(medDir * 0.01, 0.01, 0)) },
        { id: "wr-cap", side: latDir > 0 ? "right" : "left", anchor: capC.clone() },
        { id: "wr-sca", side: latDir > 0 ? "right" : "left", anchor: scaC.clone() },
        { id: "wr-pis", side: medDir > 0 ? "right" : "left", anchor: pisC.clone() },
      ];
      return { center: capC.clone().add(new THREE.Vector3(0, 0.02, 0)), dist: 0.18, latDir, antDir: 1, bands, pins };
    },
  },
};
