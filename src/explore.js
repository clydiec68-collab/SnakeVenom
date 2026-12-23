/* The explorer: filters shared by the home page and the species list, and the snake map.
   Every dot is one species. Dots glide when the question changes, part when you point at one, and spread out as you zoom. */
(function () {
  const num = v => typeof v === "number", clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const key = s => slug(s.sci).slice(3, -5);
  const FAMILIES = [["Elapidae", "Elapids"], ["Viperidae", "Vipers"], ["Colubridae", "Rear-fanged"]];
  const VENOMS = [["N", "Neurotoxic (nerves)"], ["H", "Haemotoxic (blood)"], ["C", "Cytotoxic (tissue)"], ["M", "Myotoxic (muscle)"]];
  window.snakeKey = key;
  window.byRank = (a, b) => (num(b.comb) - num(a.comb)) || (num(a.comb) ? b.comb - a.comb : 0) || a.common.localeCompare(b.common);

  // ------------------------------------------------------------------ address bar: a filtered view can be shared, and Back restores it
  window.urlState = {
    get: k => new URLSearchParams(location.search).get(k) || "",
    set(o) {
      const p = new URLSearchParams(location.search);
      for (const k in o) o[k] ? p.set(k, o[k]) : p.delete(k);
      const q = p.toString();
      try { history.replaceState(history.state, "", location.pathname + (q ? "?" + q : "") + location.hash); } catch (e) {}
    }
  };

  // ------------------------------------------------------------------ filters
  window.snakeFilters = function (box, onChange) {
    const zones = [...new Set(SPECIES.flatMap(s => s.zones))].sort((a, b) => a.localeCompare(b));
    const opts = (first, list) => `<option value="">${first}</option>` + list.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
    box.innerHTML =
      `<label class="field search"><span class="sr">Search by name</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg><input type="search" data-f="q" id="q" placeholder="Search, e.g. cobra or Naja" autocomplete="off" spellcheck="false"></label>` +
      `<div class="pick fams" role="group" aria-label="Family"><button type="button" data-v="" aria-pressed="true">All</button>${FAMILIES.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="false"><i class="mark ${v}"></i>${t}</button>`).join("")}</div>` +
      `<label class="field"><span class="sr">Where it lives</span><select data-f="region">${opts("Anywhere in the world", zones.map(z => [z, z]))}</select></label>` +
      `<label class="field"><span class="sr">What its venom does</span><select data-f="venom">${opts("Any venom type", VENOMS)}</select></label>` +
      `<button type="button" class="clear" hidden>Clear filters</button>`;
    const f = { q: "", family: "", region: "", venom: "" }, ctl = {}, clear = box.querySelector(".clear");
    box.querySelectorAll("[data-f]").forEach(e => { ctl[e.dataset.f] = e; e.addEventListener("input", () => { f[e.dataset.f] = e.value; changed(); }); });
    const setFam = pick(box.querySelector(".fams"), v => { f.family = v; changed(); });
    const test = s => (!f.family || s.family === f.family) && (!f.region || s.zones.includes(f.region)) && (!f.venom || fx(s)[f.venom]) &&
      (!f.q.trim() || f.q.toLowerCase().trim().split(/\s+/).every(w => (s.common + " " + s.sci + " " + (s.other || "")).toLowerCase().includes(w)));
    const active = () => !!(f.q.trim() || f.family || f.region || f.venom);
    function changed(first) { clear.hidden = !active(); for (const k of ["region", "venom"]) ctl[k].parentNode.classList.toggle("on", !!f[k]); if (!first) urlState.set(f); onChange(active() ? test : null, first); }
    clear.addEventListener("click", () => { for (const k in f) f[k] = ""; for (const k in ctl) ctl[k].value = ""; setFam("", true); changed(); ctl.q.focus(); });
    for (const k in f) { f[k] = urlState.get(k); if (ctl[k]) { ctl[k].value = f[k]; f[k] = ctl[k].value; } }
    if (!FAMILIES.some(x => x[0] === f.family)) f.family = "";
    setFam(f.family, true); changed(true);
    return { query: () => new URLSearchParams(Object.entries(f).filter(e => e[1])).toString(), input: ctl.q };
  };

  // ------------------------------------------------------------------ map
  const MODES = {
    people: { x: "vh", y: "hr", xr: [27, 94], yr: [13, 79], step: 10, xn: "Venom Hazard", yn: "Human Risk", xt: "Venom Hazard: more dangerous venom", yt: "Human Risk: more likely to bite and harm people",
      quads: [["Potent venom, often met", 1, 1], ["Potent venom, rarely met", 1, 0], ["Milder venom, often met", 0, 1], ["Lower on both", 0, 0]],
      names: ["Oxyuranus microlepidotus", "Echis carinatus", "Daboia russelii", "Bitis arietans", "Dendroaspis polylepis", "Pseudonaja textilis", "Agkistrodon contortrix", "Naja melanoleuca", "Ophiophagus hannah"] },
    venom: { x: "pot", y: "qty", xr: [-7, 107], yr: [-7, 107], step: 20, xn: "LD50 score", yn: "Yield score", xt: "LD50 score: more toxic venom", yt: "Venom yield score: more venom",
      quads: [["Lower on both", 0, 0]], lines: [40, 60, 80],
      names: ["Oxyuranus microlepidotus", "Daboia russelii", "Naja melanoleuca", "Bitis gabonica", "Crotalus adamanteus", "Aipysurus duboisii", "Agkistrodon contortrix"] }
  };
  const FACE = 96;                                            // photo size before scaling, so it stays sharp when it grows

  window.snakeMap = function (root, opt) {
    opt = opt || {};
    const small = !!opt.compact;
    root.classList.add("map");
    root.innerHTML = `<svg class="grid" aria-hidden="true"></svg><span class="ax y"></span><span class="ax x"></span><div class="dots" role="group" aria-label="Snakes on the map. Use the arrow keys to move between them."></div><div class="names" aria-hidden="true"></div><span class="val vx" aria-hidden="true"></span><span class="val vy" aria-hidden="true"></span>` +
      (small ? "" : `<p class="shelf-t"></p>`) +
      `<div class="zoom"><button type="button" data-z="out" aria-label="Zoom out"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button><button type="button" data-z="in" aria-label="Zoom in"><svg viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></svg></button><button type="button" data-z="all" class="all" hidden>Show all</button></div>`;
    const $ = q => root.querySelector(q), svg = $(".grid"), layer = $(".dots"), names = $(".names"), vx = $(".vx"), vy = $(".vy"), all = $(".all"), shelfT = $(".shelf-t");
    let mode = MODES[opt.mode] ? opt.mode : "people", M = MODES[mode], W = 0, H = 0, box = { l: 0, t: 0, w: 1, h: 1 }, D = 34;
    let sel = null, hov = null, match = null, running = false, last = 0, snap = false, gridKey = "";
    const view = { k: 1, x: .5, y: .5 }, to = { k: 1, x: .5, y: .5 };
    const meas = document.createElement("canvas").getContext("2d");

    const placed = s => num(s.vh) && num(s.hr);
    const dots = SPECIES.filter(s => !small || placed(s)).sort(byRank).map((s, i) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "dot " + s.family; b.tabIndex = -1;
      b.innerHTML = "<span></span>"; const src = photo(s, "thumb"); if (src) b.firstChild.style.backgroundImage = `url(${src})`;
      b.setAttribute("aria-label", s.common + (placed(s) ? `, Venom Hazard ${fmt(s.vh)}, Human Risk ${fmt(s.hr)}` : ", not enough data to place on the map"));
      const l = document.createElement("span"); l.textContent = s.common; layer.append(b); names.append(l);
      const d = { s, b, l, i, on: placed(s), u: .5, v: .5, tu: .5, tv: .5, ox: 0, oy: 0, tox: 0, toy: 0, z: 0, vz: 0, tz: 1, o: 0, to: 1, lx: 0, ly: 0, tlx: 0, tly: 0, lo: 0, tlo: 0, rate: 5 + (i * 7 % 11) * .45, wait: 0, px: 0, py: 0 };
      b.addEventListener("click", e => { e.stopPropagation(); choose(d); });
      b.addEventListener("focus", () => { if (b.matches(":focus-visible")) { hov = d; plan(); } });
      b.addEventListener("blur", () => { if (hov === d) { hov = null; plan(); } });
      return d;
    });
    const shelf = dots.filter(d => !d.on), live = dots.filter(d => d.on);
    const ok = d => !match || match(d.s);

    function measure() {
      W = root.clientWidth; H = root.clientHeight; if (W < 200 || H < 280) { W = 0; return; }      // not laid out yet
      const thin = W < 640;
      D = small ? clamp(W / 22, 26, 40) : clamp(Math.sqrt(W * H / 78) * .42, 24, 44);
      const sd = thin ? 28 : 38, per = Math.max(1, Math.floor((W - 32) / (sd + 6))), rows = shelf.length ? Math.ceil(shelf.length / per) : 0, sh = rows ? rows * (sd + 6) + (thin ? 50 : 42) : 0;
      box = { l: thin ? 34 : 50, t: small ? 62 : thin ? 72 : 70 }; box.w = W - box.l - (thin ? 14 : 26); box.h = H - box.t - sh - (thin ? 62 : 66);
      shelf.forEach((d, i) => { d.sx = 20 + sd / 2 + (i % per) * (sd + 6); d.sy = H - 14 - sd / 2 - (rows - 1 - Math.floor(i / per)) * (sd + 6); d.size = sd; });
      if (shelfT) { shelfT.style.top = H - sh + 4 + "px"; }
      root.style.setProperty("--shelf", sh + "px"); root.style.setProperty("--foot", H - box.t - box.h + "px");
      gridKey = ""; plan(); draw();
    }
    const px = (u, w) => box.l + ((u - w.x) * w.k + .5) * box.w, py = (v, w) => box.t + ((1 - v - w.y) * w.k + .5) * box.h;
    const nx = v => (v - M.xr[0]) / (M.xr[1] - M.xr[0]), ny = v => (v - M.yr[0]) / (M.yr[1] - M.yr[0]);
    function fix(w) { w.k = clamp(w.k, 1, 7); const h = .5 / w.k; w.x = clamp(w.x, h, 1 - h); w.y = clamp(w.y, h, 1 - h); }

    /* Work out where everything should end up: sizes, gentle nudges so no snake hides another, and which names fit. */
    function plan() {
      if (!W) return;
      const grow = Math.pow(to.k, .55), act = [];
      dots.forEach(d => {
        const yes = ok(d), hot = d === hov, main = d === sel;
        const base = d.on ? D * grow : d.size, size = main ? Math.max(base * 1.75, small ? 54 : 58) * (d.on ? 1 : .85) : hot ? Math.max(base * 1.6, 50) : yes ? (match ? base * 1.12 : base) : base * .42;
        d.tz = size / FACE; d.to = yes || main || hot ? 1 : .38; d.r = size / 2; d.tox = d.toy = 0; d.show = true;
        if (d.on) { d.X = px(d.tu, to); d.Y = py(d.tv, to); d.show = d.X > box.l + 2 && d.X < box.l + box.w + 6 && d.Y > box.t - 6 && d.Y < box.t + box.h + 6; } else { d.X = d.sx; d.Y = d.sy; }
        d.z_ = hot ? 5 : main ? 4 : yes ? 2 : 1;
        if (d.on && d.show && (yes || main || hot)) act.push(d);
      });
      for (let n = 0; n < 22; n++) for (let i = 0; i < act.length; i++) {
        const a = act[i];
        if (n) { a.tox *= .985; a.toy *= .985; }
        for (let j = i + 1; j < act.length; j++) {
          const b = act[j]; let dx = b.X + b.tox - a.X - a.tox, dy = b.Y + b.toy - a.Y - a.toy; const need = a.r + b.r + 1.5;
          if (Math.abs(dx) >= need || Math.abs(dy) >= need) continue;
          let q = Math.hypot(dx, dy); if (q >= need) continue;
          if (q < .5) { const t = (i * 2.4 + j) % 6.28; dx = Math.cos(t); dy = Math.sin(t); q = 1; }
          const fa = a === hov || (a === sel && b !== hov), fb = b === hov || (b === sel && a !== hov), p = (need - q) * .55 / q;
          if (!fa) { a.tox -= dx * p * (fb ? 1 : .5); a.toy -= dy * p * (fb ? 1 : .5); }
          if (!fb) { b.tox += dx * p * (fa ? 1 : .5); b.toy += dy * p * (fa ? 1 : .5); }
        }
      }
      act.forEach(d => { if (d === hov || d === sel) return; const q = Math.hypot(d.tox, d.toy), m = hov || sel ? D * grow * 1.5 : D * .8; if (q > m) { d.tox *= m / q; d.toy *= m / q; } });

      // names: the snake you are on, then landmarks, then as many others as fit once you zoom or filter
      const thin = W < 640, fs = thin ? 13 : 14; meas.font = `600 ${fs}px Onest, sans-serif`;
      const taken = [], blocks = act.map(d => ({ d, x: d.X + d.tox, y: d.Y + d.toy, r: d.r }));
      const hits = act.length, wide = to.k > 1.5 || (match && hits <= 24) || small;
      const order = [hov, sel].concat(wide ? act.slice().sort((a, b) => a.i - b.i) : match ? [] : M.names.map(n => live.find(d => d.s.sci === n)));
      (M.lines || []).forEach(v => { const a = Math.max(0, 2 * v - 100); taken.push({ x: px(nx(a), to) + 60, y: py(ny(2 * v - a), to) - 14, w: 124, h: 20 }); });
      const done = new Set(); dots.forEach(d => { d.tlo = 0; d.l.className = ""; });
      order.forEach(d => {
        if (!d || done.has(d) || (d.on && !d.show)) return; done.add(d);
        const force = d === hov || d === sel, w = meas.measureText(d.s.common).width + (force ? 26 : 6), h = force ? 28 : 20, cx = d.X + d.tox, cy = d.Y + d.toy, g = d.r + 4;
        const spots = [[0, g + h / 2], [0, -g - h / 2], [g + w / 2, 0], [-g - w / 2, 0]]; let best = null;
        for (const [ax, ay] of spots) {
          const bx = clamp(cx + ax, (d.on ? box.l : 6) + w / 2, W - 6 - w / 2), by = clamp(cy + ay, (d.on ? box.t - 12 : 6) + h / 2, (d.on ? box.t + box.h + 2 : H - 4) - h / 2); let cost = Math.abs(bx - cx - ax) * (ay ? .02 : 3) + Math.abs(by - cy - ay) * 3;
          for (const t of taken) if (Math.abs(t.x - bx) < (t.w + w) / 2 && Math.abs(t.y - by) < (t.h + h) / 2) cost += 60;
          for (const c of blocks) { if (c.d === d) continue; const ddx = Math.max(Math.abs(c.x - bx) - w / 2, 0), ddy = Math.max(Math.abs(c.y - by) - h / 2, 0); if (ddx * ddx + ddy * ddy < c.r * c.r * .8) cost += 8; }
          if (!best || cost < best.cost) best = { cost, x: bx, y: by };
          if (!cost) break;
        }
        if (!force && best.cost > 1) return;
        taken.push({ x: best.x, y: best.y, w, h });
        const fresh = d.lo < .05; d.tlx = best.x - cx; d.tly = best.y - cy; if (fresh) { d.lx = d.tlx; d.ly = d.tly; }
        d.tlo = 1; d.l.className = force ? "pill" : "";
      });
      all.hidden = to.k < 1.02; root.classList.toggle("zoomed", to.k > 1.02);
      go();
    }

    function go() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
    function tick(t) {
      const dt = clamp((t - last) / 1000, .001, .04); last = t; let busy = false;
      const calm = still.matches, e = r => calm ? 1 : 1 - Math.exp(-dt * r), near = (a, b, q) => { if (Math.abs(a - b) > q) busy = true; };
      const vr = snap ? 1 : e(9);
      for (const k of ["k", "x", "y"]) { view[k] += (to[k] - view[k]) * vr; if (Math.abs(to[k] - view[k]) < .0004) view[k] = to[k]; else busy = true; }
      dots.forEach(d => {
        if (d.wait > 0 && !calm) { d.wait -= dt; busy = true; } else { const r = e(d.rate); d.u += (d.tu - d.u) * r; d.v += (d.tv - d.v) * r; near(d.u, d.tu, .0006); near(d.v, d.tv, .0006); }
        const q = e(12); d.ox += (d.tox - d.ox) * q; d.oy += (d.toy - d.oy) * q; near(d.ox, d.tox, .15); near(d.oy, d.toy, .15);
        if (calm) d.z = d.tz; else { d.vz += ((d.tz - d.z) * 210 - d.vz * 21) * dt; d.z += d.vz * dt; near(d.z, d.tz, .002); near(d.vz, 0, .02); }
        const o = d.show ? d.to : 0; d.o += (o - d.o) * q; near(d.o, o, .01);
        d.lx += (d.tlx - d.lx) * q; d.ly += (d.tly - d.ly) * q; const lo = away(d) ? 0 : d.tlo; d.lo += (lo - d.lo) * q; near(d.lo, lo, .01); near(d.lx, d.tlx, .3); near(d.ly, d.tly, .3);
      });
      draw(); if (busy) requestAnimationFrame(tick); else running = false;
    }
    const away = d => d.on && Math.abs(d.u - d.tu) + Math.abs(d.v - d.tv) > .05;      // still gliding: no name or reading yet
    function draw() {
      if (!W) return;
      dots.forEach(d => {
        d.px = (d.on ? px(d.u, view) : d.sx) + d.ox; d.py = (d.on ? py(d.v, view) : d.sy) + d.oy;
        d.b.style.transform = `translate(${d.px.toFixed(1)}px,${d.py.toFixed(1)}px) scale(${Math.max(d.z, .01).toFixed(4)})`;
        d.b.style.opacity = d.o.toFixed(2); if (d.zi !== d.z_) d.b.style.zIndex = d.zi = d.z_;
        d.l.style.opacity = d.lo.toFixed(2); if (d.lo > .01) d.l.style.transform = `translate(${(d.px + d.lx).toFixed(1)}px,${(d.py + d.ly).toFixed(1)}px) translate(-50%,-50%)`;
      });
      const k = [view.k.toFixed(3), view.x.toFixed(4), view.y.toFixed(4), W, H, mode].join(); if (k !== gridKey) { gridKey = k; grid(); }
      const g = hov || sel, guide = svg.lastChild;
      if (g && g.on && g.show && guide && !away(g)) {
        const x = px(g.u, view), y = py(g.v, view), b = box.t + box.h;
        guide.setAttribute("d", `M${box.l} ${y}H${x}V${b}`); guide.style.opacity = 1;
        vx.style.transform = `translate(${x}px,${b + 15}px) translate(-50%,-50%)`; vy.style.transform = `translate(3px,${y}px) translate(0,-50%)`;
        if (vx.dataset.v !== mode + g.i) { vx.dataset.v = mode + g.i; vx.textContent = fmt(g.s[M.x]); vy.textContent = fmt(g.s[M.y]); }
        vx.style.opacity = vy.style.opacity = 1;
      } else { if (guide) guide.style.opacity = 0; vx.style.opacity = vy.style.opacity = 0; }
    }
    function grid() {
      const b = box.t + box.h, r = box.l + box.w; let h = `<defs><clipPath id="${opt.id || "m"}-c"><rect x="${box.l}" y="${box.t}" width="${box.w}" height="${box.h}"/></clipPath></defs>`;
      const step = view.k > 3.4 ? M.step / 5 : view.k > 1.7 ? M.step / 2 : M.step;
      for (let v = Math.max(0, Math.ceil(M.xr[0] / step) * step); v <= Math.min(100, M.xr[1]); v += step) { const x = px(nx(v), view); if (x >= box.l && x <= r) h += `<path class="g" d="M${x} ${box.t}V${b}"/><text x="${x}" y="${b + 20}" text-anchor="middle">${v}</text>`; }
      for (let v = Math.max(0, Math.ceil(M.yr[0] / step) * step); v <= Math.min(100, M.yr[1]); v += step) { const y = py(ny(v), view); if (y >= box.t && y <= b) h += `<path class="g" d="M${box.l} ${y}H${r}"/><text x="${box.l - 9}" y="${y + 5}" text-anchor="end">${v}</text>`; }
      if (!small) M.quads.forEach(([t, qx, qy]) => { h += `<text class="q" opacity="${clamp(1.6 - view.k, 0, 1)}" x="${qx ? r - 8 : box.l + 10}" y="${qy ? box.t + 18 : b - 11}" text-anchor="${qx ? "end" : "start"}">${t}</text>`; });
      (M.lines || []).forEach(v => {
        const a = Math.max(0, 2 * v - 100), c = Math.min(100, 2 * v), x1 = px(nx(a), view), y1 = py(ny(2 * v - a), view), x2 = px(nx(c), view), y2 = py(ny(2 * v - c), view);
        h += `<g clip-path="url(#${opt.id || "m"}-c)"><path class="c" d="M${x1} ${y1}L${x2} ${y2}"/><text class="q" x="${x1 + 2}" y="${y1 - 9}">Venom Hazard ${v}</text></g>`;
      });
      svg.innerHTML = h + `<path class="guide"/>`;
      $(".ax.x").textContent = M.xt; $(".ax.y").textContent = M.yt;
    }

    function choose(d, quiet) {
      if (!d) return;
      if (opt.open) { if (d !== sel) opt.open(d); return; }
      sel = d; dots.forEach(o => { o.b.tabIndex = o === d ? 0 : -1; o.b.setAttribute("aria-pressed", o === d); });
      if (d.on && to.k > 1) { const x = px(d.tu, to), y = py(d.tv, to), m = 50; if (x < box.l + m || x > box.l + box.w - m || y < box.t + m || y > box.t + box.h - m) { to.x = d.tu; to.y = 1 - d.tv; fix(to); } }
      if (!quiet && opt.onSelect) opt.onSelect(d.s);
      plan();
    }
    function setMode(m) { mode = m; M = MODES[m]; live.forEach(d => { d.tu = nx(d.s[M.x]); d.tv = ny(d.s[M.y]); }); gridKey = ""; }
    function zoom(f, cx, cy) {                                // keep the point under the cursor still
      const k = clamp(to.k * f, 1, 7), a = (cx - box.l) / box.w - .5, b = (cy - box.t) / box.h - .5;
      to.x += a / to.k - a / k; to.y += b / to.k - b / k; to.k = k; fix(to); plan();
    }

    // ---- pointing, dragging, pinching
    const at = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function nearest(x, y, reach) { let b = null, q = 1e9; dots.forEach(d => { if (!d.show || (!ok(d) && d !== sel)) return; const h = Math.hypot(d.px - d.ox * .5 - x, d.py - d.oy * .5 - y) - d.r * .6; if (h < q) { q = h; b = d; } }); return q < reach ? b : null; }
    const down = new Map(); let start = null, moved = false, pinch = 0;
    root.addEventListener("pointerdown", e => {
      if (e.target.closest(".zoom") || e.button) return;
      down.set(e.pointerId, at(e)); moved = false; start = { p: at(e), x: to.x, y: to.y };
      if (down.size === 2) { const [a, b] = [...down.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = true; }
    });
    root.addEventListener("pointermove", e => {
      const p = at(e);
      if (down.has(e.pointerId)) {
        down.set(e.pointerId, p);
        if (down.size === 2) { const [a, b] = [...down.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); snap = true; zoom(q / (pinch || q), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = q; return; }
        if (Math.hypot(p[0] - start.p[0], p[1] - start.p[1]) > 5 && !moved && to.k > 1) { moved = true; root.setPointerCapture(e.pointerId); root.classList.add("drag"); }
        if (moved && to.k > 1) { snap = true; hov = null; to.x = start.x - (p[0] - start.p[0]) / box.w / to.k; to.y = start.y - (p[1] - start.p[1]) / box.h / to.k; fix(to); plan(); return; }
      }
      if (e.target.closest && e.target.closest(".zoom")) { if (hov) { hov = null; plan(); } return; }
      const h = nearest(p[0], p[1], 24); root.style.cursor = h ? "pointer" : to.k > 1 ? "grab" : "";
      if (h !== hov) { hov = h; plan(); }
    });
    const up = e => { if (!down.delete(e.pointerId)) return; root.classList.remove("drag"); snap = false; if (e.type === "pointerup" && !moved && !down.size) { const p = at(e), d = e.pointerType === "touch" && hov ? hov : nearest(p[0], p[1], 26); if (e.pointerType === "touch") hov = null; if (d) choose(d); else plan(); } else if (e.type === "pointercancel") { hov = null; plan(); } };
    root.addEventListener("pointerup", up); root.addEventListener("pointercancel", up);
    root.addEventListener("pointerleave", () => { if (hov && !down.size) { hov = null; plan(); } });
    root.addEventListener("dblclick", e => { if (!e.target.closest(".zoom")) { const p = at(e); zoom(2, p[0], p[1]); } });
    root.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const p = at(e); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .01)), p[0], p[1]); }, { passive: false });
    $(".zoom").addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return; const z = b.dataset.z;
      if (z === "all") { to.k = 1; fix(to); plan(); $("[data-z=in]").focus({ preventScroll: true }); }
      else { const on = sel && sel.on && sel.show; zoom(z === "in" ? 1.7 : 1 / 1.7, on ? px(sel.tu, to) : box.l + box.w / 2, on ? py(sel.tv, to) : box.t + box.h / 2); }
    });
    layer.addEventListener("keydown", e => {
      const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!v) return;
      const c = dots.find(d => d.b === document.activeElement); if (!c) return; e.preventDefault(); e.stopPropagation();
      let b = null, q = 1e9; dots.forEach(d => { if (d === c || !ok(d) || !d.show) return; const dx = d.X - c.X, dy = d.Y - c.Y, f = dx * v[0] + dy * v[1], s = Math.abs(dx * v[1]) + Math.abs(dy * v[0]); if (f > 1 && f + s * 2 < q) { q = f + s * 2; b = d; } });
      if (b) { if (!opt.open) choose(b); else { c.b.tabIndex = -1; b.b.tabIndex = 0; } b.b.focus({ preventScroll: true }); }
    });

    setMode(mode);
    if (shelfT) shelfT.textContent = `${shelf.length} snakes can’t be placed yet: we have no venom yield figure for them`;
    const find = k => dots.find(d => key(d.s) === k || d.s.sci === k);
    if (opt.intro && !still.matches) live.forEach((d, i) => { const t = i / (live.length - 1); d.u = .03 + t * .94; d.v = .5 + Math.sin(t * 15) * .3 * (1 - t * .45); d.wait = .45 + t * .5; });
    else dots.forEach(d => { d.u = d.tu; d.v = d.tv; });
    if (opt.focus) { sel = find(opt.focus); if (sel) { sel.b.tabIndex = 0; to.k = view.k = 2.6; to.x = sel.tu; to.y = 1 - sel.tv; fix(to); view.x = to.x; view.y = to.y; } }
    new ResizeObserver(measure).observe(root);
    if (document.fonts) document.fonts.ready.then(plan);
    return {
      select(k, o) { choose(find(k), o && o.quiet); }, mode(m) { if (m !== mode) { setMode(m); plan(); } }, current: () => sel && sel.s,
      filter(fn) { match = fn; plan(); },
      near(s, n) { const a = find(s.sci); return a.on ? live.filter(d => d !== a).map(d => [Math.hypot(d.tu - a.tu, d.tv - a.tv), d.s]).sort((p, q) => p[0] - q[0]).slice(0, n).map(p => p[1]) : []; }
    };
  };

  // Species pages: a small map zoomed in on this snake, built when it scrolls near
  const spot = document.querySelector("[data-near]");
  if (spot) new IntersectionObserver((en, ob) => {
    if (!en.some(x => x.isIntersecting)) return; ob.disconnect();
    needData(() => snakeMap(spot, { compact: true, id: "near", focus: spot.dataset.near, open: d => { location.href = slug(d.s.sci); } }));
  }, { rootMargin: "500px" }).observe(spot);
})();
