// The 3D anatomy library: one entry per body region.
// A region with ready: true has its model files in public/models/anatomy/<slug>/.
export const REGIONS = [
  { slug: "upper-limb", title: "Upper limb", blurb: "Shoulder, arm, forearm and hand", ready: true },
  { slug: "lower-limb", title: "Lower limb", blurb: "Hip, thigh, leg and foot", ready: true },
  { slug: "thorax", title: "Thorax", blurb: "Heart, lungs, rib cage and great vessels", ready: true },
  { slug: "abdomen-pelvis", title: "Abdomen and pelvis", blurb: "Abdominal organs, wall and male pelvis", ready: true },
  { slug: "female-pelvis", title: "Female pelvis", blurb: "Uterus, ovaries, tubes and their ligaments", ready: true },
  { slug: "head-neck", title: "Head and neck", blurb: "Skull, face and neck", ready: true },
  { slug: "back", title: "Back", blurb: "Vertebral column and back muscles", ready: true },
];

// "By system" view: each system opens a region with only these layers switched on.
export const SYSTEMS = [
  { id: "bones", title: "Skeleton", blurb: "Bones and cartilage", layers: ["bones"] },
  { id: "muscles", title: "Muscles", blurb: "Muscles with their attachment areas", layers: ["bones", "muscles"] },
  { id: "organs", title: "Organs", blurb: "Organs in place inside the skeleton", layers: ["bones", "organs"] },
  { id: "nerves", title: "Nerves", blurb: "Plexuses and named nerves", layers: ["bones", "nerves"] },
  { id: "vessels", title: "Blood vessels", blurb: "Arteries and veins", layers: ["bones", "vessels"] },
];

export const regionBase = (slug) => `/models/anatomy/${slug}`;
// Change the number whenever the model files change, so browsers fetch the new ones at once
// instead of showing yesterday's copy. The library and the guesser must use the same address.
const MODELS_VERSION = 2;
export const modelUrl = (base, file) => `${base}/${file}?v=${MODELS_VERSION}`;

// Loads a region's list of structures (names, groups, which model part belongs to what).
const cache = new Map();
export function loadRegion(slug) {
  if (!cache.has(slug)) {
    cache.set(
      slug,
      fetch(`${regionBase(slug)}/structures.json`).then((r) => {
        if (!r.ok) throw new Error(`structures.json: HTTP ${r.status}`);
        return r.json();
      }),
    );
  }
  return cache.get(slug);
}

export const LAYER_NOUN = { bones: "Bone", muscles: "Muscle", nerves: "Nerve", vessels: "Vessel" };
export const KIND_LABEL = {
  bone: "Bone",
  context: "Bone",
  muscle: "Muscle",
  organ: "Organ",
  tendon: "Tendon",
  ligament: "Ligament",
  fold: "Peritoneal fold",
  pouch: "Peritoneal pouch",
  fascia: "Fascia",
  retinaculum: "Retinaculum",
  nerve: "Nerve",
  artery: "Artery",
  vein: "Vein",
};
