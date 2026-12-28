import "./font.css";
import { mountOrbit } from "./orbit.js";
import css from "./presentation.css?inline";
import shell from "./shell.html?raw";
import logo from "./logo.png";
import { illustrate, addWaves } from "./illustrations.js";
import { createSky } from "./sky.js";

// Only bundled markup and fixed demo values enter the presentation templates.
export function mountLanding(root, navigate, signedIn) {
  const controller = new AbortController();
  const { signal } = controller;
  const page = document.createElement("div");
  const style = document.createElement("style");
  style.textContent = css;
  page.innerHTML = shell.replaceAll("logo.png", logo);
  root.replaceChildren(style, page);
  addWaves(page);
  const $ = (q) => page.querySelector(q),
    intro = $("#start"),
    stage = $("#tour"),
    hero = $("#landing"),
    steps = $("#steps"),
    canvas = $("canvas");
  const updateSky = createSky(canvas, signal);
  let flight = 0,
    pos = 0,
    idx = 0,
    closing,
    loading,
    step = 0,
    flipped = false,
    score = null,
    saved = false,
    done = [true, false, false];
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  let still = motionPreference.matches;
  motionPreference.addEventListener(
    "change",
    (event) => {
      still = event.matches;
      reduce(false);
      if (still && !intro.hidden) skip();
    },
    { signal },
  );
  if (signedIn) {
    $("header .actions").innerHTML =
      '<a class="primary" href="/chat">Open Dashboard &rarr;</a>';
    $("#landing .secondary").href = "/chat";
    $("#landing .secondary").textContent = "Open Dashboard";
  }
  let refreshOrbit;
  function reduce(change = true) {
    if (change) still = !still;
    page.classList.toggle("still", still);
    refreshOrbit?.();
    $("#motion").textContent = still ? "Enable motion" : "Reduce motion";
    updateSky(flight, still);
  }
  function skip() {
    clearTimeout(loading);
    for (const child of page.children) child.inert = false;
    if (intro.contains(root.activeElement))
      stage.focus({ preventScroll: true });
    intro.style.opacity = 0;
    intro.style.pointerEvents = "none";
    closing = setTimeout(() => (intro.hidden = true), still ? 0 : 560);
  }
  function replay() {
    clearTimeout(closing);
    clearTimeout(loading);
    intro.hidden = false;
    for (const child of page.children) child.inert = child !== intro;
    intro.querySelector("button").focus({ preventScroll: true });
    intro.style.opacity = 1;
    intro.style.pointerEvents = "auto";
    loading = setTimeout(skip, still ? 200 : 2100);
  }
  reduce(false);
  const data = [
    [
      "My Docs",
      "#c8eaff",
      "Smart Documents",
      "Upload your notes, PDFs, and study material. The platform auto-indexes everything so the AI can reference your personal content.",
      "Start with a sample note on binary search.",
    ],
    [
      "Study Plan",
      "#dfd3ff",
      "Revision Planner",
      "Build structured study schedules with spaced repetition. Track today’s sessions, upcoming targets, and your active preparation streak.",
      "Turn the note into three short study tasks.",
    ],
    [
      "AI Tutor",
      "#fcdfaf",
      "AI Chat Assistant",
      "Ask any GATE CS question and get instant, accurate explanations. Powered by Gemini and your personal document vault via pgvector RAG.",
      "Follow an explanation based on the sample note.",
    ],
    [
      "Visuals",
      "#bbefd9",
      "Learning Hub",
      "Structured GATE CS syllabus map covering all 10 core subjects. Mark topics, track mastery, download cheat sheets, and run code snippets.",
      "Watch the search range shrink at each comparison.",
    ],
    [
      "Flashcards",
      "#f7cfe8",
      "Best Answers",
      "Use a saved explanation to test what you remember before moving on to a practice question.",
      "Try answering before you reveal the card.",
    ],
    [
      "Practice",
      "#fff0b6",
      "PYQ Practice Engine",
      "Solve authentic GATE Computer Science previous-year papers (2012–2026) with official marking schemes, negative marking, and timed simulation.",
      "Try an original GATE-style question in this demo.",
    ],
    [
      "Review",
      "#cfd9ff",
      "Progress Analytics",
      "Monitor subject accuracy, percentile prediction, weak topics, and time management across all attempts.",
      "Review your result and decide what to revisit.",
    ],
  ];
  const btn = (label, fn, cls = "") =>
    '<button class="' +
    cls +
    '" data-action="' +
    fn +
    '">' +
    label +
    "</button>";
  function content(idx) {
    let middle = [3, 5, 4][step],
      desc = [
        "15 is smaller than 23. Discard 15 and everything to its left.",
        "30 is larger than 23. Discard 30 and 41.",
        "Found 23 at index 4 in three comparisons.",
      ][step];
    switch (idx) {
      case 0:
        return "<small>Sample note · Algorithms</small><h3>Binary search</h3><p>Start with a sorted array. Compare the target with the middle element, then keep only the half that can contain the target.</p><details><summary>View example</summary>Find 23 in [2, 6, 9, 15, 23, 30, 41].</details>";
      case 1:
        return (
          '<small>Today · Algorithms</small><h3>Binary search study plan</h3><progress max="3" value="' +
          done.filter(Boolean).length +
          '"></progress>' +
          ["Read the note", "Trace the algorithm", "Solve a practice question"]
            .map(
              (s, i) =>
                '<label><input type="checkbox" data-task="' +
                i +
                '" ' +
                (done[i] ? "checked" : "") +
                ">" +
                s +
                "</label>",
            )
            .join("") +
          "<small>" +
          done.filter(Boolean).length +
          " of 3 tasks complete</small>"
        );
      case 2:
        return (
          "<small>Sample conversation · My Docs</small><h3>Why must the array be sorted?</h3><p>If the middle value is 15 and we need 23, every value to the left is at most 15. We can safely rule that side out.</p>" +
          btn(saved ? "Saved to Best Answers" : "Save answer", "save") +
          "<output>Source · Binary search note</output>"
        );
      case 3:
        return (
          "<small>Comparison " +
          (step + 1) +
          ' of 3</small><h3>Find 23 in this sorted array</h3><div class="nodes">' +
          [2, 6, 9, 15, 23, 30, 41]
            .map(
              (v, i) =>
                '<b class="' +
                (i === middle
                  ? "hit"
                  : (step && i < 4) || (step === 2 && i > 4)
                    ? "dim"
                    : "") +
                '">' +
                v +
                "</b>",
            )
            .join("") +
          "</div><p>" +
          desc +
          "</p>" +
          btn(step === 2 ? "Replay" : "Next comparison", "trace")
        );
      case 4:
        return (
          "<small>" +
          (saved ? "From Best Answers" : "From your sample note") +
          "</small><h3>How fast is binary search?</h3><p>" +
          (flipped
            ? "O(log n) in the worst case. Each comparison cuts the remaining range roughly in half."
            : "Think about what happens to the number of candidates after each comparison.") +
          "</p>" +
          btn(flipped ? "Hide answer" : "Reveal answer", "flip")
        );
      case 5:
        return (
          "<small>Algorithms · Single correct answer</small><h3>With 15 sorted elements, how many middle-element comparisons can a successful binary search need at most?</h3>" +
          [3, 4, 7, 15]
            .map((v) =>
              btn(
                (score === v ? "✓  " : "") + v + " comparisons",
                "choose:" + v,
                score === v
                  ? v === 4
                    ? "choice correct"
                    : "choice incorrect"
                  : "choice",
              ),
            )
            .join("") +
          "<output>" +
          (score === null
            ? "Choose one answer."
            : score === 4
              ? "Correct. The search sizes are 15, 7, 3, 1."
              : "Try again. Count the last comparison with the single remaining element.") +
          "</output>"
        );
      case 6:
        return (
          "<small>Session summary · Binary search</small><h3>" +
          (score === 4
            ? "1 of 1 correct"
            : score
              ? "Review the last comparison"
              : "Practice question pending") +
          "</h3><p>" +
          (score === 4
            ? "You identified the worst case. Revisit the flashcard tomorrow to check recall."
            : "Follow the trace, then count how many times the middle element is checked.") +
          '</p><progress max="3" value="' +
          done.filter(Boolean).length +
          '"></progress><small>' +
          done.filter(Boolean).length +
          " of 3 study tasks complete</small>" +
          btn("Review trace", "tour:3") +
          btn("Retry question", "retry")
        );
    }
  }
  function choose(n) {
    score = n;
    done[2] = true;
    refresh();
  }
  function trace() {
    step = (step + 1) % 3;
    if (step === 2) done[1] = true;
    refresh();
  }
  const chat = `<div class="chat"><center>🔒　 my-assistant.app/chat</center><div class="row"><b><img src="${logo}" width="25" alt=""> My Assistant</b><span>AI Chat</span>Learning　 PYQ Practice　 Documents　 Analytics</div><article><div class="ask">Explain the Banker's Algorithm with an example　 <b>S</b></div><div class="answer">✦　In Banker's Algorithm, a state is safe if there exists a sequence in which all processes can finish. For P1 → P3 → P2 → P4, the need matrix satisfies...</div><div class="chips"><em>GATE Library</em><em>My Docs</em><em>★ Best Answer</em></div><div class="prompt">Ask anything about GATE CS... <b>↑</b></div></article></div>`;
  const about = [
    [
      "Built for GATE CS. Powered by AI.",
      "My Assistant is an AI-powered preparation platform built specifically for GATE Computer Science and Information Technology aspirants. It combines an intelligent tutor, a comprehensive PYQ practice engine, structured syllabus coverage, and smart revision tools — all backed by real GATE papers.",
    ],
    [
      "Gemini-Powered Tutor",
      "Ask any GATE CS concept and receive mathematically-verified, step-by-step explanations drawn from official GATE papers, standard textbooks, and your own uploaded study material.",
    ],
  ];
  const features = [
    [data[2][2], data[2][3], "pgvector RAG|GATE Library|My Docs"],
    [data[0][2], data[0][3], "Upload PDFs|Auto-Index|Vector Search"],
    [data[3][2], data[3][3], "10 Subjects|Code Runner|Progress Tracking"],
    [
      "Doubt Solving",
      "Paste a problem, upload an image, or type a concept you are stuck on. Get verified, step-by-step AI tutor explanations with OCR support.",
      "Step-by-Step|OCR Image Upload|AI Tutor",
    ],
    [data[1][2], data[1][3], "Spaced Repetition|Study Streak|Weekly Goals"],
    [
      "Resources Hub",
      "Access formula sheets, error notebooks, solved PYQ solutions, cheat sheets, and curated references from standard GATE textbooks.",
      "Formula Sheets|Standard Books|Cheat Sheets",
    ],
    [
      data[5][2],
      data[5][3],
      "2012–2026 Papers|TCS iON Simulation|Negative Marking",
    ],
    [
      "AI Research Suite",
      "Discover and synthesize research papers, explore computer science topics in depth, and generate literature reviews using live AI summarization.",
      "Paper Discovery|AI Synthesis|Literature Review",
    ],
    [data[6][2], data[6][3], "Live Analytics Dashboard"],
  ];
  const onboarding = [
    [
      "Sign In Securely",
      "Create your account or sign in with Google. Your data is protected with Firebase Authentication.",
    ],
    [
      "Explore Your Dashboard",
      "Access your personalized GATE CS preparation hub with subjects, topics, and AI tools ready to go.",
    ],
    [
      "Upload Study Material",
      "Add your own notes and PDFs. The AI reads and indexes your documents to include them in answers.",
    ],
    [
      "Learn, Practice & Revise",
      "Work through the syllabus, solve PYQs, ask the AI tutor tough questions, and run weekly mock tests.",
    ],
    ["Track Your Progress", data[6][3]],
  ];
  const benefits = [
    [
      "Gemini-Powered AI Tutor",
      "Instant, deeply accurate explanations for any GATE CS concept, algorithm, or previous-year question.",
    ],
    [
      "pgvector RAG Architecture",
      "Retrieval-Augmented Generation pulls verified answers from GATE papers and your own uploaded notes.",
    ],
    [
      "1,280+ Official Questions",
      "Complete PYQ bank from 2012 to 2026 with section-wise breakdown, accuracy tracking, and official keys.",
    ],
    [
      "Live Analytics Dashboard",
      "Subject accuracy, improvement trend, time management breakdown, and AIR percentile predictions.",
    ],
    [
      "Smart Spaced Repetition",
      "Scientifically designed revision planner ensures you review topics at their optimal forgetting-curve intervals.",
    ],
    [
      "Cross-Platform Companion",
      "Web, Windows desktop app, and Android APK. Study at your desk or revise on your phone between classes.",
    ],
  ];
  const chips = (s) =>
    '<div class="chips">' +
    s
      .split("|")
      .map((t) => "<em>" + t + "</em>")
      .join("") +
    "</div>";
  let slides = [
    null,
    chat,
    ...data.map(
      ([name, _color, title, description, hint], i) =>
        () =>
          `<div class="sheet"><div><strong>Step ${i + 1} of 7　 /　 ${name}</strong><h2>${title}</h2><p>${description}</p><small>${hint}</small></div><div class="paper">${content(i)}</div></div>`,
    ),
  ];
  slides.push(
    `<div class="sheet"><div><strong>About the Platform</strong><h2>${about[0][0]}</h2></div><div><p>${about[0][1]}</p><p>Unlike generic AI tools, My Assistant understands GATE CS deeply. It retrieves answers from a pgvector database of official GATE questions and standard textbooks using Retrieval-Augmented Generation — so every explanation is grounded in verified content.</p>${chips("GATE-Specific Answers|Instant AI Responses|Secure & Private|Web + Mobile + Desktop")}</div></div>`,
    `<div class="sheet"><div><strong>About the Platform</strong><h2>${about[1][0]}</h2><p>${about[1][1]}</p></div>${$(".stats").outerHTML.replace("PYQ Coverage", "PYQ Paper Coverage")}</div>`,
  );
  function group(label, title, desc, items, n) {
    const start = slides.length;
    for (let i = 0; i < items.length; i += n)
      slides.push(
        `<div class="group"><strong>${label}</strong><h2>${title}</h2><p>${desc}</p><div class="grid">${items
          .slice(i, i + n)
          .map(
            ([a, b, c], j) =>
              `<section><strong>0${i + j + 1}</strong><h3>${a}</h3><p>${b}</p>${c ? chips(c) : ""}</section>`,
          )
          .join("")}</div></div>`,
      );
    return start;
  }
  const suite = group(
    "Complete Feature Suite",
    "Everything for Your GATE CS Journey",
    "Nine powerful modules working together to cover every aspect of GATE Computer Science preparation — from conceptual learning to timed exam simulation.",
    features,
    features.length,
  );
  const how = group(
    "Simple Onboarding",
    "Start Preparing in Minutes",
    "Getting started is straightforward. Sign in and your intelligent preparation companion is ready within seconds.",
    onboarding,
    onboarding.length,
  );
  const why = group(
    "Competitive Advantage",
    "Why Aspirants Choose My Assistant",
    "Purpose-built for GATE Computer Science, not a generic AI assistant with a GATE theme.",
    benefits,
    benefits.length,
  );
  const end = slides.length;
  function footerLinks(items) {
    return items.map(([label, path]) =>
      `<a href="/${path}">${label}</a>`
    ).join("");
  }
  const arrow = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>`;
  slides.push(`
    <div class="orbit-inner" role="contentinfo">
      <div class="orbit-cta">
        <canvas aria-hidden="true"></canvas>
        <h2><span>Ready for GATE CS?</span><i>Start for Free.</i></h2>
        <div class="orbit-actions">
          <a href="/login">Get Started Free ${arrow}</a>
          ${signedIn ? '<a href="/chat">Open Dashboard</a>' : '<a href="/login">Sign In</a>'}
        </div>
      </div>
      <div class="orbit-columns">
        <div><b>Platform</b>${footerLinks([
          ["AI Chat Tutor", "chat"],
          ["PYQ Practice", "pyq"],
          ["Learning Hub", "learning"],
          ["Revision Planner", "revision-planner"],
          ["Progress Analytics", "progress"],
        ])}</div>
        <div><b>Account</b>${footerLinks([
          ["Sign In", "login"],
          ["Create Account", "login"],
          ["Plans & Billing", "billing"],
          ["Settings", "settings"],
          ["Downloads", "downloads"],
        ])}</div>
        <div><b>Powered by</b><span>Gemini 2.5 Flash</span><span>pgvector RAG</span><span>Firebase Auth</span></div>
        <div>
          <div class="orbit-brand"><img width="36" height="36" src="${logo}" alt="">My Assistant</div>
          An AI-powered GATE Computer Science preparation platform combining intelligent tutoring, PYQ practice, spaced revision, and document-indexed RAG answers.
        </div>
      </div>
      <div class="orbit-credits">
        <span>&copy; ${new Date().getFullYear()} My Assistant &ndash; GATE CS Aspirant. All rights reserved.</span>
        <span>Done by Etcherala Revanth Rao and Vandana</span>
        <button data-action="home" aria-label="Back to top">${arrow}</button>
      </div>
    </div>`);
  const menu = $("#menu");
  $("#links").innerHTML = [
    "Home",
    "AI Chat",
    "Study tour",
    "About the Platform",
    "Gemini-Powered Tutor",
    "Features",
    "How it Works",
    "Why Choose Us",
    "Platform & Account",
  ]
    .map((label, i) => btn(label, "section:" + i))
    .join("");
  steps.innerHTML = data.map((v, i) => btn(v[0], "tour:" + i)).join("");

  function home() {
    jump(0);
  }
  function tour(n) {
    jump(n + 2);
  }
  const strip = stage;

  strip.hidden = false;
  strip.setAttribute("aria-label", "My Assistant presentation");
  strip.tabIndex = 0;
  const frames = slides.map((slide, n) => {
    const frame = document.createElement("div"),
      study = n >= 2 && n <= 8;
    frame.className =
      "scene " +
      (n < 2
        ? "opening"
        : study
          ? "lesson"
          : n < suite
            ? "overview"
            : n < how
              ? "modules"
              : n < why
                ? "onboarding"
                : n < end
                  ? "advantages"
                  : "orbit");
    if (n >= suite && n < end) frame.classList.add("directory");
    frame.setAttribute("role", "group");
    frame.setAttribute(
      "aria-label",
      "Slide " + (n + 1) + " of " + slides.length,
    );
    frame.style.setProperty(
      "--t",
      study
        ? data[n - 2][1]
        : n >= why
          ? "#94edd9"
          : n >= how
            ? "#ffd9a1"
            : "#bfceff",
    );
    if (n === end) {
      frame.innerHTML = slide;
      strip.append(frame);
      return frame;
    }
    const box = document.createElement("div");
    box.className = "frameBox";
    let panel = n ? document.createElement("div") : hero;
    if (n) panel.innerHTML = study ? slide() : slide;
    panel.classList.add("panel");
    illustrate(n, study, panel, how, why, end);
    box.append(panel);
    frame.append(box);
    strip.append(frame);
    return frame;
  });
  refreshOrbit = mountOrbit($(".orbit-cta"), signal, () => still || motionPreference.matches);
  const rail = document.createElement("div");
  rail.className = "studyRail";
  rail.setAttribute("role", "region");
  rail.setAttribute("aria-label", "Study tools");
  rail.setAttribute("aria-roledescription", "carousel");
  frames[2].before(rail);
  frames.slice(2, 9).forEach((el, i) => {
    el.setAttribute("aria-label", data[i][0] + ", " + (i + 1) + " of 7");
    rail.append(el);
  });
  const rows = [...strip.children];
  function rowFor(n) {
    return n < 2 ? n : n <= 8 ? 2 : n - 6;
  }
  function selectedStudy() {
    return (
      2 +
      Math.max(0, Math.min(6, Math.round(rail.scrollLeft / rail.clientWidth)))
    );
  }
  function slideFor(row) {
    return row < 2 ? row : row === 2 ? selectedStudy() : row + 6;
  }
  rows.forEach((el, i) => {
    if (el !== rail)
      el.setAttribute(
        "aria-label",
        "Section " + (i + 1) + " of " + rows.length,
      );
  });
  // Cache template strings, since the browser normalizes attributes in innerHTML.
  const rendered = data.map((_, i) => content(i));
  function refresh() {
    for (let i = 1; i < rendered.length; i++) {
      const markup = content(i);
      if (rendered[i] === markup) continue;
      rendered[i] = markup;
      const paper = frames[i + 2].querySelector(".paper");
      const controls = "button,input";
      const focused = Array.from(paper.querySelectorAll(controls)).indexOf(
        root.activeElement,
      );
      paper.innerHTML = markup;
      if (focused >= 0)
        paper
          .querySelectorAll(controls)
          [focused]?.focus({ preventScroll: true });
    }
  }
  function jump(n) {
    n = Math.max(0, Math.min(slides.length - 1, n));
    const row = rowFor(n);
    if (row === 2)
      rail.scrollTo({
        left: rail.clientWidth * (n - 2),
        behavior: still || rowFor(pos) !== 2 ? "instant" : "smooth",
      });
    if (row !== 2 || rowFor(pos) !== 2) {
      // Return keyboard scrolling to the tour after a header or menu jump.
      strip.focus({ preventScroll: true });
      strip.scrollTo({
        top: rows[row].offsetTop,
        behavior: still ? "instant" : "smooth",
      });
    }
  }
  let active = -1;
  function syncPosition() {
    // The hero and preview can grow taller than the viewport in landscape.
    const offset =
      Math.max(0, strip.scrollTop) / Math.max(1, rows[1].offsetTop);
    flight = Math.max(0, Math.min(1, offset));
    canvas.hidden = strip.scrollTop >= rail.offsetTop;
    updateSky(flight, still);
    const middle = Math.max(0, strip.scrollTop) + strip.clientHeight * 0.5;
    const row = rows.findLastIndex((el) => el.offsetTop <= middle);
    const n = slideFor(row);
    if (active === n) return;
    active = pos = n;
    idx = n - 2;
    const study = idx >= 0 && idx < 7;
    steps.hidden = !study;
    page.className =
      "page " +
      (still ? "still " : "") +
      (pos < 2
        ? "sky"
        : study
          ? "study"
          : pos < suite
            ? "about"
            : pos < how
              ? "suite"
              : pos < why
                ? "how"
                : pos < end
                  ? "why"
                  : "last");
    page.style.setProperty("--t", frames[n].style.getPropertyValue("--t"));
    const selected = selectedStudy();
    frames.forEach((frame, i) => {
      frame.classList.toggle("current", i === n);
      if (frame.parentElement === rail) frame.inert = i !== selected;
    });
    Array.from(steps.children).forEach((b, i) =>
      b.setAttribute("aria-pressed", i === idx),
    );
    const counter = $("#count");
    counter.textContent =
      String(row + 1).padStart(2, "0") + " / " + rows.length + "　☰";
    counter.setAttribute("aria-label", counter.textContent + " Section menu");
    $("#back").style.visibility = pos ? "visible" : "hidden";
    $("#hint").textContent = study
      ? idx === 6
        ? "← Swipe back or scroll down"
        : "← Swipe or tap →"
      : pos === end
        ? "Scroll up to go back"
        : "Scroll to continue";
    $("#line").style.width = ((row + 1) / rows.length) * 100 + "%";
  }
  strip.addEventListener("scroll", syncPosition, { passive: true, signal });
  rail.addEventListener("scroll", syncPosition, { passive: true, signal });
  function sideways(d) {
    if (rowFor(pos) === 2) tour(Math.max(0, Math.min(6, idx + d)));
  }
  function move(d) {
    if (rowFor(pos) === 2 && idx + d >= 0 && idx + d < 7) sideways(d);
    else jump(slideFor(Math.max(0, rowFor(pos) + d)));
  }

  const actions = {
    skip: skip,
    home: home,
    features: () => jump(suite),
    onboarding: () => jump(how),
    benefits: () => jump(why),
    back: () => move(-1),
    menu: () => menu.showModal(),
    close: () => menu.close(),
    replay: () => {
      menu.close();
      home();
      replay();
    },
    reduce: () => reduce(),
    save: () => {
      saved = !saved;
      refresh();
    },
    flip: () => {
      flipped = !flipped;
      refresh();
      if (!still)
        frames[6]
          .querySelector(".paper")
          .animate(
            [
              { transform: "perspective(900px) rotateY(-90deg)" },
              { transform: "perspective(900px) rotateY(0)" },
            ],
            { duration: 420, easing: "ease-out" },
          );
    },
    retry: () => {
      score = null;
      refresh();
      tour(5);
    },
    trace: trace,
  };
  page.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest("a");
      if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        navigate(a.getAttribute("href"));
        return;
      }
      const action = e.target.closest("[data-action]")?.dataset.action;
      if (!action) return;
      const [name, index] = action.split(":");
      if (name === "tour") tour(Number(index));
      else if (name === "choose") choose(Number(index));
      else if (name === "section") {
        menu.close();
        jump(slideFor(Number(index)));
      } else actions[name]?.();
    },
    { signal },
  );
  page.addEventListener(
    "change",
    (e) => {
      if (!e.target.matches("[data-task]")) return;
      done[Number(e.target.dataset.task)] = e.target.checked;
      refresh();
    },
    { signal },
  );
  const control = "button,a,input,label,details,select,textarea,dialog";
  let start;
  rail.addEventListener(
    "pointerdown",
    (e) => {
      start =
        e.isPrimary && e.button === 0 && !e.target.closest(control) ? e : null;
      if (start && e.pointerType === "mouse")
        rail.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  rail.addEventListener("pointercancel", () => (start = null), { signal });
  rail.addEventListener(
    "pointerup",
    (e) => {
      const from = start;
      start = null;
      if (
        !from ||
        e.target.closest(control) ||
        window.visualViewport?.scale > 1
      )
        return;
      const dx = e.clientX - from.clientX,
        dy = e.clientY - from.clientY;
      if (Math.hypot(dx, dy) < 12) sideways(1);
      else if (
        e.pointerType !== "touch" &&
        Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.4)
      )
        sideways(dx < 0 ? 1 : -1);
    },
    { signal },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        menu.open ||
        !intro.hidden ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        rowFor(pos) !== 2
      )
        return;
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        sideways(e.key === "ArrowRight" ? 1 : -1);
      }
    },
    { signal },
  );
  window.addEventListener("resize", syncPosition, { signal });
  syncPosition();
  // Move the hero into the tour before marking top-level siblings inert.
  replay();
  return () => {
    controller.abort();
    clearTimeout(loading);
    clearTimeout(closing);
    root.replaceChildren();
  };
}
