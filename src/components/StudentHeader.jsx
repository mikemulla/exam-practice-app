import { useEffect, useState } from "react";
import api from "../lib/api";
import { canPromptInstall, isIos, isStandalone, onInstallChange, promptInstall } from "../lib/install";
import { refreshStudentLogin } from "../lib/session";
import { useNavigate } from "react-router-dom";
import { useDarkMode } from "../context/DarkModeContext";
import { readUserInfo } from "../lib/userInfo";
import Festive from "./Festive";
import { festiveOff, festiveSeason, setFestiveOff } from "../lib/festive";
import "../styles/dashboard.css";

const Icon = ({ d }) => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
);
const MOON = <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />;
const SUN = (
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </>
);

// Home, then two short menus, so the header fits on one row on every phone.
const GROUPS = [
  {
    key: "study",
    label: "Study",
    items: [
      ["subjects", "Subjects", "/user", "Topic tests and quick reviews"],
      ["mistakes", "Review", "/mistakes", "Questions due for spaced review"],
      ["cards", "My cards", "/mistakes?view=cards", "Flashcards from explanations you saved"],
      ["planner", "Study planner", "/study-plan", "A plan for each day until your exam"],
      ["essays", "Essay past questions", "/essays", "Past exam essays with detailed answers"],
      ["insights", "PQ insights", "/pq-insights", "What your school has tested, by topic"],
      ["results", "Results", "/user-dashboard?tab=history", "Every test you've taken"],
      ["leaderboard", "Leaderboard", "/user-dashboard?tab=leaderboard", "How you rank this month"],
    ],
  },
  {
    key: "clinical",
    label: "Clinical",
    items: [
      ["clerking", "Clerk a patient", "/clerking", "AI patient, then present to the consultant"],
      ["anatomy", "3D anatomy", "/anatomy", "Tap any bone, muscle, nerve or vessel"],
      ["usmle", "USMLE preparation", "/usmle", "Step 1 question bank, flashcards and self-assessment"],
    ],
  },
];
const ICON_PATHS = {
  subjects: <path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM8 7h6M8 11h8" />,
  mistakes: <path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" />,
  cards: <><rect x="3" y="8" width="14" height="12" rx="2" /><path d="M7 8V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2" /></>,
  planner: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18M8 15l2 2 4-4" /></>,
  essays: <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5" />,
  results: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  insights: <path d="M3 3v18h18M8 17v-5M13 17V8M18 17v-3" />,
  leaderboard: <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 6h3a3 3 0 0 1-3 4M7 6H4a3 3 0 0 0 3 4" />,
  clerking: <path d="M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 10 0v-2M20 12a2 2 0 1 0 0-.01" />,
  anatomy: <path d="M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10" />,
  usmle: <path d="M9 3h6M10 3v6L4 19a1 1 0 0 0 .9 1.5h14.2A1 1 0 0 0 20 19l-6-10V3M7.5 14h9" />,
};

