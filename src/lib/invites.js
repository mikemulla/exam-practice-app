// Invite and challenge links. The codes are remembered on the phone through sign-up,
// so a student who opens a link, then creates an account, still gets the reward.
export const SITE_LINK = "https://bamboapp.me";
const INVITE_KEY = "bamboInvite";
const NEXT_KEY = "bamboAfterLogin";
const DAY = 24 * 60 * 60 * 1000;
const NEXT_PATH = /^\/(c|test\/challenge|usmle\/co)\/[A-Za-z0-9]{4,8}$/;

export const inviteLink = (code) => `${SITE_LINK}/join/${code}`;
export const challengeLink = (code) => `${SITE_LINK}/c/${code}`;
export const shortLink = (url) => String(url || "").replace(/^https?:\/\//, "");
export const whatsappHref = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function saveInvite(code, { keepExisting = false } = {}) {
  if (!code || (keepExisting && readInvite())) return;
  try {
    localStorage.setItem(INVITE_KEY, JSON.stringify({ code: String(code).toUpperCase(), at: Date.now() }));
  } catch { /* private mode: the link still works, the reward just isn't remembered */ }
}

export function readInvite() {
  try {
    const saved = JSON.parse(localStorage.getItem(INVITE_KEY) || "null");
    if (saved?.code && Date.now() - saved.at < 30 * DAY) return saved.code;
  } catch { /* ignore */ }
  return null;
}

export function clearInvite() {
  try { localStorage.removeItem(INVITE_KEY); } catch { /* ignore */ }
}

// After logging in or signing up, go back to the challenge instead of the dashboard.
export function setAfterLogin(path) {
  if (!NEXT_PATH.test(path)) return;
  try { localStorage.setItem(NEXT_KEY, JSON.stringify({ path, at: Date.now() })); } catch { /* ignore */ }
}

export function takeAfterLogin() {
  try {
    const saved = JSON.parse(localStorage.getItem(NEXT_KEY) || "null");
    localStorage.removeItem(NEXT_KEY);
    if (saved?.path && Date.now() - saved.at < DAY && NEXT_PATH.test(saved.path)) return saved.path;
  } catch { /* ignore */ }
  return null;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
