// Shared state for the anatomy viewer (Zustand).
// Kept tiny on purpose: the 3D scene and the control panel both read from here.
import { create } from "zustand";

export const useAnatomyStore = create((set) => ({
  // Which systems (models) are drawn.
  visibleSystems: { fetus: true, uterus: true },
  // Opacity per system, 0 to 1. The womb starts see-through so the fetus shows.
  opacity: { fetus: 1, uterus: 0.35 },
  // The tapped mesh: { id, name, system } or null.
  selected: null,
  // Gestational age in weeks (4 to 40).
  gestationalWeek: 40,

  toggleSystem: (system) =>
    set((s) => ({ visibleSystems: { ...s.visibleSystems, [system]: !s.visibleSystems[system] } })),
  setOpacity: (system, value) => set((s) => ({ opacity: { ...s.opacity, [system]: value } })),
  select: (selected) => set({ selected }),
  clearSelection: () => set({ selected: null }),
  setWeek: (gestationalWeek) => set({ gestationalWeek }),
}));
