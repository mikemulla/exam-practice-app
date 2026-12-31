// "The Last Ward Round": the yearly recap as a seven-screen story. Design and flow by the Bambo prototype;
// it lives in a shadow root, so its styles and the site's never touch each other.
import css from "./story.css?raw";
import html from "./story.html?raw";
import wards from "./assets/wards.webp";
import quizArt from "./assets/quiz.webp";
import dm from "./assets/dm.woff2";
import news from "./assets/news.woff2";
import italic from "./assets/italic.woff2";
import pen from "./assets/pen.woff2";
import { makePass } from "./pass";

const FONTS = [["BamboDM", dm, { weight: "100 1000" }], ["BamboNews", news, { weight: "200 800" }], ["BamboNews", italic, { weight: "200 800", style: "italic" }], ["BamboPen", pen, { weight: "600" }]];
let assets;
function loadAssets() {
  assets ||= Promise.all([
    ...FONTS.map(async ([name, url, look]) => { const face = new FontFace(name, `url(${url})`, { display: "swap", ...look }); document.fonts.add(await face.load()); }),
    ...[wards, quizArt].map((src) => { const img = new Image(); img.src = src; return img.decode(); }),
  ]).catch((error) => { assets = null; throw error; });
  return assets;
}

// Phones without container units (iOS 15, Chrome 104 and older): work the sizes out once instead.
function forOldPhones(text) {
  if (window.CSS?.supports?.("width", "1cqw")) return text;
  const side = window.innerWidth > window.innerHeight && window.innerHeight <= 540;
  const w = side ? window.innerWidth : Math.min(window.innerWidth, 460);
  const h = side ? window.innerHeight : Math.min(Math.max(window.innerHeight, window.innerHeight < 620 ? 560 : 620), 960);
  const passHeight = side ? h - 80 : h - 250;
  return text
    .replace("height:min(100cqh,177.77cqw)", `height:${Math.min(passHeight, (w - 24) * 1.7777)}px`)
    .replace("height:min(calc(100cqh - 0px),177.77cqw)", `height:${passHeight}px`)
    .replace(/([\d.]+)cq([wh])/g, (_, n, axis) => `${((Number(n) * (axis === "w" ? w : h)) / 100).toFixed(1)}px`)
    .replace(/(height:[^;{}]*?)100svh/g, "$1100vh");
}

