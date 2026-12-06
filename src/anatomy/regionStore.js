// Shared state for the region viewer (Zustand): the 3D scene and the panels both read it.
import { create } from "zustand";

export const useRegionStore = create((set) => ({
  layersOn: {}, // { bones: true, muscles: true, ... }
  selectedId: null, // id of the selected structure
  isolate: false, // "Show alone": hide everything except the selection and the bones
  hidden: {}, // structures the student has hidden one by one: { id: true }
  focusTick: 0, // bumps when the camera should move to the selection
  everOn: {}, // layers whose model file has been needed at least once (they stay loaded)

  // startHidden: structures that cover everything else (for example platysma) begin hidden.
  init: (layersOn, startHidden = []) =>
    set({
      layersOn,
      everOn: { ...layersOn },
      selectedId: null,
      isolate: false,
      hidden: Object.fromEntries(startHidden.map((id) => [id, true])),
    }),
  toggleLayer: (id) =>
    set((s) => ({ layersOn: { ...s.layersOn, [id]: !s.layersOn[id] }, everOn: { ...s.everOn, [id]: true } })),
  // Select a structure. With focus, also switch its layer on, unhide it and move the camera to it.
  select: (structure, focus = false) =>
    set((s) => {
      if (!structure) return { selectedId: null, isolate: false };
      const next = { selectedId: structure.id };
      // A muscle's attachment areas are drawn as soon as it is selected.
      next.everOn = { ...s.everOn, [structure.layer]: true, ...(structure.kind === "muscle" ? { attachments: true } : {}) };
      if (focus) {
        next.layersOn = { ...s.layersOn, [structure.layer]: true };
        next.focusTick = s.focusTick + 1;
        if (s.hidden[structure.id]) {
          next.hidden = { ...s.hidden };
          delete next.hidden[structure.id];
        }
      }
      return next;
    }),
  setIsolate: (isolate) => set({ isolate }),
  hide: (id) => set((s) => ({ hidden: { ...s.hidden, [id]: true }, selectedId: null, isolate: false })),
  unhideAll: () => set({ hidden: {} }),
  resetView: () => set((s) => ({ selectedId: null, isolate: false, focusTick: s.focusTick + 1 })),
}));
