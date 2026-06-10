/* Tend — daily goals, streak garden, all state in localStorage.
   A "day" is a Mountain Time calendar day (America/Denver). */

(() => {
  "use strict";

  document.documentElement.classList.add("js");

  const TZ = "America/Denver";
  const $ = (s) => document.querySelector(s);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- storage ---------- */

  const KEYS = { completions: "tend.completions", best: "tend.bestStreak" };

  function loadCompletions() {
    try { return JSON.parse(localStorage.getItem(KEYS.completions)) || {}; }
    catch { return {}; }
  }
  function saveCompletions(map) {
    localStorage.setItem(KEYS.completions, JSON.stringify(map));
  }
  function saveBest(n) { localStorage.setItem(KEYS.best, String(n)); }

  /* ---------- Mountain Time days ---------- */

  const dayFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  });
  const mtToday = () => dayFmt.format(new Date());

  // Day strings are pure calendar dates; UTC arithmetic on them is DST-safe.
  function addDays(day, n) {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d) + n * 864e5).toISOString().slice(0, 10);
  }

  function prettyDate(day) {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
      timeZone: "UTC", month: "long", day: "numeric",
    });
  }

  /* ---------- streak ---------- */

  // Streak is derived from completion days, so un-completing recomputes it.
  // If today isn't tended yet, a run ending yesterday still counts (alive).
  function computeStreak(completions, today) {
    const days = new Set(Object.values(completions));
    let d = days.has(today) ? today : addDays(today, -1);
    if (!days.has(d)) return 0;
    let n = 0;
    while (days.has(d)) { n += 1; d = addDays(d, -1); }
    return n;
  }

  // Longest run in the whole history. Past days can't be un-completed, so the
  // day set is faithful — deriving best (rather than storing a high-water
  // mark) keeps it honest when today's only completion is un-tapped.
  function computeBest(completions) {
    const days = new Set(Object.values(completions));
    let best = 0;
    for (const d of days) {
      if (days.has(addDays(d, -1))) continue; // not a run start
      let n = 0, c = d;
      while (days.has(c)) { n += 1; c = addDays(c, 1); }
      best = Math.max(best, n);
    }
    return best;
  }

  /* ---------- header ---------- */

  function renderHeader() {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, weekday: "long", month: "long", day: "numeric",
    }).formatToParts(now);
    const get = (t) => parts.find((p) => p.type === t).value;
    $("#date-line").textContent = `${get("weekday")} — ${get("month")} ${get("day")}`;

    const hour = Number(new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hour: "numeric", hour12: false,
    }).format(now)) % 24;
    const part = hour < 5 ? "evening" : hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    $("#greeting").textContent = `Good ${part}, Natalie.`;
  }

  /* ---------- the streak garden ---------- */

  const GARDEN = { W: 342, H: 88, groundY: 80, capStems: 14 };

  // Deterministic per-index variation so the garden is organic but stable.
  function stemShape(i) {
    const h = 36 + ((i * 7919 + 3) % 23);            // height 36–58
    const lean = (((i * 104729 + 5) % 9) - 4) * 1.1; // lean −4.4–4.4
    const side = i % 2 === 0 ? -1 : 1;               // leaf alternates sides
    return { h, lean, side };
  }

  function buildStem(i, x, grow) {
    const { h, lean, side } = stemShape(i);
    const gy = GARDEN.groundY;
    const tipX = x + lean * 1.6;
    const tipY = gy - h;
    const jointX = x + lean * 0.8;
    const jointY = gy - h * 0.52;
    const lx = jointX + side * 11;
    const ly = jointY - 7;

    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("class", "stem" + (grow ? " grow" : ""));

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", "stem-path");
    path.setAttribute("d", `M ${x} ${gy} Q ${x + lean} ${gy - h * 0.55} ${tipX} ${tipY}`);
    g.appendChild(path);

    const leaf = document.createElementNS("http://www.w3.org/2000/svg", "path");
    leaf.setAttribute("class", "stem-leaf");
    leaf.setAttribute("d",
      `M ${jointX} ${jointY} Q ${(jointX + lx) / 2 + side * 2} ${jointY + 1} ${lx} ${ly} ` +
      `Q ${(jointX + lx) / 2 - side * 1} ${jointY - 6} ${jointX} ${jointY} Z`);
    leaf.style.transformOrigin = `${jointX}px ${jointY}px`;
    g.appendChild(leaf);

    const bloom = document.createElementNS("http://www.w3.org/2000/svg", "g");
    bloom.setAttribute("class", "stem-bloom-g");
    const petals = [[0, -2.3], [2.2, -0.4], [-2.2, -0.4], [1.4, 2], [-1.4, 2]];
    for (const [px, py] of petals) {
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("class", "stem-bloom");
      c.setAttribute("cx", tipX + px);
      c.setAttribute("cy", tipY + py);
      c.setAttribute("r", 2.1);
      if (grow) c.style.transformOrigin = `${tipX}px ${tipY}px`;
      bloom.appendChild(c);
    }
    g.appendChild(bloom);
    return { g, path };
  }

  function renderGarden(streak, best, hadAnyCompletion, growToday) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${GARDEN.W} ${GARDEN.H}`);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    const ground = document.createElementNS(ns, "line");
    ground.setAttribute("class", "garden-ground");
    ground.setAttribute("x1", 0); ground.setAttribute("y1", GARDEN.groundY);
    ground.setAttribute("x2", GARDEN.W); ground.setAttribute("y2", GARDEN.groundY);
    svg.appendChild(ground);

    const shown = Math.min(streak, GARDEN.capStems);
    const grownStems = [];
    for (let i = 0; i < shown; i++) {
      const x = 14 + i * 22;
      const isNewest = growToday && i === shown - 1 && !reducedMotion;
      const { g, path } = buildStem(i, x, isNewest);
      svg.appendChild(g);
      if (isNewest) grownStems.push(path);
    }
    if (streak > GARDEN.capStems) {
      const t = document.createElementNS(ns, "text");
      t.setAttribute("class", "garden-more");
      t.setAttribute("text-anchor", "end");
      t.setAttribute("x", GARDEN.W - 2);
      t.setAttribute("y", GARDEN.groundY - 8);
      t.textContent = `+${streak - GARDEN.capStems}`;
      svg.appendChild(t);
    }
    if (streak === 0) {
      const seed = document.createElementNS(ns, "circle");
      seed.setAttribute("class", "garden-seed");
      seed.setAttribute("cx", 16); seed.setAttribute("cy", GARDEN.groundY);
      seed.setAttribute("r", 3);
      svg.appendChild(seed);
    }

    const holder = $("#garden");
    holder.replaceChildren(svg);
    // stroke draw needs the real path length, measurable only after insertion
    for (const p of grownStems) p.style.setProperty("--len", p.getTotalLength().toFixed(1));

    const line = $("#streak-line");
    if (streak === 0) {
      line.textContent = hadAnyCompletion
        ? "A quiet day. Tend one thing today to begin again."
        : "Tend one thing today to plant the first stem.";
    } else {
      const dayWord = streak === 1 ? "day" : "days";
      const bestNote = best > streak ? ` · best ${best}` : "";
      line.innerHTML = "";
      const strong = document.createElement("strong");
      strong.textContent = `${streak} ${dayWord} tended`;
      line.appendChild(strong);
      line.appendChild(document.createTextNode(
        (Object.values(state.completions).includes(state.today)
          ? "" : " — tend one thing to keep it growing") + bestNote));
    }
  }

  /* ---------- today & tended ---------- */

  const CONFIRMATIONS = ["Tended.", "One thing, done.", "That’s enough for today."];
  let toastTimer = null;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 1800);
  }

  function markSVG() {
    return `<svg viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      <circle class="mark-ring" cx="13" cy="13" r="11"></circle>
      <path class="mark-check" d="M8.2 13.4 L11.6 16.8 L18 9.6"></path>
    </svg>`;
  }

  function renderToday() {
    const { goals, completions, today } = state;
    const list = $("#today-list");
    list.replaceChildren();

    // next goals by order; ones finished today keep their place so they can
    // be un-tapped, and completed goals never reappear after a goals.json update
    const visible = goals
      .filter((g) => !completions[g.id] || completions[g.id] === today)
      .sort((a, b) => a.order - b.order)
      .slice(0, 3);

    if (visible.length === 0) {
      const li = document.createElement("li");
      li.innerHTML = `<p class="note">Everything here is tended. New seeds will appear when the goal list grows.</p>`;
      list.appendChild(li);
      return;
    }

    for (const g of visible) {
      const done = completions[g.id] === today;
      const li = document.createElement("li");
      li.className = "goal" + (done ? " done" : "");

      const mark = document.createElement("button");
      mark.className = "mark";
      mark.setAttribute("aria-pressed", String(done));
      mark.setAttribute("aria-label", done ? `Mark “${g.title}” not done` : `Mark “${g.title}” done`);
      mark.innerHTML = markSVG();
      mark.addEventListener("click", () => toggleGoal(g.id));

      const body = document.createElement("div");
      body.className = "goal-body";

      const eyebrow = document.createElement("p");
      eyebrow.className = "eyebrow";
      eyebrow.textContent = `${String(g.order).padStart(2, "0")} — ${g.pillar}`;

      const title = document.createElement("h3");
      title.className = "goal-title";
      const strike = document.createElement("span");
      strike.className = "strike";
      strike.textContent = g.title;
      title.appendChild(strike);

      const detail = document.createElement("p");
      detail.className = "goal-detail";
      detail.textContent = g.detail;

      const meta = document.createElement("div");
      meta.className = "goal-meta";
      const min = document.createElement("span");
      min.className = "goal-min";
      min.textContent = `${g.estMinutes} min`;
      meta.appendChild(min);

      if (g.promptSeed) {
        const copy = document.createElement("button");
        copy.className = "copy-prompt";
        copy.textContent = "Copy prompt for Claude";
        copy.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(g.promptSeed);
          } catch {
            const ta = document.createElement("textarea");
            ta.value = g.promptSeed;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
          }
          const prev = copy.textContent;
          copy.textContent = "Copied.";
          setTimeout(() => { copy.textContent = prev; }, 1600);
        });
        meta.appendChild(copy);
      }

      body.append(eyebrow, title, detail, meta);
      li.append(mark, body);
      list.appendChild(li);
    }
  }

  function renderTended() {
    const { goals, completions, today } = state;
    const doneList = goals
      .filter((g) => completions[g.id] && completions[g.id] !== today)
      .sort((a, b) => completions[b.id].localeCompare(completions[a.id]) || a.order - b.order);

    $("#tended-count").textContent = doneList.length ? String(doneList.length) : "";
    const list = $("#tended-list");
    list.replaceChildren();
    if (doneList.length === 0) {
      const li = document.createElement("li");
      li.textContent = "Nothing tended yet — the first stem is the hardest.";
      list.appendChild(li);
      return;
    }
    for (const g of doneList) {
      const li = document.createElement("li");
      const t = document.createElement("span");
      t.textContent = g.title;
      const d = document.createElement("span");
      d.className = "tended-date";
      d.textContent = prettyDate(completions[g.id]);
      li.append(t, d);
      list.appendChild(li);
    }
  }

  /* ---------- interaction ---------- */

  function refresh(growToday) {
    const { completions, today } = state;
    const streak = computeStreak(completions, today);
    const best = computeBest(completions);
    saveBest(best);
    renderGarden(streak, best, Object.keys(completions).length > 0, growToday);
    renderToday();
    renderTended();
  }

  function toggleGoal(id) {
    const { completions, today } = state;
    const hadToday = Object.values(completions).includes(today);

    if (completions[id] === today) {
      delete completions[id];          // un-complete, same day only
      saveCompletions(completions);
      refresh(false);
      return;
    }

    completions[id] = today;
    saveCompletions(completions);
    const firstToday = !hadToday;      // first completion grows today's stem
    refresh(firstToday);
    const countToday = Object.values(completions).filter((d) => d === today).length;
    toast(CONFIRMATIONS[(countToday - 1) % CONFIRMATIONS.length]);
  }

  /* ---------- boot ---------- */

  const state = { goals: [], completions: loadCompletions(), today: mtToday() };

  async function boot() {
    renderHeader();
    try {
      const res = await fetch("goals.json", { cache: "no-cache" });
      const data = await res.json();
      state.goals = Array.isArray(data.goals) ? data.goals : [];
    } catch {
      $("#today-list").innerHTML =
        `<li><p class="note">Couldn’t reach today’s goals. They’ll be here next time you open Tend.</p></li>`;
    }
    refresh(false);

    // keep the day honest if the app stays open past midnight MT
    setInterval(() => {
      const t = mtToday();
      if (t !== state.today) { state.today = t; renderHeader(); refresh(false); }
    }, 60_000);
  }

  if ("serviceWorker" in navigator) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js"));
  }

  boot();
})();
