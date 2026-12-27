import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { render } from "../dist-ssr/entry-server.js";
import { getPageMetadata, publicPaths, SITE_URL } from "../src/lib/pageMetadata.js";

import { REGIONS } from "../src/anatomy/regions.js";
const output = resolve("dist");
// The anatomy notes pages are built from each region's structures.json.
const anatomy = {};
for (const r of REGIONS.filter(r => r.ready)) anatomy[r.slug] = JSON.parse(await readFile(resolve("public/models/anatomy", r.slug, "structures.json"), "utf8"));
const template = await readFile(resolve(output, "index.html"), "utf8");
// AdSense loads only on public pages, never on the logged-in app shell or the 404 page.
const ADSENSE = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6433642377336613" crossorigin="anonymous"></script>';
const escape = value => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function htmlFor(path, body) {
  const page = getPageMetadata(path);
  return template
    .replace(/<title>.*?<\/title>/s, `<title>${escape(page.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/g, "")
    .replace(/<meta name="robots"[^>]*>/g, "")
    .replace(/<link rel="canonical"[^>]*>/g, "")
    .replace("</head>", `<meta name="description" content="${escape(page.description)}" />\n<meta name="robots" content="${page.indexable ? "index,follow" : "noindex,follow"}" />\n${page.canonical ? `<link rel="canonical" href="${escape(page.canonical)}" />` : ""}\n${page.indexable ? ADSENSE : ""}\n</head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}
// Valid account and test URLs use a neutral shell, never the homepage's metadata.
await writeFile(resolve(output, "app-shell.html"), htmlFor("/user-login", ""));
for (const path of publicPaths) {
  const file = resolve(output, path === "/" ? "index.html" : `${path.slice(1)}.html`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, htmlFor(path, render(path, { anatomy })));
}
await writeFile(resolve(output, "404.html"), htmlFor("/404", render("/404")));
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicPaths.map(path => `  <url><loc>${SITE_URL}${path}</loc></url>`).join("\n")}\n</urlset>\n`;
await writeFile(resolve(output, "sitemap.xml"), sitemap);
// The files to keep on a student's phone so Bambo opens without internet (src/lib/offline/shell.js).
const manifest = JSON.parse(await readFile(resolve(output, ".vite/manifest.json"), "utf8"));
function filesOf(key, seen = new Set(), files = new Set()) {
  const m = manifest[key];
  if (!m || seen.has(key)) return files;
  seen.add(key);
  files.add(`/${m.file}`);
  for (const f of m.css || []) files.add(`/${f}`);
  for (const k of m.imports || []) filesOf(k, seen, files);
  return files;
}
const core = filesOf("index.html");
const extra = new Set([...filesOf("src/pages/essays/EssayApp.jsx")].filter(f => !core.has(f)));
for (const m of Object.values(manifest)) if (/^src\/assets\/(bo|festive)\//.test(m.src || "")) extra.add(`/${m.file}`);
if (core.size < 2 || extra.size < 2) throw new Error("The list of offline files is empty: check the manifest.");
await writeFile(resolve(output, "offline-files.json"), JSON.stringify({ core: [...core], extra: [...extra] }));
console.log(`Prerendered ${publicPaths.length} public pages, a private shell and a 404 page.`);
