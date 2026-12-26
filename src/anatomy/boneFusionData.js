// High-yield ossification & epiphyseal fusion reference for Bambo 3D Anatomy.
// Textbook consensus ranges (Gray's / Snell / Last's / Forensic Osteology);
// females generally fuse 1–2 years earlier than males.

const EXACT = {
  // ---- Upper limb ----
  clavicle: {
    title: "Clavicle",
    primary: "Two centres in shaft at 5–6 wks IUL (first bone in the body to begin ossification; intramembranous).",
    secondary: "Sternal end: appears 18–20 yrs · acromial end: variable (occasionally ~18 yrs).",
    fuses: "Sternal end: 21–25 yrs (last long-bone epiphysis in the body to fuse).",
    clinical: "Classic age-estimation bone for young adults (18–25 yrs). Only long bone that ossifies in membrane.",
  },
  scapula: {
    title: "Scapula",
    primary: "Body/spine: 8 wks IUL.",
    secondary: "Coracoid (1 yr; subcoracoid 10 yrs), acromion (15–16 yrs), glenoid rim & inferior angle (~15–16 yrs).",
    fuses: "Coracoid 15–17 yrs · acromion & inferior angle 18–20 yrs · medial border by 20–21 yrs.",
    clinical: "Unfused acromion (os acromiale) mimics a fracture on shoulder X-rays.",
  },
  humerus: {
    title: "Humerus",
    primary: "Shaft: 8 wks IUL.",
    secondary: "Proximal (head 1 yr, greater tubercle 3 yrs, lesser 5 yrs — unite by 6 yrs). Distal CRITOE: Capitellum 1, Internal epicondyle 5, Trochlea 7, External epicondyle 11 yrs.",
    fuses: "Proximal (growing end): 18–20 yrs (F slightly earlier). Distal: capitellum/trochlea/lat. epi. 14–16 yrs; medial epicondyle 16–18 yrs.",
    clinical: "Growing end is proximal ('to the shoulder I go, from the elbow I flee'). Remember CRITOE for paediatric elbow X-rays!",
  },
  radius: {
    title: "Radius",
    primary: "Shaft: 8 wks IUL.",
    secondary: "Proximal head: 3–5 yrs (R in CRITOE) · distal end: 1 yr.",
    fuses: "Proximal: 14–16 yrs (F) / 16–17 yrs (M) · distal (growing end): 17–19 yrs.",
    clinical: "Distal radius is the growing end and the classic site of Colles' fracture & Salter-Harris type II injury.",
  },
  ulna: {
    title: "Ulna",
    primary: "Shaft: 8 wks IUL.",
    secondary: "Olecranon: 9–10 yrs (O in CRITOE) · distal head: 5–6 yrs.",
    fuses: "Olecranon: 14–16 yrs (F) / 16–18 yrs (M) · distal (growing end): 17–20 yrs.",
    clinical: "Olecranon apophysis appears around age 9–10; avulsion must be distinguished from a normal growth plate.",
  },
  "capitate-bone": {
    title: "Capitate",
    primary: "1st carpal to ossify: 2–3 months.",
    secondary: "None (single endochondral centre).",
    fuses: "Complete ossification by adolescence.",
    clinical: "First carpal bone seen on infant wrist X-rays (spiral order: Capitate → Hamate → Triquetrum → Lunate → Scaphoid/Trapezium/Trapezoid → Pisiform).",
  },
  "hamate-bone": {
    title: "Hamate",
    primary: "2nd carpal to ossify: 3–4 months.",
    secondary: "None (hook ossifies with body).",
    fuses: "Complete ossification by adolescence.",
    clinical: "Hook of hamate fracture threatens the deep branch of the ulnar nerve (Guyon's canal).",
  },
  "triquetrum-bone": {
    title: "Triquetrum",
    primary: "3rd carpal to ossify: 2–3 years.",
    secondary: "None.",
    fuses: "Complete ossification by adolescence.",
    clinical: "Commonly shows a dorsal chip avulsion fracture on lateral wrist X-ray.",
  },
  "lunate-bone": {
    title: "Lunate",
    primary: "4th carpal to ossify: 3–4 years.",
    secondary: "None.",
    fuses: "Complete ossification by adolescence.",
    clinical: "Most commonly dislocated carpal bone; risks median nerve compression and avascular necrosis (Kienböck disease).",
  },
  "scaphoid-bone": {
    title: "Scaphoid",
    primary: "5th carpal to ossify: 4–6 years.",
    secondary: "None.",
    fuses: "Complete ossification by adolescence.",
    clinical: "Most commonly fractured carpal bone. Retrograde blood supply places the proximal pole at high risk of AVN.",
  },
  "trapezium-bone": {
    title: "Trapezium",
    primary: "4–6 years (with scaphoid & trapezoid).",
    secondary: "None.",
    fuses: "Complete ossification by adolescence.",
    clinical: "Forms the saddle joint with the 1st metacarpal (classic site for thumb CMC osteoarthritis).",
  },
  "trapezoid-bone": {
    title: "Trapezoid",
    primary: "4–6 years (with scaphoid & trapezium).",
    secondary: "None.",
    fuses: "Complete ossification by adolescence.",
    clinical: "Least commonly fractured carpal bone because it sits deeply wedged in the distal row.",
  },
  "pisiform-bone": {
    title: "Pisiform",
    primary: "Last carpal to ossify: 8–12 years.",
    secondary: "None (sesamoid bone in FCU tendon).",
    fuses: "Complete ossification by ~12–15 yrs.",
    clinical: "Often appears slightly earlier in girls; landmark for the ulnar nerve and artery.",
  },

  // ---- Lower limb ----
  "hip-bone": {
    title: "Hip bone (innominate)",
    primary: "Ilium (8 wks IUL), ischium (4 mos IUL), pubis (4–5 mos IUL).",
    secondary: "Triradiate cartilage (acetabulum), iliac crest (14–16 yrs), ischial tuberosity (15–16 yrs), ASIS/AIIS.",
    fuses: "Ischiopubic ramus: 7–8 yrs · triradiate cartilage: 12–15 yrs · iliac crest (Risser sign): 20–23 yrs · ischial tuberosity: 20–25 yrs.",
    clinical: "Iliac crest fusion tracks skeletal maturity for scoliosis (Risser sign). Ischial tuberosity avulsion occurs in adolescent sprinters.",
  },
  femur: {
    title: "Femur",
    primary: "Shaft: 7 wks IUL (second long bone to ossify after clavicle).",
    secondary: "Distal: at birth (36 wks–term) · head: 6 mos–1 yr · greater trochanter: 3–4 yrs · lesser trochanter: 12–14 yrs.",
    fuses: "Lesser trochanter 16–17 yrs · greater trochanter 17–18 yrs · head 17–19 yrs · distal (growing end) 16–18 yrs (F) / 18–20 yrs (M).",
    clinical: "Distal femoral epiphysis present at term = classic medicolegal sign of fetal maturity/viability.",
  },
  patella: {
    title: "Patella",
    primary: "3–6 years (multiple small ossification centres).",
    secondary: "Sesamoid bone inside quadriceps tendon.",
    fuses: "Centres coalesce by puberty (~12–15 yrs).",
    clinical: "Incomplete fusion causes a bipartite patella (typically superolateral) — don't mistake it for a fracture.",
  },
  tibia: {
    title: "Tibia",
    primary: "Shaft: 7 wks IUL.",
    secondary: "Proximal: shortly before/at birth (with tibial tuberosity tongue) · distal (medial malleolus): 1 yr.",
    fuses: "Distal: 15–17 yrs (F) / 17–18 yrs (M) · proximal (growing end): 16–18 yrs (F) / 18–20 yrs (M).",
    clinical: "Traction apophysitis at the immature tibial tuberosity causes Osgood-Schlatter disease in active teens.",
  },
  fibula: {
    title: "Fibula",
    primary: "Shaft: 8 wks IUL.",
    secondary: "Distal (lateral malleolus): 1–2 yrs · proximal head: 3–4 yrs.",
    fuses: "Distal: 15–17 yrs · proximal (growing end): 18–20 yrs.",
    clinical: "Exception to the ossification law: distal fibula appears FIRST (1–2 yrs) and fuses FIRST (15–17 yrs).",
  },
  calcaneus: {
    title: "Calcaneus",
    primary: "Body: 3rd–5th month IUL (usually present at birth).",
    secondary: "Posterior calcaneal apophysis: 6–8 yrs.",
    fuses: "14–16 yrs (F) / 16–18 yrs (M).",
    clinical: "Apophysitis at the Achilles insertion in active children causes Sever's disease.",
  },
  talus: {
    title: "Talus",
    primary: "6th–7th month IUL (usually present at birth).",
    secondary: "None typically (os trigonum may persist posteriorly).",
    fuses: "Complete ossification by adolescence.",
    clinical: "No muscular attachments; tenuous blood supply puts talar neck fractures at high risk of AVN.",
  },
  "navicular-bone": {
    title: "Navicular (foot)",
    primary: "3–4 years.",
    secondary: "None (accessory navicular sometimes persists medially).",
    fuses: "Complete ossification by adolescence.",
    clinical: "Avascular necrosis of the paediatric tarsal navicular is Köhler's disease.",
  },
  "cuboid-bone": {
    title: "Cuboid",
    primary: "9th month IUL (at birth).",
    secondary: "None.",
    fuses: "Complete ossification by adolescence.",
    clinical: "Presence of cuboid + distal femur + proximal tibia at birth supports term maturity.",
  },

  // ---- Axial / Spine / Thorax ----
  sacrum: {
    title: "Sacrum",
    primary: "Each sacral segment has 3 primary centres (body + 2 arches) in utero.",
    secondary: "Epiphyseal plates & lateral costal elements.",
    fuses: "Segments fuse from below upward (S4–S5 ~18 yrs; S1–S2 last, 20–25 yrs).",
    clinical: "S1–S2 gap may remain visible into the early 20s; useful in forensic age estimation.",
  },
  coccyx: {
    title: "Coccyx",
    primary: "Co1 at birth; Co2–Co4 between 1 and 20 yrs.",
    secondary: "Variable.",
    fuses: "Co2–Co4 fuse in adolescence; Co1 often fuses to sacrum in middle/late adulthood.",
    clinical: "Variable fusion causes coccyx contour differences on pelvic X-rays.",
  },
  sternum: {
    title: "Sternum",
    primary: "Manubrium (5 mos IUL), sternebrae 1–4 (5–9 mos IUL), xiphoid (~3 yrs).",
    secondary: "None.",
    fuses: "Sternebrae fuse bottom-up (14–25 yrs). Xiphisternal joint ~40 yrs. Manubriosternal joint usually stays fibrocartilaginous (angle of Louis).",
    clinical: "Sternal angle (Louis) marks the 2nd costal cartilage, T4/T5 disc, and carina level.",
  },
  "first-rib": {
    title: "1st Rib",
    primary: "Shaft: ~8 wks IUL.",
    secondary: "Head & tubercle: ~16 yrs.",
    fuses: "20–25 yrs.",
    clinical: "Broad, flat, protected behind the clavicle; fracture implies high-energy chest trauma.",
  },
};

