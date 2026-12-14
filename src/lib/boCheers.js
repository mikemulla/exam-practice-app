// Short encouraging messages from Bo, shown now and then above the chat button.
// Edit freely: {name} becomes the student's first name (lines with {name} are skipped if it's unknown).
// pose: "cheer" (arms up), "wave", "explain" (pointing), "think". chat: true opens the chat when tapped.
// when: "any", "morning" (5–11), "afternoon" (12–16), "evening" (17–21), "late" (22–4),
//       "monday", "friday", "weekend".
export const CHEERS = [
  { id: "a1", when: "any", pose: "cheer", text: "Small steps add up. One topic today is still progress." },
  { id: "a2", when: "any", pose: "explain", text: "Every question you miss now is one you won't miss in the exam." },
  { id: "a3", when: "any", pose: "cheer", text: "You're building a doctor's brain, one question at a time." },
  { id: "a4", when: "any", pose: "cheer", text: "Proud of you for showing up, {name}." },
  { id: "a5", when: "any", pose: "think", text: "Confused today, clear tomorrow. That's how learning works." },
  { id: "a6", when: "any", pose: "cheer", text: "Your future patients are lucky you're putting in the work." },
  { id: "a7", when: "any", pose: "wave", text: "Take a breath. You know more than you think." },
  { id: "a8", when: "any", pose: "explain", text: "Ten focused questions beat an hour of worrying." },
  { id: "a9", when: "any", pose: "explain", text: "Your mistakes are notes for next time. Your Review page has them waiting." },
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
  { id: "n1", when: "afternoon", pose: "explain", text: "Afternoon slump? A quick 10-question test can wake you up." },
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

// Pick one message for now. Late at night only rest messages are used.
// Half the time a message for the time of day or day of the week is preferred.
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
