// Short encouraging messages & event-driven study nudges from Dr. Bo.
// pose: "cheer" (arms up), "wave", "explain" (pointing), "think".
export const CHEERS = [
  { id: "a1", when: "any", pose: "cheer", text: "Small steps add up. One topic today is still progress." },
  { id: "a2", when: "any", pose: "explain", text: "Every question you miss now is one you won't miss in the exam." },
  { id: "a3", when: "any", pose: "cheer", text: "You're building a doctor's brain, one question at a time." },
  { id: "a4", when: "any", pose: "cheer", text: "Proud of you for showing up, {name}." },
  { id: "a5", when: "any", pose: "think", text: "Confused today, clear tomorrow. That's how learning works." },
  { id: "a6", when: "any", pose: "cheer", text: "Your future patients are lucky you're putting in the work." },
  { id: "a7", when: "any", pose: "wave", text: "Take a breath. You know more than you think." },
  { id: "a8", when: "any", pose: "explain", text: "Ten focused questions beat an hour of worrying." },
  { id: "a9", when: "any", pose: "explain", text: "Your mistakes are notes for next time. Your Review page has them waiting.", ctaLabel: "Open Review", to: "/mistakes" },
  { id: "a10", when: "any", pose: "cheer", text: "A little every day goes further than one big cram." },
  { id: "a11", when: "any", pose: "think", text: "Hard topic? Break it into small pieces. You've got this." },
  { id: "a12", when: "any", pose: "wave", text: "Studying is hard work. Drink some water and stretch a little." },
  { id: "a13", when: "any", pose: "cheer", text: "You don't have to be perfect, just a little better than yesterday." },
  { id: "a14", when: "any", pose: "think", text: "Every expert was once a beginner at this exact topic." },
  { id: "a15", when: "any", pose: "cheer", text: "Dr. {name} has a nice ring to it. Keep going." },
  { id: "a16", when: "any", pose: "wave", text: "One more test, or a well-earned break? Both are good choices." },
  { id: "a17", when: "any", pose: "cheer", text: "The effort you put in today is the confidence you'll have on exam day." },
  { id: "a18", when: "any", pose: "think", text: "If it feels hard, your brain is growing. Keep at it." },
  { id: "a19", when: "any", pose: "explain", text: "Need help finding something on Bambo? Tap me and ask.", chat: true },
  { id: "a20", when: "any", pose: "cheer", text: "Studying is more fun with friends. Send someone a challenge!" },
  { id: "a21", when: "any", pose: "cheer", text: "You're doing better than you think, {name}." },
  { id: "a22", when: "any", pose: "explain", text: "Explaining a topic out loud is one of the best ways to remember it." },
  { id: "a23", when: "any", pose: "wave", text: "Bad score? It's information, not a verdict. Review and go again." },
  { id: "a24", when: "any", pose: "cheer", text: "Showing up again and again is the real secret. You're doing it." },
  { id: "m1", when: "morning", pose: "wave", text: "Good morning, {name}! A fresh mind is perfect for a tough topic." },
  { id: "m2", when: "morning", pose: "cheer", text: "Morning study session? Your brain is ready for it." },
  { id: "m3", when: "morning", pose: "wave", text: "Rise and revise! Even 15 minutes counts." },
  { id: "n1", when: "afternoon", pose: "explain", text: "Afternoon slump? A quick 10-question test can wake you up.", ctaLabel: "Pick a topic", to: "/user" },
  { id: "n2", when: "afternoon", pose: "cheer", text: "Halfway through the day, and still learning. Nice work." },
  { id: "e1", when: "evening", pose: "wave", text: "Good evening, {name}. A short review before bed helps memory." },
  { id: "e2", when: "evening", pose: "think", text: "Wind down with a few questions, then rest well." },
  { id: "l1", when: "late", pose: "wave", text: "It's getting late. Sleep helps you remember what you studied today." },
  { id: "l2", when: "late", pose: "wave", text: "Night owl mode? Please rest soon. Tomorrow-you will thank you." },
  { id: "l3", when: "late", pose: "think", text: "Your brain sorts today's learning while you sleep. Time to rest, {name}." },
  { id: "d1", when: "monday", pose: "cheer", text: "New week, new wins. Let's go, {name}!" },
  { id: "d2", when: "friday", pose: "cheer", text: "Happy Friday! Finish the week strong." },
  { id: "d3", when: "weekend", pose: "wave", text: "A little weekend study keeps the momentum going. Enjoy your rest too." },
];

