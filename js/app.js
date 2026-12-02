(() => {
  const SVGNS = "http://www.w3.org/2000/svg";
  const svg = document.getElementById("map");
  const vp = document.getElementById("viewport");
  const sheet = document.getElementById("sheet");
  const sheetBody = document.getElementById("sheetBody");
  const search = document.getElementById("search");
  const results = document.getElementById("results");
  const filters = document.getElementById("filters");

  const VB = { w: 1470, h: 1370 };
  const INFO = {
    MAIN: ["Mainstage", "Hoofdpodium met keynotes en sessies."],
    KT: ["Keynote Theater", "Zaal voor keynotes."],
    TB: ["Businesscom Theater", "Presentatiezaal van Businesscom."],
    F1: ["Food & drinks", "Eten en drinken."], F2: ["Food & drinks", "Eten en drinken."],
    F3: ["Food & drinks", "Grote horeca-area."], F4: ["Food & drinks", "Eten en drinken bij de entree."],
    F5: ["Food & drinks", "Grote horeca-area."],
    EHBO: ["E.H.B.O.", "Eerste hulp."],
  };

  // ---------- Index: stand -> exposanten ----------
  const byBooth = {};
  for (const ex of EXHIBITORS) for (const b of ex.booths) (byBooth[b] ||= []).push(ex);
  const boothById = Object.fromEntries(BOOTHS.map(b => [b.id, b]));
  const els = {};

  // ---------- Tekenen ----------
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  // Vloer (globale omtrek)
  el("polygon", {
    class: "floor",
    points: "0,90 60,25 200,12 1460,4 1460,110 1190,440 1190,598 880,645 790,700 790,1360 465,1360 95,1060 95,505 0,505"
  }, vp);

  const layer = el("g", { id: "booths" }, vp);
  const meLayer = el("g", { id: "melayer" }, vp);

  const order = { deco: 0, area: 1, food: 2, ehbo: 3, theater: 4, stage: 5, booth: 6 };
  const sorted = [...BOOTHS].sort((a, b) => (order[a.t || "booth"] - order[b.t || "booth"]));

  for (const b of sorted) {
    const t = b.t || "booth";
    const g = el("g", { class: `b ${t}`, "data-id": b.id }, layer);
    if ((b.id === "F3" || b.id === "F4")) g.classList.add("light");
    if (t === "booth" && !byBooth[b.id]) g.classList.add("empty");
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (b.rot) g.setAttribute("transform", `rotate(${b.rot} ${cx} ${cy})`);

    if (b.poly) el("polygon", { points: b.poly }, g);
    else if (b.shape === "circle") el("circle", { cx, cy, r: b.w / 2 }, g);
    else el("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 2 }, g);

    const label = b.label ?? b.id;
    if (label) {
      const minSide = Math.min(b.w, b.h);
      if (minSide < 18 || b.w < 26) g.classList.add("tiny");
      else if (minSide < 26 || b.w < 34) g.classList.add("small");
      const tx = el("text", { x: b.poly ? 163 : cx, y: b.poly ? 1010 : cy }, g);
      // verticaal label voor smalle, hoge vakken
      if (b.h > b.w * 2.2 && b.w < 40 && !b.label) tx.setAttribute("transform", `rotate(-90 ${cx} ${cy})`);
      tx.textContent = label;
    }
    els[b.id] = g;
  }

  // ---------- Pan & zoom ----------
  let s = 1, tx = 0, ty = 0;
  const apply = () => vp.setAttribute("transform", `translate(${tx} ${ty}) scale(${s})`);
  const clampScale = v => Math.min(8, Math.max(0.8, v));

  // scherm-pixels -> viewBox-eenheden
  const pxToVB = () => {
    const r = svg.getBoundingClientRect();
    return Math.max(VB.w / r.width, VB.h / r.height);
  };
  const toVB = (clientX, clientY) => {
    const pt = svg.createSVGPoint(); pt.x = clientX; pt.y = clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };
  const zoomAt = (factor, p) => {
    const ns = clampScale(s * factor); const f = ns / s;
    tx = p.x - (p.x - tx) * f; ty = p.y - (p.y - ty) * f; s = ns; apply();
  };
  const fit = () => { s = 1; tx = 0; ty = 0; apply(); };

  const animateTo = (ns, ntx, nty) => {
    const s0 = s, x0 = tx, y0 = ty, t0 = performance.now(), D = 350;
    const step = now => {
      const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      s = s0 + (ns - s0) * e; tx = x0 + (ntx - x0) * e; ty = y0 + (nty - y0) * e; apply();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const focusBooths = ids => {
    const bs = ids.map(id => boothById[id]).filter(Boolean);
    if (!bs.length) return;
    const x1 = Math.min(...bs.map(b => b.x)), y1 = Math.min(...bs.map(b => b.y));
    const x2 = Math.max(...bs.map(b => b.x + b.w)), y2 = Math.max(...bs.map(b => b.y + b.h));
    const pad = 120;
    const ns = clampScale(Math.min(3.2, Math.min(VB.w / (x2 - x1 + pad * 2), VB.h / (y2 - y1 + pad * 2))));
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    // Centreer in het deel van de kaart dat niet door het infopaneel wordt bedekt
    const r = svg.getBoundingClientRect();
    const desktop = window.innerWidth >= 900;
    const px = desktop ? r.left + (r.width - 400) / 2 : r.left + r.width / 2;
    const visibleBottom = desktop ? r.bottom : Math.min(r.bottom, window.innerHeight * 0.38);
    const py = r.top + (visibleBottom - r.top) / 2;
    const p = toVB(px, py);
    animateTo(ns, p.x - cx * ns, p.y - cy * ns);
  };

  const pointers = new Map();
  let moved = 0, last = null, pinch0 = null;
  svg.addEventListener("pointerdown", e => {
    svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = 0; last = { x: e.clientX, y: e.clientY };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), s };
    }
  });
  svg.addEventListener("pointermove", e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinch0) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = toVB((a.x + b.x) / 2, (a.y + b.y) / 2);
      zoomAt(clampScale(pinch0.s * d / pinch0.d) / s, mid);
      moved += 10;
    } else if (pointers.size === 1 && last) {
      const k = pxToVB();
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6) { svg.classList.add("dragging"); tx += dx * k; ty += dy * k; apply(); }
      last = { x: e.clientX, y: e.clientY };
    }
  });
  const end = e => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch0 = null;
    if (pointers.size === 1) last = [...pointers.values()][0];
    if (!pointers.size) svg.classList.remove("dragging");
  };
  svg.addEventListener("pointerup", e => {
    const wasTap = moved <= 6 && pointers.size === 1;
    end(e);
    if (!wasTap) return;
    if (picking) {
      const p = toVB(e.clientX, e.clientY);
      setMe({ x: (p.x - tx) / s, y: (p.y - ty) / s, label: "" });
      stopPicking();
      return;
    }
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const g = target && target.closest(".b");
    if (g && !g.classList.contains("deco")) selectBooth(g.dataset.id);
  });
  svg.addEventListener("pointercancel", end);
  svg.addEventListener("wheel", e => {
    e.preventDefault();
    zoomAt(Math.exp(-e.deltaY * 0.0018), toVB(e.clientX, e.clientY));
  }, { passive: false });

  const center = () => ({ x: VB.w / 2, y: VB.h / 2 });
  document.getElementById("zin").onclick = () => zoomAt(1.4, center());
  document.getElementById("zout").onclick = () => zoomAt(1 / 1.4, center());
  document.getElementById("zfit").onclick = () => animateTo(1, 0, 0);

  // ---------- Selectie & detailpaneel ----------
  let targets = [];
  const clearSel = () => {
    document.querySelectorAll(".b.sel").forEach(n => n.classList.remove("sel", "pulse"));
    targets = []; drawMe();
  };
  const mark = ids => {
    clearSel();
    targets = ids.filter(id => boothById[id]);
    drawMe();
    for (const id of ids) if (els[id]) {
      els[id].classList.add("sel", "pulse");
      els[id].parentNode.appendChild(els[id]); // naar voren
    }
  };

  const esc = str => str.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const boothName = id => boothById[id]?.label || `Stand ${id}`;

  const exCard = (ex, showBooths) => {
    const q = encodeURIComponent(ex.name + " bedrijf");
    const booths = showBooths
      ? `<div style="margin:6px 0">${ex.booths.map(b => `<button class="boothlink" data-goto="${b}">${b === "EGP" ? "Ingang" : "Stand " + b}</button>`).join("")}</div>`
      : (ex.booths.length > 1 ? `<p style="font-size:13px;color:#6b7486;margin:2px 0">Ook op: ${ex.booths.map(b => `<button class="boothlink" data-goto="${b}">${b}</button>`).join("")}</p>` : "");
    return `<div class="ex">
      <h3>${esc(ex.name)} <span class="tag">${esc(ex.cat)}</span></h3>
      ${ex.desc ? `<p>${esc(ex.desc)}</p>` : `<p class="unknown">Nog geen omschrijving beschikbaar.</p>`}
      ${booths}
      <div class="links"><a href="https://www.google.com/search?q=${q}" target="_blank" rel="noopener">Meer info zoeken ↗</a></div>
    </div>`;
  };

  const openSheet = (html, hereBooth) => {
    const here = hereBooth
      ? `<button class="herebtn" data-here="${hereBooth}">📍 Ik sta hier</button>`
      : "";
    const info = me && targets.length && !(hereBooth && me.booth === hereBooth)
      ? `<p class="route-info">Volg de blauwe stippellijn vanaf jouw positie${me.booth ? ` (bij ${esc(boothName(me.booth))})` : ""}.</p>`
      : "";
    html = html.replace(/(<p class="sub">[\s\S]*?<\/p>)/, `$1${info}${here}`);
    sheetBody.innerHTML = html;
    sheet.hidden = false;
    sheet.scrollTop = 0;
    sheetBody.querySelectorAll("[data-goto]").forEach(btn => btn.onclick = () => selectBooth(btn.dataset.goto));
    sheetBody.querySelectorAll("[data-here]").forEach(btn => btn.onclick = () => {
      setMeAtBooth(btn.dataset.here);
      btn.textContent = "✓ Je locatie is ingesteld";
    });
  };
  const closeSheet = () => { sheet.hidden = true; clearSel(); history.replaceState(null, "", location.pathname); };
  document.getElementById("sheetClose").onclick = closeSheet;
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

  function selectBooth(id) {
    const b = boothById[id];
    if (!b) return;
    mark([id]);
    focusBooths([id]);
    history.replaceState(null, "", `#stand=${encodeURIComponent(id)}`);
    const list = (byBooth[id] || []).slice().sort((a, c) => a.name.localeCompare(c.name));
    const t = b.t || "booth";
    if (INFO[id]) return openSheet(`<h2>${INFO[id][0]}</h2><p class="sub">${INFO[id][1]}</p>`, id);
    if (t === "theater") return openSheet(`<h2>${esc(b.label)}</h2><p class="sub">Presentatiezaal – check het sessieprogramma van Cloud Expo voor de tijden.</p>`, id);
    const title = t === "booth" ? `Stand ${esc(id)}` : esc(b.label || id);
    const sub = list.length
      ? `${list.length} exposant${list.length > 1 ? "en" : ""}`
      : "Geen exposant bekend voor deze stand.";
    openSheet(`<h2>${title}</h2><p class="sub">${sub}</p>${list.map(ex => exCard(ex, false)).join("")}`, id);
  }

  function selectExhibitor(ex) {
    mark(ex.booths);
    focusBooths(ex.booths);
    openSheet(`<h2>${esc(ex.name)}</h2><p class="sub">${ex.booths.length > 1 ? "Staat op meerdere standen" : boothName(ex.booths[0])}</p>${exCard(ex, true)}`);
  }

  // ---------- Zoeken ----------
  let activeIdx = -1, current = [];
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const renderResults = () => {
    const q = norm(search.value.trim());
    if (!q) { results.hidden = true; return; }
    current = EXHIBITORS.filter(ex =>
      norm(ex.name).includes(q) || ex.booths.includes(q) || norm(ex.desc).includes(q) || norm(ex.cat).includes(q)
    ).sort((a, b) => (norm(b.name).startsWith(q) - norm(a.name).startsWith(q)) || a.name.localeCompare(b.name)).slice(0, 40);
    // Direct standnummer
    if (/^\d{3,4}$/.test(q) && boothById[q] && !current.length) current = [{ name: `Stand ${q}`, booths: [q], _booth: q }];
    results.innerHTML = current.length
      ? current.map((ex, i) => `<li data-i="${i}" class="${i === activeIdx ? "active" : ""}"><span>${esc(ex.name)}</span><span class="num">${ex.booths.join(", ")}</span></li>`).join("")
      : `<li style="cursor:default;color:#6b7486">Niets gevonden</li>`;
    results.hidden = false;
  };
  const pick = i => {
    const ex = current[i]; if (!ex) return;
    results.hidden = true; search.blur();
    ex._booth ? selectBooth(ex._booth) : selectExhibitor(ex);
  };
  search.addEventListener("input", () => { activeIdx = -1; renderResults(); });
  search.addEventListener("focus", renderResults);
  search.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { activeIdx = Math.min(current.length - 1, activeIdx + 1); renderResults(); e.preventDefault(); }
    if (e.key === "ArrowUp") { activeIdx = Math.max(0, activeIdx - 1); renderResults(); e.preventDefault(); }
    if (e.key === "Enter") pick(Math.max(0, activeIdx));
  });
  results.addEventListener("pointerdown", e => {
    const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); pick(+li.dataset.i); }
  });
  document.addEventListener("pointerdown", e => { if (!e.target.closest(".search")) results.hidden = true; });

  // ---------- Categoriefilter ----------
  const cats = ["Alles", ...[...new Set(EXHIBITORS.map(e => e.cat))].sort()];
  let activeCat = "Alles";
  const applyFilter = () => {
    filters.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c.dataset.cat === activeCat));
    vp.classList.toggle("dim", activeCat !== "Alles");
    for (const id in els) els[id].classList.remove("match");
    if (activeCat === "Alles") return;
    for (const ex of EXHIBITORS) if (ex.cat === activeCat) for (const b of ex.booths) els[b]?.classList.add("match");
  };
  filters.innerHTML = cats.map(c => `<button class="chip" data-cat="${c}">${c}</button>`).join("");
  filters.addEventListener("click", e => {
    const c = e.target.closest(".chip"); if (!c) return;
    activeCat = c.dataset.cat; applyFilter();
  });

  // ---------- Mijn locatie ----------
  const meBtn = document.getElementById("me");
  const banner = document.getElementById("mebanner");
  const clearBtn = document.getElementById("meClear");
  const KEY = "cloudexpo-me";
  let me = null, picking = false;
  try { me = JSON.parse(localStorage.getItem(KEY)); } catch (_) { me = null; }

  const centerOf = id => {
    const b = boothById[id];
    return b.shape === "circle" || !b.poly ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : { x: 160, y: 1000 };
  };

  function drawMe() {
    meLayer.innerHTML = "";
    meBtn.classList.toggle("set", !!me);
    if (!me) return;
    if (targets.length) {
      // lijn naar de dichtstbijzijnde stand van de selectie
      const pts = targets.map(centerOf);
      const t = pts.reduce((a, c) => Math.hypot(c.x - me.x, c.y - me.y) < Math.hypot(a.x - me.x, a.y - me.y) ? c : a);
      if (Math.hypot(t.x - me.x, t.y - me.y) > 25) el("line", { class: "route", x1: me.x, y1: me.y, x2: t.x, y2: t.y }, meLayer);
    }
    el("circle", { class: "me-ring", cx: me.x, cy: me.y, r: 14 }, meLayer);
    el("circle", { class: "me-dot", cx: me.x, cy: me.y, r: 8 }, meLayer);
    el("text", { class: "me-label", x: me.x, y: me.y - 16 }, meLayer).textContent = "Jij";
  }

  function setMe(pos) {
    me = pos;
    try { me ? localStorage.setItem(KEY, JSON.stringify(me)) : localStorage.removeItem(KEY); } catch (_) {}
    drawMe();
  }
  function setMeAtBooth(id) {
    const c = centerOf(id);
    // net naast de stand, in het gangpad eronder
    const b = boothById[id];
    setMe({ x: c.x, y: b.poly ? c.y : b.y + b.h + 10, booth: id });
  }

  function startPicking() {
    picking = true;
    document.body.classList.add("picking");
    banner.hidden = false;
    clearBtn.hidden = !me;
    if (me) {
      const r = svg.getBoundingClientRect();
      const p = toVB(r.left + r.width / 2, r.top + r.height / 2);
      const ns = Math.max(s, 2);
      animateTo(ns, p.x - me.x * ns, p.y - me.y * ns);
    }
  }
  function stopPicking() {
    picking = false;
    document.body.classList.remove("picking");
    banner.hidden = true;
  }
  meBtn.onclick = () => (picking ? stopPicking() : startPicking());
  document.getElementById("meCancel").onclick = stopPicking;
  clearBtn.onclick = () => { setMe(null); stopPicking(); };

  // ---------- Start ----------
  apply(); applyFilter();
  // #hier=412 → zet je locatie bij stand 412 (handig voor QR-codes)
  const h = location.hash.match(/hier=([^&]+)/);
  if (h && boothById[decodeURIComponent(h[1])]) setMeAtBooth(decodeURIComponent(h[1]));
  drawMe();
  const m = location.hash.match(/stand=([^&]+)/);
  if (m) selectBooth(decodeURIComponent(m[1]));
})();