export default function StudentHeader({ active }) {
  const navigate = useNavigate();
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const [season] = useState(() => festiveSeason());
  const [plain, setPlain] = useState(festiveOff); // holiday look turned off on this device
  const [menuOpen, setMenuOpen] = useState(false);
  const [drop, setDrop] = useState(null); // which nav menu is open: { key, left }
  const [userInfo] = useState(readUserInfo);
  const [weekly, setWeekly] = useState(null); // null = not loaded yet
  const [installable, setInstallable] = useState(canPromptInstall);
  const [iosHelp, setIosHelp] = useState(false);

  useEffect(() => onInstallChange(() => setInstallable(canPromptInstall())), []);
  useEffect(() => {
    refreshStudentLogin();
  }, []);
  useEffect(() => {
    if (!menuOpen || weekly !== null) return;
    api
      .get("/api/digest/prefs", { _tokenType: "user" })
      .then((res) => setWeekly(Boolean(res.data?.weeklyDigest)))
      .catch(() => {});
  }, [menuOpen, weekly]);

  const toggleWeekly = async () => {
    const next = !weekly;
    setWeekly(next);
    try {
      await api.put("/api/digest/prefs", { weeklyDigest: next }, { _tokenType: "user" });
    } catch {
      setWeekly(!next);
    }
  };
  const showInstall = !isStandalone() && (installable || isIos());

  const initials =
    (userInfo.fullName || "S")
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "S";
  const classLabel = [userInfo.course?.name, userInfo.level ? `${userInfo.level} Level` : null]
    .filter(Boolean)
    .join(" · ");

  const go = (path) => {
    setMenuOpen(false);
    setDrop(null);
    navigate(path);
  };
  const openDrop = (key, el) => {
    if (drop?.key === key) return setDrop(null);
    setMenuOpen(false);
    setDrop({ key, left: el.offsetLeft });
  };
  useEffect(() => {
    if (!drop) return undefined;
    const close = (e) => { if (e.key === "Escape") setDrop(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [drop]);
  const openGroup = GROUPS.find((g) => g.key === drop?.key);

  const logout = () => {
    localStorage.removeItem("userToken");
    localStorage.removeItem("userInfo");
    navigate("/user-login");
  };

  return (
    <>
    <header className="db-header">
      <div className="db-header-inner">
        <a
          className="db-brand"
          href="/user-dashboard"
          aria-label="Bambo home"
          onClick={(e) => {
            e.preventDefault();
            go("/user-dashboard");
          }}
        >
          B
        </a>
        <nav className="db-nav" aria-label="Main">
          <button type="button" aria-current={active === "home" ? "page" : undefined} onClick={() => go("/user-dashboard")}>
            Home
          </button>
          {GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              className={`db-nav-drop${drop?.key === g.key ? " open" : ""}`}
              aria-haspopup="menu"
              aria-expanded={drop?.key === g.key}
              aria-current={g.items.some(([key]) => key === active) ? "page" : undefined}
              onClick={(e) => openDrop(g.key, e.currentTarget)}
            >
              {g.label}
              <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          ))}
        </nav>
        {openGroup && (
          <>
            <div className="db-menu-backdrop" onClick={() => setDrop(null)} />
            <div className="db-drop" role="menu" aria-label={openGroup.label} style={{ "--drop-left": `${drop.left}px` }}>
              {openGroup.items.map(([key, label, path, note]) => (
                <button key={key} type="button" role="menuitem" aria-current={active === key ? "page" : undefined} onClick={() => go(path)}>
                  <span className={`db-drop-icon ${key}`}><Icon d={ICON_PATHS[key]} /></span>
                  <span><b>{label}{key === "usmle" && <em style={{ marginLeft: 6, padding: "1px 6px", borderRadius: 6, background: "#dcfce7", color: "#166534", fontSize: 11, fontStyle: "normal", fontWeight: 700 }}>New</em>}</b><small>{note}</small></span>
                </button>
              ))}
            </div>
          </>
        )}
        <div className="db-tools">
          <button
            type="button"
            className="db-icon-btn"
            onClick={toggleDarkMode}
            aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
          >
            <Icon d={isDarkMode ? SUN : MOON} />
          </button>
          <button
            type="button"
            className="db-avatar"
            aria-label="Account menu"
            aria-expanded={menuOpen}
            onClick={() => { setDrop(null); setMenuOpen((v) => !v); }}
          >
            {initials}
          </button>
          {menuOpen && (
            <>
              <div className="db-menu-backdrop" onClick={() => setMenuOpen(false)} />
              <div className="db-menu" role="menu">
                <div className="db-menu-who">
                  <strong>{userInfo.fullName || "Student"}</strong>
                  <span>{classLabel || "Your account"}</span>
                </div>
                <button type="button" role="menuitem" onClick={() => go("/user")}>Practise a subject</button>
                <button type="button" role="menuitem" onClick={() => go("/request-subject")}>Request a subject</button>
                {weekly !== null && (
                  <button type="button" role="menuitemcheckbox" aria-checked={weekly} className="db-menu-toggle" onClick={toggleWeekly}>
                    <span>Weekly progress email</span>
                    <span className={`db-switch${weekly ? " on" : ""}`} aria-hidden="true" />
                  </button>
                )}
                {season && (
                  <button type="button" role="menuitemcheckbox" aria-checked={!plain} className="db-menu-toggle" onClick={() => { setFestiveOff(!plain); setPlain(!plain); }}>
                    <span>Holiday theme</span>
                    <span className={`db-switch${plain ? "" : " on"}`} aria-hidden="true" />
                  </button>
                )}
                {showInstall && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      if (installable) {
                        setMenuOpen(false);
                        await promptInstall();
                      } else {
                        setIosHelp(true);
                      }
                    }}
                  >
                    📲 Install Bambo app
                  </button>
                )}
                {iosHelp && (
                  <p className="db-menu-help">On iPhone: tap the <b>Share</b> button in Safari, then <b>Add to Home Screen</b>.</p>
                )}
                <button type="button" role="menuitem" onClick={() => go("/settings")}>Settings &amp; class level</button>
                <button type="button" role="menuitem" onClick={() => go("/user-dashboard?tour=1")}>App tour</button>
                <button type="button" role="menuitem" onClick={() => go("/")}>Public homepage</button>
                <button type="button" role="menuitem" className="db-danger" onClick={logout}>Log out</button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
    {season && !plain && <Festive season={season} />}
    </>
  );
}
