# OBGYN 3D viewer (`/anatomy`)

## What was added
- `src/anatomy/AnatomyViewer.jsx`: the page. App.jsx lazy-loads it, so three.js (about 270 KB gzipped) only downloads when a student opens `/anatomy`.
- `src/anatomy/anatomyStore.js`: the Zustand store. It holds `visibleSystems`, `opacity`, `selected` and `gestationalWeek`.
- `src/anatomy/fetalGrowth.json`: the week 4–40 table of CRL, crown–heel length and uterus size.
- `src/anatomy/anatomy.css`: phone-first layout. On screens 900 px and wider, the controls sit to the right.
- `public/models/credits.json`: attribution for each model, shown under "Model credits".
- `App.jsx`: new protected route `/anatomy`. `vercel.json`: rewrite and noindex rules for `/anatomy`.
- New packages: `three`, `@react-three/fiber`, `@react-three/drei`, `zustand`. Run `npm install` once.

## Before it goes live
1. Download both models from Sketchfab as **glTF**. On each model's page, check that the licence under Download says **CC Attribution**; NonCommercial won't work on a site with ads.
2. Paste each model's Sketchfab URL into `"link"` in `public/models/credits.json`.
3. Compress both files with the command below, then put them at `public/models/fetus.glb` and `public/models/womb.glb`.
4. If the womb file has its own fetus, add that mesh's name to `hideMeshes` in `MODELS` at the top of `AnatomyViewer.jsx`. The Blender steps below show how to find or split it.
5. Set `baseWeek` in `MODELS` to the week each model shows (40 if it's a term baby).

## Compress (meshopt + WebP, mesh names kept)
Run from the folder holding the downloads:
```
npx @gltf-transform/cli optimize fetus-original.glb fetus.glb --compress meshopt --texture-compress webp --texture-size 2048 --join false --flatten false --instance false --palette false --simplify false
npx @gltf-transform/cli optimize womb-original.glb womb.glb --compress meshopt --texture-compress webp --texture-size 2048 --join false --flatten false --instance false --palette false --simplify false
```
- `--join false`, `--flatten false` and `--palette false` stop meshes and materials being merged or renamed, which keeps tap-to-select names intact.
- If a file is still over about 2 MB, add `--simplify true --simplify-ratio 0.5`. Names are still kept.
- To list the mesh names: `npx @gltf-transform/cli inspect womb.glb`.
- Tested: a 595 KB test model came out at 106 KB with every name intact.

## If the womb's fetus isn't a separate mesh (Blender)
1. File > Import > glTF 2.0 and open the womb file.
2. Click the model. If the Outliner (top right) shows one object for the womb and fetus together, it needs splitting.
3. Press Tab for Edit Mode, hover over the fetus and press **L** to select connected geometry. Add more parts with Shift+L until the whole fetus is selected. Use Ctrl+L if it's all one piece.
4. Press **P > Selection**. The fetus becomes its own object.
5. Press Tab to leave Edit Mode. In the Outliner, double-click the new object and rename it `Fetus` (do the same for `Uterus` and `Placenta` if you like).
6. If the fetus is joined to the cord or placenta by shared vertices, select the fetus part instead and use **P > By Loose Parts**, or **Y** (split).
7. File > Export > glTF 2.0 (.glb) and tick Include > Visible Objects. Then run the compress command.
8. Put `"Fetus"` in `hideMeshes` for the womb, so only the separate fetus model grows with the week slider.

## How the week slider scales
- Each model is centred and resized so its longest side equals its real size at `baseWeek`: CRL for the fetus, uterus size for the womb, in centimetres.
- Moving the slider scales each model by (this week ÷ base week) from its own column. At 16 weeks the fetus is about 12 cm inside a 16 cm uterus; at 8 weeks it is a speck inside an 11 cm uterus.
- `fetalGrowth.json` uses approximate teaching values. CRL for weeks 21–40 is estimated from crown–heel length (marked "est." on screen).


---

## 3D anatomy library (added 6 Dec 2026)

Pages (open to everyone, no sign-in needed; not yet indexed by Google):

- `/anatomy`: the library. Body regions, a "by system" view and a search box. Code: `src/anatomy/AnatomyLibraryPage.jsx`.
- `/anatomy/upper-limb`: the region viewer. Code: `src/anatomy/RegionViewer.jsx`, state in `regionStore.js`, styles in `region.css`.
- `/anatomy/fetal-development`: the fetal viewer above (moved from `/anatomy`; still signed-in only and still waiting for its models).

Links you can use anywhere in the app:

- `/anatomy/upper-limb?show=biceps-brachii` opens the viewer with that structure selected.
- `/anatomy/upper-limb?layers=bones,nerves` opens it with only those layers on.

Files for one region live in `public/models/anatomy/<region>/`:

| File | What it is |
|---|---|
| `bones.glb`, `muscles.glb` | Loaded straight away |
| `attachments.glb`, `nerves.glb`, `vessels.glb` | Loaded the first time they are needed |
| `structures.json` | Names, groups, which model part belongs to which structure, origin/insertion areas, credits |

To add a region: put its files in a new folder and set `ready: true` for it in `src/anatomy/regions.js`.

Study cards: a structure in `structures.json` can carry `"card": [["Origin", "..."], ["Insertion", "..."], ...]`. The viewer shows it when present.

Models come from Z-Anatomy (CC BY-SA 4.0), which is built on BodyParts3D (CC BY-SA 2.1 Japan). The credits button in the viewer shows this, and it must stay. The scripts that rebuild the models are in `anatomy-3d/upper-limb/scripts/`.
