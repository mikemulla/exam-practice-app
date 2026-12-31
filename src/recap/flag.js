// Set when "Open my recap with Dr. Bo" in the New Year email needed a login first.
export const RECAP_FLAG = "bambo:recap";

export function cameForRecap() {
  try {
    return new URLSearchParams(window.location.search).has("recap") || sessionStorage.getItem(RECAP_FLAG) === "1";
  } catch { return false; }
}
