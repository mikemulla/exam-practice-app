// Long parts of a detailed answer fold into their main points, using the **bold** headings that are
// already in the answers. Nothing is dropped: every block ends up in the intro, a point or a note.
const words = (v) => (Array.isArray(v) ? v.reduce((n, x) => n + words(x), 0) : String(v || "").split(/\s+/).filter(Boolean).length);
const blockWords = (b) => words(b.text) + words(b.items) + words(b.columns) + words(b.rows);

const MIN_WORDS = 110; // shorter parts stay open
const MIN_POINTS = 3;
const MAX_TITLE = 80;

// "**Heading:** the rest" → { title, rest }. "**Stroke** presents with…" keeps its whole sentence as
// the text, so it still reads properly. Only a heading → rest is "". null when it doesn't start with a short bold heading.
export function splitLead(text) {
  const m = /^\*\*([^*]+)\*\*\s*([:.]?)\s*([\s\S]*)$/.exec(String(text || "").trim());
  if (!m) return null;
  const raw = m[1].trim();
  const title = raw.replace(/[\s:.,;]+$/, "");
  if (!title || title.length > MAX_TITLE) return null;
  const heading = /[:.]$/.test(raw) || Boolean(m[2]);
  const rest = m[3].trim();
  if (!/[a-z0-9]/i.test(rest)) return { title, rest: "" };
  return { title, rest: heading ? rest && rest[0].toUpperCase() + rest.slice(1) : String(text).trim() };
}

const isNote = (b) => b.type === "note";
const leads = (list) => list.filter((t) => splitLead(t)).length;

// → { before: [blocks], points, notes: [blocks], label }, or null when it shouldn't fold.
// A point is { title, blocks } to tap, { title, blocks: [] } when there is nothing more to show, or
// { group: "1. Pathogenesis" }: a section title that the points after it belong to.
export function foldSection(section) {
  const body = section?.body || [];
  const notes = body.filter(isNote);
  const main = body.filter((b) => !isNote(b));
  if (main.reduce((n, b) => n + blockWords(b), 0) < MIN_WORDS) return null;

  const before = [];
  const points = [];
  let label = ""; // the column headings of a table that became points
  const attach = (b) => (points.length ? points.at(-1).blocks : before).push(b);
  const paragraphs = main.filter((b) => b.type === "p").map((b) => b.text);

  if (leads(paragraphs) >= MIN_POINTS) {
    // Headed paragraphs: lists and tables belong to the heading above them.
    main.forEach((b, i) => {
      const lead = b.type === "p" ? splitLead(b.text) : null;
      const next = main[i + 1];
      const headsNext = lead && !lead.rest && next?.type === "p" && splitLead(next.text);
      if (headsNext) points.push({ group: lead.title, blocks: [] });
      else if (lead) points.push({ title: lead.title, blocks: lead.rest ? [{ type: "p", text: lead.rest }] : [] });
      else attach(b);
    });
  } else {
    for (const b of main) {
      const items = b.type === "list" ? b.items || [] : [];
      if (items.length >= MIN_POINTS && leads(items) === items.length) {
        for (const item of items) { const lead = splitLead(item); points.push({ title: lead.title, blocks: lead.rest ? [{ type: "p", text: lead.rest }] : [] }); }
      } else if (b.type === "table" && b.columns?.length === 2 && (b.rows || []).length >= MIN_POINTS && b.rows.every((r) => splitLead(r[0]) || words(r[0]) <= 8)) {
        // A two-column table reads better on a phone as one point per row.
        label = b.columns.join(" → ");
        for (const [left, right] of b.rows) {
          const lead = splitLead(left);
          const extra = lead && lead.rest && lead.rest !== left.trim() ? lead.rest : "";
          const detail = lead && lead.rest === left.trim() && lead.title.length < left.replace(/\*\*/g, "").trim().length ? left : extra;
          points.push({ title: lead ? lead.title : left.replace(/\*\*/g, ""), blocks: [...(detail ? [{ type: "p", text: detail }] : []), { type: "p", text: String(right) }] });
        }
      } else attach(b);
    }
  }
  if (points.filter((p) => p.blocks.length).length < MIN_POINTS) return null;
  return { before, points, notes, label };
}