const PATTERN_RULES = [
  [/cuneiform/, {
    title: "Cuneiform bones",
    primary: "Lateral (1 yr), medial (2 yrs), intermediate (3 yrs).",
    secondary: "None.",
    fuses: "Complete ossification by adolescence.",
    clinical: "Remember appearance order: Lateral (1), Medial (2), Intermediate (3).",
  }],
  [/metacarpal/, {
    title: "Metacarpal",
    primary: "Shaft: 9 wks IUL.",
    secondary: "1st MC: base (2–3 yrs). 2nd–5th MCs: heads (2 yrs).",
    fuses: "14–17 yrs (F) / 16–19 yrs (M).",
    clinical: "The 1st metacarpal behaves like a phalanx (epiphysis at the BASE, not the head!).",
  }],
  [/metatarsal/, {
    title: "Metatarsal",
    primary: "Shaft: 9–10 wks IUL.",
    secondary: "1st MT: base (3 yrs). 2nd–5th MTs: heads (3–4 yrs).",
    fuses: "15–18 yrs (F) / 17–20 yrs (M).",
    clinical: "5th MT base styloid apophysis runs longitudinally — don't confuse with a transverse Jones/avulsion fracture.",
  }],
  [/phalanx.*foot|phalanx.*toe/, {
    title: "Phalanx (foot)",
    primary: "Shaft: 9–15 wks IUL.",
    secondary: "Single epiphysis at the BASE (2–4 yrs).",
    fuses: "14–17 yrs (F) / 16–19 yrs (M).",
    clinical: "Normal secondary centres at the base must not be misread as corner fractures in children.",
  }],
  [/phalanx.*hand|phalanx.*finger/, {
    title: "Phalanx (hand)",
    primary: "Shaft: 8–12 wks IUL.",
    secondary: "Single epiphysis at the BASE (1–3 yrs).",
    fuses: "14–16 yrs (F) / 16–18 yrs (M).",
    clinical: "Proximal & middle phalanx bases align with the Greulich-Pyle bone-age atlas.",
  }],
  [/^rib-/, {
    title: "Rib",
    primary: "Shaft: ~8 wks IUL (endochondral).",
    secondary: "Head, articular tubercle & non-articular tubercle: ~15–16 yrs.",
    fuses: "20–25 yrs.",
    clinical: "Typical ribs ossify from one primary and three secondary centres.",
  }],
  [/^vertebra-/, {
    title: "Vertebra",
    primary: "3 centres: 1 centrum + 2 neural arch halves (8–10 wks IUL).",
    secondary: "5 centres: spinous process, 2 transverse processes, superior & inferior ring epiphyses (~16 yrs).",
    fuses: "Neural arches fuse posteriorly 1–3 yrs; neurocentral junction 3–6 yrs; ring epiphyses 20–25 yrs.",
    clinical: "Failure of posterior neural-arch fusion causes spina bifida occulta (most commonly L5/S1).",
  }],
];

/**
 * Return ossification & fusion data for a bone structure id/name, or null if not applicable.
 */
export function getBoneFusion(id, name = "") {
  const key = (id || "").toLowerCase();
  if (EXACT[key]) return EXACT[key];
  for (const [rx, data] of PATTERN_RULES) {
    if (rx.test(key)) return { ...data, title: name || data.title };
  }
  return null;
}
