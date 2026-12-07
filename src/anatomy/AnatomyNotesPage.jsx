// Public, indexable anatomy study notes built from the 3D viewer's study cards.
// No three.js here: these pages are prerendered for search engines and AdSense.
// During prerendering the region data is passed in (ssrData); in the browser it is fetched.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { REGIONS, KIND_LABEL, loadRegion } from "./regions.js";
import NotFoundPage from "../pages/NotFoundPage";

const NOTES_UPDATED = { iso: "2026-12-07", label: "7 December 2026" };

const LAYER_TITLE = {
  muscles: "Muscles, tendons and fascia",
  organs: "Organs",
  ligaments: "Ligaments and peritoneum",
  bones: "Bones",
  nerves: "Nerves",
  vessels: "Arteries and veins",
};
const LAYER_ORDER = ["organs", "muscles", "ligaments", "bones", "nerves", "vessels"];
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Layers in reading order, each with its groups and the structures that have a card.
function notesOutline(data) {
  const layers = [];
  for (const id of LAYER_ORDER) {
    const items = data.structures.filter((s) => s.layer === id && Array.isArray(s.card) && s.card.length);
    if (!items.length) continue;
    const groups = [];
    for (const s of items) {
      let g = groups.find((x) => x.name === s.group);
      if (!g) groups.push((g = { name: s.group, id: `${id}-${slugify(s.group)}`, items: [] }));
      g.items.push(s);
    }
    layers.push({ id, title: LAYER_TITLE[id] || id, count: items.length, groups });
  }
  return layers;
}