export function timeSlot(hour) {
  if (hour >= 22 || hour < 5) return "late";
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

export function pickCheer(now = new Date(), name = "", recent = [], random = Math.random) {
  const slot = timeSlot(now.getHours());
  const day = now.getDay();
  const days = [day === 1 && "monday", day === 5 && "friday", (day === 0 || day === 6) && "weekend"].filter(Boolean);
  const usable = (c) => (!c.text.includes("{name}") || name) && !recent.includes(c.id);
  let pool;
  if (slot === "late") pool = CHEERS.filter((c) => c.when === "late");
  else {
    const special = CHEERS.filter((c) => (c.when === slot || days.includes(c.when)) && usable(c));
    const general = CHEERS.filter((c) => c.when === "any" && usable(c));
    pool = special.length && random() < 0.5 ? special : general.length ? general : special;
  }
  const choices = pool.filter(usable);
  const list = choices.length ? choices : pool.filter((c) => !c.text.includes("{name}") || name);
  if (!list.length) return null;
  const c = list[Math.floor(random() * list.length)];
  return { ...c, text: c.text.replaceAll("{name}", name) };
}

// Smart event-driven nudge: prioritizes actionable study triggers (paused USMLE block,
// newly live requested topic, evening streak saver) before falling back to a general cheer.
export function pickSmartNudge({ ctx = null, now = new Date(), name = "", recent = [], studyOnly = false, pathname = "" } = {}) {
  const hour = now.getHours();
  const slot = timeSlot(hour);

  // 1. Paused USMLE block (when not already inside USMLE test runner)
  if (ctx?.pausedUsmle && !pathname.startsWith("/usmle/test/") && !recent.includes(`paused:${ctx.pausedUsmle.id}`)) {
    const left = Math.max(1, ctx.pausedUsmle.total - ctx.pausedUsmle.answered);
    return {
      id: `paused:${ctx.pausedUsmle.id}`,
      kind: "study",
      pose: "think",
      text: `You paused ${ctx.pausedUsmle.label} at Q${ctx.pausedUsmle.answered + 1}/${ctx.pausedUsmle.total} — finish the last ${left}?`,
      ctaLabel: `Resume Q${ctx.pausedUsmle.answered + 1}`,
      to: `/usmle/test/${ctx.pausedUsmle.id}`,
    };
  }

  // 2. Evening streak saver if they haven't practised yet today (18:00 - 21:59)
  if (hour >= 18 && hour < 22 && ctx && ctx.testsToday === 0 && !recent.includes("study:streak-evening")) {
    return {
      id: "study:streak-evening",
      kind: "study",
      pose: "explain",
      text: `${name ? `${name}, a` : "A"} quick 5-minute drill tonight keeps your study momentum alive.`,
      ctaLabel: "Start quick review",
      to: "/mistakes",
    };
  }

  // 3. Recently reviewed (live) requested subject
  const liveReq = Array.isArray(ctx?.requests) ? ctx.requests.find((r) => r.status === "reviewed") : null;
  if (liveReq && !recent.includes(`req-live:${liveReq.topic}`)) {
    return {
      id: `req-live:${liveReq.topic}`,
      kind: "study",
      pose: "cheer",
      text: `Good news — your requested topic “${liveReq.topic}” is live on Bambo!`,
      ctaLabel: "Open Subjects",
      to: "/user",
    };
  }

  if (studyOnly && slot !== "late") return null;
  const c = pickCheer(now, name, recent);
  return c ? { ...c, kind: "cheer" } : null;
}
