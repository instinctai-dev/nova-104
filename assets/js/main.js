/* ============================================================
   NOVA 104 — the scroll film
   A sticky stage: a real video loop opens the film, then 240
   stills of the same clip are drawn to a canvas whose frame
   follows scroll position. Chapters, rail and counter are all
   driven from that one progress value.
   ============================================================ */
(() => {
  "use strict";

  const FRAME_COUNT = 240;
  const IMG_W = 848;
  const IMG_H = 478;
  const COVER_ABOVE = 1.15; // stage aspect above this fills the frame instead of banding

  const framePath = (i) => `assets/frames/f${String(i + 1).padStart(4, "0")}.webp`;

  const film = document.getElementById("film");
  const canvas = document.getElementById("filmCanvas");
  const ctx = canvas.getContext("2d", { alpha: true });
  const video = document.getElementById("filmVideo");
  const nav = document.getElementById("nav");
  const navCount = document.getElementById("navCount");
  const rail = document.getElementById("rail");
  const railFill = document.getElementById("railFill");
  const railItems = Array.from(rail.querySelectorAll("li"));
  const chapters = Array.from(document.querySelectorAll(".chapter"));
  const loadbar = document.getElementById("loadbar");
  const loadbarFill = loadbar.querySelector("i");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- preload frames ---- */
  const frames = new Array(FRAME_COUNT);
  let loaded = 0;
  let allReady = false;

  function noteLoaded() {
    loaded++;
    const pct = (loaded / FRAME_COUNT) * 100;
    loadbarFill.style.width = pct.toFixed(1) + "%";
    if (loaded >= FRAME_COUNT && !allReady) {
      allReady = true;
      loadbar.classList.add("is-done");
    }
  }

  for (let i = 0; i < FRAME_COUNT; i++) {
    const img = new Image();
    img.decoding = "async";
    img.src = framePath(i);
    frames[i] = img;
    if (img.decode) img.decode().then(noteLoaded).catch(noteLoaded);
    else img.onload = img.onerror = noteLoaded;
  }

  /* ---- geometry ---- */
  let dpr = 1, cw = 0, ch = 0, stageAspect = 1;

  function measure() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = film.querySelector(".film__sticky").getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    stageAspect = w / h;
    if (w === cw && h === ch) return false;
    cw = w; ch = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    return true;
  }

  /* ---- curves ---- */
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, t) => { t = clamp01(t); t = t * t * (3 - 2 * t); return a + (b - a) * t; };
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
  // a slow push-in while the single switch is in the air
  const ZOOM = [[0, 1], [0.3, 1.02], [0.44, 1.1], [0.56, 1.14], [0.7, 1.02], [1, 1]];

  /* ---- painting ---- */
  let lastFrame = -1, lastZoom = -1, lastW = -1, lastH = -1;

  function paint(p, force) {
    const idx = Math.min(FRAME_COUNT - 1, Math.max(0, Math.round(p * (FRAME_COUNT - 1))));
    const img = frames[idx];
    if (!img || !img.complete || !img.naturalWidth) return;
    const W = canvas.width, H = canvas.height;
    if (!W || !H) return;

    const z = curve(ZOOM, p);
    if (!force && idx === lastFrame && Math.abs(z - lastZoom) < 0.0004 && W === lastW && H === lastH) return;
    lastFrame = idx; lastZoom = z; lastW = W; lastH = H;

    const cover = false; // the frame is never cropped
    const base = cover
      ? Math.max(W / IMG_W, H / IMG_H)
      : Math.min(W / IMG_W, H / IMG_H);
    const s = base * z;
    const dw = IMG_W * s, dh = IMG_H * s;

    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }

  /* ---- scroll → progress ---- */
  let target = 0, cur = 0, activeChapter = -1;

  function readScroll() {
    const r = film.getBoundingClientRect();
    const span = r.height - window.innerHeight;
    target = span > 0 ? clamp01(-r.top / span) : 0;
    nav.classList.toggle("is-stuck", (window.scrollY || 0) > 40);
  }

  function setChapter(p) {
    let idx = 0;
    chapters.forEach((c, i) => {
      if (p >= parseFloat(c.dataset.start) - 0.006) idx = i;
    });

    if (idx !== activeChapter) {
      activeChapter = idx;
      chapters.forEach((c, i) => c.classList.toggle("is-on", i === idx));
      railItems.forEach((li, i) => li.classList.toggle("active", i === idx));
      navCount.textContent = String(idx).padStart(2, "0") + " / 05";
    }
    rail.style.setProperty("--p", p.toFixed(4));

    // video hands over to the scrubbed frames at the end of the hero chapter
    const hand = smooth(0, 1, (p - 0.095) / 0.05);
    video.style.opacity = String(1 - hand);
    canvas.style.opacity = String(hand);
  }

  /* ---- loop ---- */
  let prev = performance.now();
  function loop(t) {
    const dt = Math.min(0.05, (t - prev) / 1000);
    prev = t;
    const diff = target - cur;
    if (Math.abs(diff) > 0.00015) {
      cur += diff * (1 - Math.exp(-dt * 6.2)); // deliberately slow, so the film reads as deliberate
      paint(cur, false);
      setChapter(cur);
    } else if (diff !== 0) {
      cur = target;
      paint(cur, false);
      setChapter(cur);
    }
    requestAnimationFrame(loop);
  }

  /* ---- reveal ---- */
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      }
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.1 }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---- reserve form ---- */
  const form = document.getElementById("reserveForm");
  const msg = document.getElementById("formMsg");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = form.name.value.trim();
      const email = form.email.value.trim();
      const ok = name.length > 1 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
      msg.classList.toggle("is-error", !ok);
      if (!ok) {
        msg.textContent = "Add your name and a valid email address.";
        return;
      }
      try {
        localStorage.setItem("nova104:reserve", JSON.stringify({ name, email, at: new Date().toISOString() }));
      } catch (err) { /* private mode: still confirm on screen */ }
      msg.textContent = "Saved on this device. This build has no server yet, so nothing was sent.";
      form.reset();
    });
  }

  /* ---- boot ---- */
  if (reduced) {
    loadbar.classList.add("is-done");
    return;
  }

  measure();
  readScroll();
  cur = target;
  paint(cur, true);
  setChapter(cur);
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

  // keep the hero loop alive if the browser paused it
  const playVideo = () => { if (video && video.paused) video.play().catch(() => {}); };
  document.addEventListener("visibilitychange", playVideo);
  playVideo();

  /* ---- hooks for stills / recording ---- */
  window.__nova = {
    setProgress(p) {
      p = clamp01(p);
      const r = film.getBoundingClientRect();
      const top = window.scrollY + r.top;
      const span = r.height - window.innerHeight;
      window.scrollTo({ top: Math.round(top + p * span), behavior: "instant" });
      target = p; cur = p;
      paint(p, true);
      setChapter(p);
      readScroll();
      return p;
    },
    ready() { return allReady; },
    frames() { return loaded; }
  };
})();