function Entry({ s, region }) {
  return (
    <section id={s.id} className="anat-note">
      <h4>{s.name}</h4>
      <p className="study-meta">
        {KIND_LABEL[s.kind] || s.kind} · <Link to={`/anatomy/${region}?show=${s.id}`}>See it in 3D</Link>
      </p>
      <dl>
        {s.card.map(([label, text]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function RegionNotes({ region, data }) {
  const info = REGIONS.find((r) => r.slug === region);
  const layers = notesOutline(data);
  const total = layers.reduce((n, l) => n + l.count, 0);
  const others = REGIONS.filter((r) => r.ready && r.slug !== region);
  return (
    <main className="study-page">
      <article className="study-article anat-notes">
        <nav aria-label="Breadcrumb" className="study-breadcrumb">
          <Link to="/">Home</Link><span aria-hidden="true"> / </span>
          <Link to="/anatomy-notes">Anatomy notes</Link><span aria-hidden="true"> / </span>
          <span>{info.title}</span>
        </nav>
        <header>
          <p className="study-eyebrow">Anatomy study notes</p>
          <h1>{info.title} anatomy: study notes</h1>
          <p className="study-meta">
            By <Link to="/about#editorial">Bambo</Link> · Content updated{" "}
            <time dateTime={NOTES_UPDATED.iso}>{NOTES_UPDATED.label}</time> · {total} entries
          </p>
          <p className="study-lead">
            {info.blurb}. Each entry gives the facts examiners ask about, such as attachments, nerve supply,
            blood supply, relations and the clinical point, and links to the same structure in the 3D model.
          </p>
          <p className="study-note">
            AI-assisted study notes written from standard anatomy texts. Not yet reviewed by a doctor.
            Spotted a mistake? <Link to="/contact">Tell us</Link> and it will be corrected.
          </p>
        </header>

        <section className="study-panel">
          <h2>How to use these notes</h2>
          <ul>
            <li>Read one group at a time, then cover the facts and say each one aloud before you check it.</li>
            <li>Open an entry in 3D and turn the model: find what lies in front of it, behind it and on each side.</li>
            <li>For muscles, trace the line from origin to insertion and predict the action before you read it.</li>
          </ul>
          <p>
            <Link to={`/anatomy/${region}`}>Open the {info.title.toLowerCase()} in 3D</Link>
          </p>
        </section>

        <nav className="study-contents" aria-label="Contents">
          <strong>In these notes</strong>
          <ul>
            {layers.map((l) => (
              <li key={l.id}>
                <a href={`#${l.id}`}>{l.title}</a> ({l.count})
              </li>
            ))}
          </ul>
        </nav>

        {layers.map((l) => (
          <section id={l.id} key={l.id}>
            <h2>{l.title}</h2>
            {l.groups.map((g) => (
              <section id={g.id} key={g.id} className="anat-group">
                <h3>{g.name}</h3>
                {g.items.map((s) => (
                  <Entry key={s.id} s={s} region={region} />
                ))}
              </section>
            ))}
          </section>
        ))}

        <section className="study-panel">
          <h2>Test yourself</h2>
          <p>
            Turn the facts into answers under exam conditions with Bambo&apos;s{" "}
            <Link to="/sample-questions">worked sample questions</Link>, or read a{" "}
            <Link to="/quick-reviews">Quick Review</Link> on a related topic.
          </p>
        </section>

        <aside>
          <h2>Other regions</h2>
          <ul>
            {others.map((r) => (
              <li key={r.slug}>
                <Link to={`/anatomy-notes/${r.slug}`}>{r.title}</Link>: {r.blurb.toLowerCase()}
              </li>
            ))}
          </ul>
        </aside>

        <section>
          <h2>About the 3D models</h2>
          {data.credits.map((c) => (
            <p key={c.title} className="study-note">
              {c.title} by {c.author},{" "}
              <a href={c.licenseLink} target="_blank" rel="noreferrer">{c.license}</a>. {c.changes}
            </p>
          ))}
          <p className="study-note">The written notes on this page are Bambo&apos;s own.</p>
        </section>
      </article>
    </main>
  );
}

export function AnatomyNotesRegion({ ssrData }) {
  const { region } = useParams();
  const known = REGIONS.some((r) => r.slug === region && r.ready);
  const [loaded, setLoaded] = useState({});
  const data = ssrData?.[region] || loaded[region] || null;
  const failed = loaded[region] === false;
  useEffect(() => {
    if (!known || data || failed) return;
    loadRegion(region)
      .then((d) => setLoaded((m) => ({ ...m, [region]: d })))
      .catch(() => setLoaded((m) => ({ ...m, [region]: false })));
  }, [region, known, data, failed]);
  // Scroll to an entry linked from the 3D viewer once the notes have loaded.
  useEffect(() => {
    if (!data || typeof window === "undefined" || !window.location.hash) return;
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView();
  }, [data]);
  if (!known) return <NotFoundPage />;
  if (failed) {
    return (
      <main className="study-page"><article className="study-article">
        <h1>These notes could not be loaded</h1>
        <p>Check your connection and refresh the page.</p>
      </article></main>
    );
  }
  if (!data) {
    return <main className="study-page"><article className="study-article"><h1>Loading the notes…</h1></article></main>;
  }
  return <RegionNotes region={region} data={data} />;
}

export function AnatomyNotesIndex() {
  const ready = REGIONS.filter((r) => r.ready);
  return (
    <main className="study-page">
      <article className="study-article anat-notes">
        <nav aria-label="Breadcrumb" className="study-breadcrumb">
          <Link to="/">Home</Link><span aria-hidden="true"> / </span><span>Anatomy notes</span>
        </nav>
        <header>
          <p className="study-eyebrow">Anatomy</p>
          <h1>Anatomy study notes by region</h1>
          <p className="study-meta">
            By <Link to="/about#editorial">Bambo</Link> · Content updated{" "}
            <time dateTime={NOTES_UPDATED.iso}>{NOTES_UPDATED.label}</time>
          </p>
          <p className="study-lead">
            Revision notes for gross anatomy, one page per body region. Every muscle, organ, bone, nerve and vessel
            entry is short enough to recall in one go and links to the same structure in a 3D model you can turn
            round on your phone.
          </p>
          <p className="study-note">
            AI-assisted study notes written from standard anatomy texts. Not yet reviewed by a doctor.
            Spotted a mistake? <Link to="/contact">Tell us</Link>.
          </p>
        </header>
        <section>
          <h2>Regions</h2>
          {ready.map((r) => (
            <section key={r.slug} className="study-panel">
              <h3><Link to={`/anatomy-notes/${r.slug}`}>{r.title}</Link></h3>
              <p>{r.blurb}.</p>
              <p>
                <Link to={`/anatomy-notes/${r.slug}`}>Read the notes</Link>
                {" · "}
                <Link to={`/anatomy/${r.slug}`}>Open in 3D</Link>
              </p>
            </section>
          ))}
        </section>
        <section>
          <h2>What each entry covers</h2>
          <ul>
            <li><strong>Muscles:</strong> origin, insertion, nerve, blood supply, action and a clinical point.</li>
            <li><strong>Organs:</strong> position, function, relations, blood and nerve supply, lymph drainage and a clinical point.</li>
            <li><strong>Bones:</strong> type, landmarks, joints and a clinical point.</li>
            <li><strong>Nerves:</strong> roots, course, motor and sensory supply, and the effect of injury.</li>
            <li><strong>Arteries and veins:</strong> origin, course, branches or tributaries, and what they supply or drain.</li>
          </ul>
          <p>
            Want to see the structures first? The <Link to="/anatomy">3D anatomy library</Link> opens every region
            in your browser, with no app to install.
          </p>
        </section>
      </article>
    </main>
  );
}
