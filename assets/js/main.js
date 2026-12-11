/* ============================================================
   NOVA 75 — scroll-scrubbed sequence
   The 240 frames of the reference clip are drawn to a canvas and
   driven by scroll position, with a little easing so the motion
   reads as continuous rather than stepped.
   ============================================================ */
(() => {
  "use strict";

  const FRAME_COUNT = 240;
  const IMG_W = 720;
  const IMG_H = 406;
  const MAX_UPSCALE = 1.45; // cap on source pixels -> CSS pixels, keeps it sharp

  const framePath = (i) => `assets/frames/f${String(i + 1).padStart(4, "0")}.webp`;

  const section = document.getElementById("sequence");
  const stage = section.querySelector(".seq__stage");
  const view = document.getElementById("seqView");
  const canvas = document.getElementById("seqCanvas");
  const ctx = canvas.getContext("2d", { alpha: true });

  const railEl = document.getElementById("seqRail");
  const glowEl = section.querySelector(".seq__glow");
  const hintEl = document.getElementById("seqHint");
  const indexEl = document.getElementById("seqIndex");
  const nameEl = document.getElementById("seqName");
  const caps = Array.from(document.querySelectorAll(".cap"));
  const loader = document.getElementById("loader");
  const loaderBar = document.getElementById("loaderBar");
  const loaderPct = document.getElementById("loaderPct");
  const topbar = document.getElementById("topbar");
  const hero = document.getElementById("hero");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- stages: progress threshold, index label, name ---- */
  const STAGES = [
    { at: 0.0,  label: "Case" },
    { at: 0.09, label: "Lift" },
    { at: 0.21, label: "Switch" },
    { at: 0.44, label: "Field" },
    { at: 0.58, label: "Return" },
    { at: 0.78, label: "Lit" }
  ];

  /* ---- preload ---- */
  const frames = new Array(FRAME_COUNT);
  let loadedCount = 0;
  let allReady = false;

  function noteLoaded() {
    loadedCount++;
    const pct = Math.round((loadedCount / FRAME_COUNT) * 100);
    loaderBar.style.width = pct + "%";
    loaderPct.textContent = pct + "%";
    if (loadedCount >= FRAME_COUNT) {
      allReady = true;
      finishLoading();
    }
  }

  for (let i = 0; i < FRAME_COUNT; i++) {
    const img = new Image();
    img.decoding = "async";
    img.src = framePath(i);
    frames[i] = img;
    if (img.decode) {
      img.decode().then(noteLoaded).catch(noteLoaded);
    } else {
      img.onload = img.onerror = noteLoaded;
    }
  }

  let loaderDone = false;
  function finishLoading() {
    if (loaderDone) return;
    loaderDone = true;
    paint(cur, true);
    loader.classList.add("is-done");
    setTimeout(() => { loader.style.display = "none"; }, 900);
  }
  // never let the loader hold the page hostage
  setTimeout(finishLoading, 6000);

  /* ---- sizing ---- */
  let dpr = 1;
  let cw = 0;
  let ch = 0;

  function measure() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = view.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    if (w === cw && h === ch) return false;
    cw = w;
    ch = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    return true;
  }

  /* ---- curves ---- */
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, t) => {
    t = clamp01(t);
    t = t * t * (3 - 2 * t);
    return a + (b - a) * t;
  };
  function curve(points, x) {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      if (x <= points[i][0]) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        return smooth(y0, y1, (x - x0) / (x1 - x0 || 1));
      }
    }
    return points[points.length - 1][1];
  }

  // a gentle push-in while the single switch is in the air, then back out
  const ZOOM = [[0, 1], [0.08, 1.02], [0.24, 1.16], [0.42, 1.2], [0.58, 1.02], [1, 1]];
  const zoomAt = (p) => curve(ZOOM, p);

  /* ---- painting ---- */
  let lastFrameDrawn = -1;
  let lastZoom = -1;
  let lastW = -1;
  let lastH = -1;

  function paint(p, force) {
    const idx = Math.min(FRAME_COUNT - 1, Math.max(0, Math.round(p * (FRAME_COUNT - 1))));
    const img = frames[idx];
    if (!img || !img.complete || !img.naturalWidth) return;

    const W = canvas.width;
    const H = canvas.height;
    if (!W || !H) return;

    const z = zoomAt(p);
    if (!force && idx === lastFrameDrawn && Math.abs(z - lastZoom) < 0.0004 && W === lastW && H === lastH) return;

    lastFrameDrawn = idx;
    lastZoom = z;
    lastW = W;
    lastH = H;

    const base = Math.min(W / IMG_W, H / IMG_H, MAX_UPSCALE * dpr);
    const s = base * z;
    const dw = IMG_W * s;
    const dh = IMG_H * s;

    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  /* ---- scroll -> progress ---- */
  let target = 0;
  let cur = 0;
  let activeStage = -1;

  function readScroll() {
    const r = section.getBoundingClientRect();
    const vh = window.innerHeight;
    const span = r.height - vh;
    target = span > 0 ? clamp01(-r.top / span) : 0;

    // top bar + hero hand-off
    const y = window.scrollY || window.pageYOffset || 0;
    topbar.classList.toggle("is-stuck", y > 24);
    if (hero) {
      const out = clamp01(y / (vh * 0.85));
      hero.style.opacity = String(1 - out * 0.9);
      hero.style.transform = `translate3d(0, ${out * -40}px, 0)`;
    }
  }

  function updateUI(p) {
    railEl.style.transform = `scaleX(${p})`;

    let si = 0;
    for (let i = 0; i < STAGES.length; i++) if (p >= STAGES[i].at) si = i;
    if (si !== activeStage) {
      activeStage = si;
      indexEl.textContent = String(si + 1).padStart(2, "0");
      nameEl.textContent = STAGES[si].label;
      caps.forEach((c, i) => c.classList.toggle("is-on", i === si));
    }

    hintEl.style.opacity = p > 0.015 ? "0" : "1";
    glowEl.style.opacity = String(0.16 + 0.42 * curve([[0, 0.2], [0.42, 0.9], [0.62, 1], [0.85, 0.55], [1, 0.4]], p));
  }

  /* ---- loop ---- */
  let prevT = performance.now();
  function loop(t) {
    const dt = Math.min(0.05, (t - prevT) / 1000);
    prevT = t;

    const diff = target - cur;
    if (Math.abs(diff) > 0.0002) {
      // frame-rate independent damping
      cur += diff * (1 - Math.exp(-dt * 11));
      paint(cur, false);
      updateUI(cur);
    } else if (diff !== 0) {
      cur = target;
      paint(cur, false);
      updateUI(cur);
    }
    requestAnimationFrame(loop);
  }

  /* ---- reveal on scroll ---- */
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---- toast + copy link ---- */
  const toast = document.getElementById("toast");
  let toastTimer = 0;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-on"), 2400);
  }

  const copyBtn = document.getElementById("copyLink");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const url = location.href;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(url);
          showToast("Link copied");
          return;
        }
        throw new Error("no clipboard");
      } catch (err) {
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        let ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        showToast(ok ? "Link copied" : "Could not copy — select the address bar instead");
      }
    });
  }

  /* ---- boot ---- */
  if (reduced) {
    // static: show the assembled board, all captions visible via CSS
    finishLoading();
    paint(1, true);
    return;
  }

  measure();
  readScroll();
  cur = target;
  paint(cur, true);
  updateUI(cur);
  requestAnimationFrame(loop);

  let resizeTick = 0;
  const onResize = () => {
    cancelAnimationFrame(resizeTick);
    resizeTick = requestAnimationFrame(() => {
      if (measure()) paint(cur, true);
      readScroll();
    });
  };
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("orientationchange", onResize, { passive: true });
  window.addEventListener("scroll", readScroll, { passive: true });

  if ("ResizeObserver" in window) {
    new ResizeObserver(onResize).observe(view);
  }

  /* ---- hooks for stills / recording ---- */
  window.__nova = {
    setProgress(p) {
      p = clamp01(p);
      const r = section.getBoundingClientRect();
      const top = window.scrollY + r.top;
      const span = r.height - window.innerHeight;
      window.scrollTo({ top: Math.round(top + p * span), behavior: "instant" });
      target = p;
      cur = p;
      paint(p, true);
      updateUI(p);
      readScroll();
      return p;
    },
    ready() {
      return allReady;
    },
    frames: () => loadedCount
  };
})();