/** Draws the story into `host`. Returns a function that takes it away again. */
export async function openStory(host, student, { link, onClose }) {
  await loadAssets();
  const root = host.shadowRoot || host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = forOldPhones(css).replaceAll("url(wards.webp)", `url(${wards})`).replaceAll("url(quiz.webp)", `url(${quizArt})`);
  const shell = document.createElement("div");
  shell.className = "sh";
  shell.innerHTML = html; // our own fixed markup; everything about the student is added as text below
  root.replaceChildren(style, shell);

  const $ = (selector) => root.querySelector(selector);
  const all = (selector) => [...root.querySelectorAll(selector)];
  const { firstName, year, questions, tests, studyDays, average, period, mostPractised, bestTopic, rematch, titles } = student;
  const chapters = all("#app section");
  const labels = [`${year} RECAP`, "MEDICAL RECORDS", "THE ARCHIVE", "THE REMATCH", "THE REMATCH", `${year} RECAP`, "STUDY PASS"];
  const sheet = $("#sheet");
  const shareButton = $("#sharePass");
  const scores = $("#scores");
  const count = (n) => n.toLocaleString("en-GB");
  const call = (text) => (firstName ? `${firstName}, ${text}` : text[0].toUpperCase() + text.slice(1));
  const hasScores = average != null || Boolean(bestTopic);
  let index = 0, answer = null, nextTimer = null, alertTimer, currentFile = null, currentURL = null, revision = 0, gone = false;

  const element = (name, text = "", className = "") => {
    const el = document.createElement(name);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  const headline = (el, one, two) => el.replaceChildren(one, document.createElement("br"), element("em", two));
  const progress = labels.map(() => $("#progress").appendChild(document.createElement("i")));
  const notify = (text) => {
    clearTimeout(alertTimer);
    $("#notice").textContent = text;
    alertTimer = setTimeout(() => { $("#notice").textContent = ""; }, 3500);
  };

  function setup() {
    if (firstName.length > 9) chapters.forEach((s) => s.classList.add("long"));
    headline($(".intro h1"), call("one last"), "ward round?");
    $(".records h1").replaceChildren(element("strong", count(questions)), questions === 1 ? "question answered." : "questions answered.");
    $(".records .writing").textContent = questions >= 100 ? call("abeg. Help me carry these.") : call("every file counts.");
    $(".kicker").textContent = firstName ? `${firstName}’s ${year}` : `Your ${year}`;
    for (const where of [".records", ".reveal"]) {
      const numbers = [[count(tests), tests === 1 ? "test" : "tests"], [count(studyDays), studyDays === 1 ? "study day" : "study days"]];
      if (where === ".reveal") numbers.unshift([count(questions), questions === 1 ? "question" : "questions"]);
      $(`${where} .stats`).replaceChildren(...numbers.map(([n, description]) => {
        const span = element("span");
        span.append(element("b", n), description);
        return span;
      }));
    }
    if (!hasScores) $(".pass").classList.add("noscore");
    if (!rematch) {
      $(".records .primary").textContent = "Reveal my title";
      all(".challenge").forEach((b) => { b.hidden = true; });
      [2, 3, 4].forEach((i) => { progress[i].hidden = true; });
      return;
    }
    $(".archive .bottom p").replaceChildren(`You missed this one in ${rematch.month}.`, document.createElement("br"), "Want another shot?");
    $(".page .writing").textContent = firstName ? `One more go, ${firstName}?` : "One more go?";
    $(".page h1").textContent = rematch.question;
    $(".options").replaceChildren(...rematch.options.map((text, n) => {
      const button = element("button");
      button.append(element("span", String.fromCharCode(65 + n)), text);
      button.addEventListener("click", () => {
        if (nextTimer) return;
        answer = n;
        button.classList.add("chosen");
        nextTimer = setTimeout(() => show(4), 330);
      });
      return button;
    }));
    // A classmate only sees the question and its unmarked options.
    $("#challenge-text").value = `One last ward round with Dr. Bo?\n\n${rematch.question}\n\n${rematch.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join("\n")}\n\nSend me your pick! I'm revising on Bambo:\n${link}`;
  }
  const won = () => Boolean(rematch) && answer !== null && answer === rematch.correct;
  const title = () => (won() ? titles.correct : titles.other);

  function result() {
    const explain = $("#explain");
    if (won()) {
      headline($("#result-title"), "You got it,", firstName ? `${firstName}!` : "well done!");
      const comparison = element("div", "", "then");
      const old = element("b"), now = element("b");
      old.append(element("small", rematch.month), rematch.options[rematch.previous] || "Skipped");
      now.append(element("small", "Today ✓"), rematch.options[answer]);
      comparison.append(old, now);
      explain.replaceChildren(comparison, element("div", "That’s my student!", "writing"));
    } else {
      headline($("#result-title"), "Keep going,", firstName ? `${firstName}!` : "you’re close!");
      const note = element("div");
      note.id = "errorText";
      note.append(element("b", `Answer: ${rematch.options[rematch.correct]}`), rematch.explanation);
      explain.replaceChildren(note);
    }
  }
  function show(n) {
    clearTimeout(nextTimer);
    nextTimer = null;
    if (!rematch && n > 1 && n < 5) n = n > index ? 5 : 1;
    if (n === 3) answer = null;
    if (n === 4 && answer === null) n = index === 5 ? 3 : 5;
    if (n === 4) result();
    if (n === 5) {
      const bits = title().split(" ");
      const end = bits.pop();
      headline($("#badge"), bits.join(" "), end);
    }
    $("#notice").textContent = "";
    all(".options button").forEach((b) => b.classList.remove("chosen"));
    index = n;
    chapters.forEach((section, i) => { section.hidden = i !== index; });
    progress.forEach((bar, i) => { bar.className = i === index ? "current" : i < index ? "done" : ""; });
    $("#back").hidden = !n;
    $("#label").textContent = labels[n];
    if (n === 6) refresh();
    const heading = chapters[n].querySelector("h1");
    heading.tabIndex = -1;
    heading.style.outline = "none";
    heading.focus({ preventScroll: true });
    host.scrollTo?.(0, 0);
  }
  const disablePass = (disabled) => [shareButton, $("#enlarge"), ...all(".save")].forEach((b) => { b.disabled = disabled; });

  async function refresh() {
    const id = ++revision;
    const include = scores.checked;
    disablePass(true);
    $("#pass-img").style.visibility = "hidden";
    currentFile = null;
    try {
      const blob = await makePass({ firstName, year, period, questions, tests, studyDays, mostPractised, bestTopic, average, title: title(), scores: include });
      if (id !== revision || gone) return;
      const url = URL.createObjectURL(blob);
      const img = $("#pass-img");
      img.src = url;
      await img.decode();
      if (id !== revision || gone) { URL.revokeObjectURL(url); return; }
      if (currentURL) URL.revokeObjectURL(currentURL);
      currentURL = url;
      currentFile = new File([blob], `Bambo-Study-Pass-${year}.png`, { type: "image/png" });
      img.alt = `${firstName ? `${firstName}’s` : "Your"} ${year} Bambo Study Pass. ${title()}. ${count(questions)} questions, ${count(tests)} tests, ${count(studyDays)} study days.`;
      img.style.visibility = "visible";
      disablePass(false);
    } catch {
      if (id === revision && !gone) notify("We couldn’t make your pass. Check your internet, then try again.");
    }
  }
  function download() {
    if (!currentFile) return;
    const a = document.createElement("a");
    a.href = currentURL;
    a.download = currentFile.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (!sheet.open) notify("Saved. Not there? Tap the pass, then press and hold it.");
  }
  function dialog(mode) {
    const quiz = mode === "challenge";
    $("#sheet-title").textContent = quiz ? "Challenge a classmate" : "Your Study Pass";
    $("#hint").textContent = quiz ? "Copy this question into your class chat. Your answer stays private."
      : mode === "fallback" ? "Save the image, then pick it in WhatsApp or Instagram." : "Press and hold the image, or tap Save image.";
    $("#challenge-text").hidden = $("#copy").hidden = !quiz;
    $("#big-pass").hidden = $("#sheet .save").hidden = quiz;
    if (!quiz) $("#big-pass").src = currentURL;
    $("#copy").textContent = "Copy challenge";
    sheet.showModal();
  }
  async function share(payload, fallback) {
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(payload))) { await navigator.share(payload); return; }
    } catch (e) { if (e.name === "AbortError") return; }
    dialog(fallback);
  }
  $("#copy").addEventListener("click", async () => {
    const box = $("#challenge-text");
    try { await navigator.clipboard.writeText(box.value); $("#copy").textContent = "Copied"; }
    catch {
      box.focus();
      box.select();
      $("#copy").textContent = document.execCommand("copy") ? "Copied" : "Select and copy the text";
    }
  });
  all("[data-go]").forEach((b) => b.addEventListener("click", () => show(Number(b.dataset.go))));
  all(".challenge").forEach((b) => b.addEventListener("click", () => share({ text: $("#challenge-text").value }, "challenge")));
  all(".save").forEach((b) => b.addEventListener("click", download));
  $("#enlarge").onclick = () => dialog("image");
  $("#skip").onclick = () => { answer = null; show(5); };
  $("#restart").onclick = () => { answer = null; scores.checked = false; show(0); };
  $("#back").onclick = () => show(Math.max(0, index - 1));
  $("#close").onclick = onClose;
  scores.onchange = refresh;
  shareButton.onclick = () => {
    if (!currentFile) return;
    share({ files: [currentFile], text: `I answered ${count(questions)} ${questions === 1 ? "question" : "questions"} on Bambo in ${year}. What was your number?\n${link}` }, "fallback");
  };
  const keys = (e) => {
    if (sheet.open || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape") onClose();
    if (e.key === "ArrowLeft" && index > 0) show(index - 1);
    if (e.key === "ArrowRight" && index < 6 && index !== 3) chapters[index].querySelector("[data-go]")?.click();
  };
  document.addEventListener("keydown", keys);
  setup();
  show(0);

  return () => {
    gone = true;
    clearTimeout(nextTimer);
    clearTimeout(alertTimer);
    document.removeEventListener("keydown", keys);
    if (currentURL) URL.revokeObjectURL(currentURL);
    root.replaceChildren();
  };
}
