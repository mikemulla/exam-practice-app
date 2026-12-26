// Anatomy library: pick a body region (or a system) to open in the 3D viewer.
// Open to everyone, signed in or not. No three.js here, so the page stays light.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AnatomyTopBar from "./AnatomyTopBar";
import { KIND_LABEL, REGIONS, SYSTEMS, loadRegion } from "./regions";
import "./anatomy.css";
import "./region.css";
import "./anatomyGuesser.css";

// The joint pages are still prototypes (ligaments not checked). Set to true to show the "By joint" tab.
const JOINTS_READY = false;

const count = (data, layer, kinds) =>
  data.structures.filter((s) => s.layer === layer && (!kinds || kinds.includes(s.kind))).length;
// "49 muscles · 32 bones · 53 nerves", leaving out whatever the region does not have.
const summary = (data) =>
  [
    [count(data, "muscles", ["muscle"]), "muscles"],
    [count(data, "organs"), "organs"],
    [count(data, "bones", ["bone"]), "bones"],
    [count(data, "nerves"), "nerves"],
    [count(data, "ligaments"), "ligaments"],
  ]
    .filter(([n]) => n > 0)
    .slice(0, 3)
    .map(([n, word]) => `${n} ${word}`)
    .join(" · ");

export default function AnatomyLibraryPage() {
  const [view, setView] = useState("region");
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState({}); // { slug: structures file }

  // Fetch the (small) structure lists of the ready regions, for the counts and the search box.
  useEffect(() => {
    let live = true;
    for (const r of REGIONS.filter((x) => x.ready)) {
      loadRegion(r.slug)
        .then((data) => live && setLoaded((l) => ({ ...l, [r.slug]: data })))
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, []);

  const q = query.trim().toLowerCase();
  const hits = useMemo(() => {
    if (q.length < 2) return [];
    const out = [];
    for (const [slug, data] of Object.entries(loaded)) {
      for (const s of data.structures) {
        if (s.kind !== "context" && s.name.toLowerCase().includes(q)) out.push({ slug, region: data.title, s });
      }
    }
    return out.slice(0, 30);
  }, [q, loaded]);

  const ready = REGIONS.filter((r) => r.ready);

  return (
    <div className="rg-library">
      <AnatomyTopBar />
      <main className="rg-library-main">
        <h1>Anatomy in 3D</h1>
        <p className="anat-muted">
          Turn the body round, switch layers on and off, and tap any bone, muscle, nerve or vessel to see what it is.
          Prefer reading? <Link to="/anatomy-notes">Open the study notes for every region</Link>.
        </p>

        <Link to="/anatomy/guesser" className="ag-entry-card">
          <div>
            <strong>3D Anatomy Guesser</strong>
            <span>Spot the highlighted bone, muscle, nerve or vessel and beat your streak.</span>
          </div>
          <span className="ag-entry-cta">Play now →</span>
        </Link>

        <input
          type="search"
          className="rg-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Biceps, median nerve, scaphoid"
          aria-label="Search all structures"
        />

        {q.length >= 2 ? (
          <ul className="rg-hits">
            {hits.length === 0 && <li className="anat-muted">Nothing matches “{query}” yet.</li>}
            {hits.map(({ slug, region, s }) => (
              <li key={`${slug}:${s.id}`}>
                <Link to={`/anatomy/${slug}?show=${s.id}`}>
                  <strong>{s.name}</strong>
                  <span className="anat-muted anat-small">{KIND_LABEL[s.kind]} · {region} · {s.group}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <div className="rg-seg" role="group" aria-label="Browse by">
              <button type="button" className={view === "region" ? "on" : ""} aria-pressed={view === "region"} onClick={() => setView("region")}>By region</button>
              <button type="button" className={view === "system" ? "on" : ""} aria-pressed={view === "system"} onClick={() => setView("system")}>By system</button>
              {JOINTS_READY && (
                <button type="button" className={view === "joint" ? "on" : ""} aria-pressed={view === "joint"} onClick={() => setView("joint")}>By joint</button>
              )}
            </div>

            {view === "joint" && (
              <div className="rg-grid">
                <Link to="/anatomy/knee" className="rg-tile ready">
                  <strong>Knee joint</strong>
                  <span className="anat-muted anat-small">ACL, PCL, MCL, LCL, menisci, flexion hinge &amp; fusion pins</span>
                  <span className="rg-count">Schematic prototype</span>
                </Link>
                <Link to="/anatomy/elbow" className="rg-tile ready">
                  <strong>Elbow joint</strong>
                  <span className="anat-muted anat-small">CRITOE ossification pins, UCL, RCL &amp; annular ligament</span>
                  <span className="rg-count">Schematic prototype</span>
                </Link>
                <Link to="/anatomy/ankle" className="rg-tile ready">
                  <strong>Ankle joint</strong>
                  <span className="anat-muted anat-small">ATFL, CFL, deltoid, syndesmosis &amp; malleolar fusion</span>
                  <span className="rg-count">Schematic prototype</span>
                </Link>
                <Link to="/anatomy/shoulder" className="rg-tile ready">
                  <strong>Shoulder joint</strong>
                  <span className="anat-muted anat-small">Coracoclavicular, coracoacromial, GH &amp; clavicle fusion</span>
                  <span className="rg-count">Schematic prototype</span>
                </Link>
                <Link to="/anatomy/hip" className="rg-tile ready">
                  <strong>Hip joint</strong>
                  <span className="anat-muted anat-small">Iliofemoral (Y), pubofemoral, ischiofemoral &amp; Risser sign</span>
                  <span className="rg-count">Schematic prototype</span>
                </Link>
                <Link to="/anatomy/wrist" className="rg-tile ready">
                  <strong>Wrist joint</strong>
                  <span className="anat-muted anat-small">Radiocarpal ligaments &amp; carpal bone-age pins</span>
                  <span className="rg-count">Schematic prototype</span>
                </Link>
              </div>
            )}

            {view === "region" && (
              <div className="rg-grid">
                {REGIONS.map((r) => {
                  const data = loaded[r.slug];
                  const body = (
                    <>
                      <strong>{r.title}</strong>
                      <span className="anat-muted anat-small">{r.blurb}</span>
                      <span className="rg-count">
                        {!r.ready
                          ? "Coming soon"
                          : data
                            ? summary(data)
                            : "Open"}
                      </span>
                    </>
                  );
                  return r.ready ? (
                    <Link key={r.slug} to={`/anatomy/${r.slug}`} className="rg-tile ready">{body}</Link>
                  ) : (
                    <div key={r.slug} className="rg-tile" aria-disabled="true">{body}</div>
                  );
                })}
              </div>
            )}

            {view === "system" && (
              <div className="rg-grid">
                {SYSTEMS.map((sys) => (
                  <div key={sys.id} className="rg-tile ready rg-system">
                    <strong>{sys.title}</strong>
                    <span className="anat-muted anat-small">{sys.blurb}</span>
                    <span className="rg-system-links">
                      {ready
                        .filter((r) => !loaded[r.slug] || loaded[r.slug].layers.some((l) => l.id === sys.layers[sys.layers.length - 1]))
                        .map((r) => (
                        <Link key={r.slug} to={`/anatomy/${r.slug}?layers=${sys.layers.join(",")}`}>{r.title}</Link>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
