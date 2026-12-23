(function () {
  var pages = [
    ["index.html", "Home", "Home"],
    ["species.html", "Species", "Species"],
    ["scores.html", "Scores explained", "Scores"],     // short names fit the menu on one line on a phone
    ["venom-types.html", "Venom types", "Venom types"]
  ];
  var here = window.PAGE || (document.body && document.body.getAttribute("data-page"));
  var logo = '<svg viewBox="0 0 34 22" aria-hidden="true" fill="none" stroke-linecap="round"><path d="M3 15c4.5 0 4.5-9 9-9s4.5 9 9 9 4.5-9 9-9" stroke="var(--ink-2)" stroke-width="5.5"/><path d="M3 15c4.5 0 4.5-9 9-9s4.5 9 9 9 4.5-9 9-9" stroke="var(--accent)" stroke-width="5.5" stroke-dasharray="2.2 6.2" stroke-linecap="butt"/></svg>';
  var nav = pages.map(function (p) {
    return '<a href="' + p[0] + '"' + (p[0] === here ? ' aria-current="page"' : "") + '><span class="long">' + p[1] + '</span><span class="short">' + p[2] + "</span></a>";
  }).join("");
  function mount() {
  var head = document.createElement("div");
  head.innerHTML =
    '<header class="site-head"><div class="in">' +
    '<a class="brand" href="index.html">' + logo + "<span>Venomous Snakes Explained</span></a>" +
    '<nav class="nav" aria-label="Main">' + nav + "</nav>" +
    '<button type="button" class="seek" aria-label="Find a snake"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg><span>Find a snake</span></button>' +
    '<details class="bitten"><summary>Bitten?</summary><div class="panel">' +
    "<h3>Get to a hospital now</h3>" +
    "<p>Call your local emergency number, or get someone to drive you to the nearest hospital.</p>" +
    "<ul><li>Keep the person still and calm. Movement speeds up the spread of venom.</li>" +
    "<li>Take off rings, watches and tight clothing before swelling starts.</li>" +
    "<li>Do not cut, suck, apply ice or use a tourniquet.</li>" +
    "<li>Note the time of the bite. A photo of the snake helps, but do not try to catch it.</li></ul>" +
    '<p class="caption">This site explains venom. It cannot tell you how serious a bite is. Treat every bite as an emergency.</p>' +
    "</div></details></div></header>";
  var first = document.body.firstChild;
  while (head.firstChild) document.body.insertBefore(head.firstChild, first);
  var bitten = document.querySelector(".bitten");       // close on Escape or a click elsewhere
  document.addEventListener("click", function (e) { if (bitten.open && !bitten.contains(e.target)) bitten.open = false; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && bitten.open) { bitten.open = false; bitten.querySelector("summary").focus(); } });
  document.querySelector(".seek").addEventListener("click", seek);
  }
  function mountFoot() {
  var foot = document.createElement("footer");
  foot.className = "site-foot";
  foot.innerHTML = '<div class="in"><span>Venomous Snakes Explained. This site explains venom; it is not medical advice.</span><span>Scores are indicative, built from lab data and expert judgement. <a href="scores.html">How the scores work</a>.</span></div>';
  document.body.appendChild(foot);
  }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  if (document.readyState === "complete" || document.readyState === "interactive") mountFoot(); else document.addEventListener("DOMContentLoaded", mountFoot);

  // Shared tooltip
  var tip = null;
  window.showTip = function (html, x, y) {
    if (!tip) { tip = document.createElement("div"); tip.className = "tip"; tip.setAttribute("role", "status"); document.body.appendChild(tip); }
    tip.innerHTML = html;
    tip.classList.add("on");
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var left = Math.min(x + 14, window.innerWidth - w - 8);
    var top = y - h - 12 < 8 ? y + 16 : y - h - 12;
    tip.style.left = Math.max(8, left) + "px";
    tip.style.top = top + "px";
  };
  window.hideTip = function () { if (tip) tip.classList.remove("on"); };

  window.fmt = function (v, d) { return v == null ? "–" : Number(v).toFixed(d == null ? 1 : d); };
  window.slug = function (sci) { return "sp-" + sci.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".html"; };
  window.byName = function (sci) { return (window.SPECIES || []).find(function (s) { return s.sci === sci; }); };

  // Photos made by the build: "thumb" (square, small) and "card" (tile size). No photo returns null.
  window.photo = function (s, size) { return s && s.photo ? "photos/" + size + "/" + slug(s.sci).slice(3, -5) + ".webp" : null; };

  // Tag the photo you click so the browser grows it into the species page's photo.
  window.openFrom = function (img) {
    document.querySelectorAll("[data-vt]").forEach(function (o) { o.style.viewTransitionName = ""; delete o.dataset.vt; });
    if (img) { img.style.viewTransitionName = "snake-photo"; img.dataset.vt = "1"; }
  };
  window.addEventListener("pageshow", function (e) { if (e.persisted) openFrom(null); });

  // What a venom does, from the workbook's effects column
  window.fx = function (s) {
    var e = (s.effects || "").toLowerCase();
    return { N: /neuro/.test(e), H: /hemo|coag/.test(e), C: /cyto/.test(e), M: /myo/.test(e), K: /cardio/.test(e) };
  };
  // A small link to a snake, with its photo
  window.chip = function (s) {
    var p = photo(s, "thumb");
    return '<a class="chip" href="' + slug(s.sci) + '">' + (p ? '<img src="' + p + '" alt="" width="30" height="30" loading="lazy">' : "") + s.common + "</a>";
  };
  // Pages that don't start with the dataset load it the first time something needs it
  window.needData = function (cb) {
    if (window.SPECIES) return cb();
    var s = document.createElement("script"); s.src = "data.js"; s.onload = cb; document.head.appendChild(s);
  };

  // Find a snake, from any page. "/" opens it. Pages with their own search box use that instead.
  var box = null;
  function seek() {
    var own = document.getElementById("q");
    if (own) { own.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); own.focus({ preventScroll: true }); return; }
    needData(function () {
      if (!box) {
        box = document.createElement("dialog"); box.className = "finder"; box.setAttribute("aria-label", "Find a snake");
        box.innerHTML = '<div class="finder-top"><input type="search" placeholder="Type a name, e.g. cobra or Naja" aria-label="Snake name" aria-controls="finds" autocomplete="off" spellcheck="false"><button type="button">Close</button></div><ul id="finds"></ul>';
        document.body.appendChild(box);
        var inp = box.querySelector("input"), ul = box.querySelector("ul");
        var list = SPECIES.slice().sort(function (a, b) { return (b.comb > 0) - (a.comb > 0) || (b.comb > 0 ? b.comb - a.comb : 0) || a.common.localeCompare(b.common); });
        var show = function () {
          var w = inp.value.toLowerCase().trim().split(/\s+/);
          var hit = list.filter(function (s) { var n = (s.common + " " + s.sci + " " + (s.other || "")).toLowerCase(); return w.every(function (x) { return n.indexOf(x) >= 0; }); });
          ul.innerHTML = hit.map(function (s) { var p = photo(s, "thumb"); return '<li><a href="' + slug(s.sci) + '">' + (p ? '<img src="' + p + '" alt="" loading="lazy">' : '<span class="noimg"></span>') + "<span><b>" + s.common + "</b><i>" + s.sci + "</i></span></a></li>"; }).join("") || '<li class="none">No snake matches that. Try a shorter name, or part of the scientific name.</li>';
          ul.scrollTop = 0;
        };
        inp.addEventListener("input", show); show();
        box.querySelector("button").addEventListener("click", function () { box.close(); });
        box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
        box.addEventListener("keydown", function (e) {
          var a = [].slice.call(ul.querySelectorAll("a")), i = a.indexOf(document.activeElement);
          if (e.key === "ArrowDown" && a.length) { e.preventDefault(); a[Math.min(i + 1, a.length - 1)].focus(); }
          else if (e.key === "ArrowUp" && i >= 0) { e.preventDefault(); (i ? a[i - 1] : inp).focus(); }
          else if (e.key === "Enter" && document.activeElement === inp && a.length) { e.preventDefault(); a[0].click(); }
          e.stopPropagation();
        });
      }
      box.showModal(); box.querySelector("input").select();
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !document.querySelector("dialog[open]")) { e.preventDefault(); seek(); }
  });

  // Fetch a page while you hover its link, so it opens at once (browsers without support ignore this)
  if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
    var rules = document.createElement("script"); rules.type = "speculationrules";
    rules.textContent = '{"prefetch":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}';
    document.head.appendChild(rules);
  }

  // Turn a .pick group into a single choice with a pill that slides to the pressed button.
  window.pick = function (box, onPick) {
    var glide = document.createElement("span"); glide.className = "glide"; box.insertBefore(glide, box.firstChild);
    var btns = [].slice.call(box.querySelectorAll("button"));
    function move(still) {
      var b = btns.find(function (x) { return x.getAttribute("aria-pressed") === "true"; }); glide.style.opacity = b ? 1 : 0; if (!b) return;
      if (still) glide.style.transition = "none";
      glide.style.width = b.offsetWidth + "px"; glide.style.height = b.offsetHeight + "px";
      glide.style.transform = "translate(" + b.offsetLeft + "px," + b.offsetTop + "px)";
      if (still) { glide.offsetWidth; glide.style.transition = ""; }
    }
    function set(v, quiet) {
      btns.forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.v === v)); });
      move(quiet); if (!quiet) onPick(v);
    }
    btns.forEach(function (b) { b.addEventListener("click", function () { if (b.getAttribute("aria-pressed") !== "true") set(b.dataset.v); }); });
    new ResizeObserver(function () { move(true); }).observe(box);
    if (document.fonts) document.fonts.ready.then(function () { move(true); });
    return set;
  };
})();

// Species pages: left and right arrow keys step through species
document.addEventListener("keydown", function (e) {
  if (document.querySelector("dialog[open]") || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  var rel = e.key === "ArrowLeft" ? "prev" : e.key === "ArrowRight" ? "next" : null;
  var a = rel && document.querySelector('.pager a[rel="' + rel + '"]');
  if (a) location.href = a.href;
});
