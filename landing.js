/* =========================================================
   Landing: candlelight reveal
   1. Black screen. A lamp (CandleFront.png) appears bottom-left and follows
      the pointer / finger, lighting a soft circle of the tiled background.
   2. When that light reaches the centre candle (Candle.png), following stops,
      the lamp turns sideways (CandleSide.png) to touch the wick, and the
      candle catches (CandleLit.png).
   3. The candle's light expands from the centre until the whole screen is lit,
      revealing the website underneath. The candle then floats away and the
      overlay is removed, leaving the website.
   ========================================================= */
(function () {
  "use strict";

  const { MOTION, wait, animate, preloadImages, typewriter } = window.Anim;

  const ASSETS = [
    "images/bg2.png",
    "images/CandleFront.png",
    "images/Candle.png",
    "images/CandleSide.png",
    "images/CandleLit.png",
    "images/CaviYayImage.png",
    "images/CaviDance.png",
    "images/CaviMusic.png",
    "images/CaviTravel.png",
  ];

  /* Where things are inside each image, as fractions of the image's
     width/height (the PNGs are square canvases with transparent padding).
     Measured from the artwork; adjust here if the artwork changes. */
  const ART = {
    candle: {
      bounds: { x0: 0.423, y0: 0.2455, x1: 0.5555, y1: 0.858 }, // candle body + wick
      wick: { x: 0.458, y: 0.258 },                              // wick tip
    },
    candleLitFlame: { x: 0.461, y: 0.25 },
    lampFrontFlame: { x: 0.494, y: 0.335 },
    lampSideFlame: { x: 0.671, y: 0.41 },
  };

  const CONFIG = {
    // Light radius in px: scales with the smaller screen side
    radius: (w, h) => Math.min(240, Math.max(120, Math.min(w, h) * 0.17 + 40)),
    // The candle is "found" when the nearest part of it is this deep inside the light
    discoverAt: 0.55,
    // How quickly the lamp catches up with the pointer (per 60fps frame)
    follow: 0.32,
    // Where the lamp's flame sits relative to the pointer
    mouseOffset: { x: 22, y: 20 },
    touchOffset: { x: 0, y: -90 }, // above the finger, so it isn't hidden
    expandDuration: 2800,
  };

  const el = {
    landing: document.getElementById("landing"),
    hint: document.getElementById("landing-hint"),
    scene: document.getElementById("scene"),
    darkness: document.getElementById("darkness"),
    warmth: document.getElementById("warmth"),
    altar: document.getElementById("altar"),
    altarGlow: document.getElementById("altar-glow"),
    candleUnlit: document.getElementById("candle-unlit"),
    candleLit: document.getElementById("candle-lit"),
    lamp: document.getElementById("lamp"),
    lampFront: document.getElementById("lamp-front"),
    lampSide: document.getElementById("lamp-side"),
    portrait: document.getElementById("intro-portrait"),
  };

  /* ---------------------------------------------------------
     Small helpers
     --------------------------------------------------------- */

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  /** rAF tween: calls onUpdate(eased 0..1, raw 0..1) for `duration` ms. */
  function tween(duration, onUpdate, ease = easeInOut) {
    const total = Math.max(1, duration * MOTION);
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now) => {
        const t = clamp((now - start) / total, 0, 1);
        onUpdate(ease(t), t);
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  const viewport = () => ({ w: window.innerWidth, h: window.innerHeight });

  /** A point inside an element's box, given as fractions of its size. */
  function pointIn(element, frac) {
    const r = element.getBoundingClientRect();
    return { x: r.left + r.width * frac.x, y: r.top + r.height * frac.y };
  }

  /** The candle's actual on-screen box (not its transparent canvas). */
  function candleBox() {
    const r = el.altar.getBoundingClientRect();
    const b = ART.candle.bounds;
    return {
      left: r.left + r.width * b.x0,
      right: r.left + r.width * b.x1,
      top: r.top + r.height * b.y0,
      bottom: r.top + r.height * b.y1,
    };
  }

  /** Distance from a point to the nearest edge of a box (0 if inside). */
  function distanceToBox(p, box) {
    const dx = Math.max(box.left - p.x, 0, p.x - box.right);
    const dy = Math.max(box.top - p.y, 0, p.y - box.bottom);
    return Math.hypot(dx, dy);
  }

  /* ---------------------------------------------------------
     State
     --------------------------------------------------------- */

  const state = {
    phase: "exploring", // exploring -> lighting -> revealed
    radius: 0,          // base light radius
    intro: 0,           // 0..1 fade-in of the light on load
    target: { x: 0, y: 0 }, // where the lamp flame wants to be
    flame: { x: 0, y: 0 },  // where the lamp flame is
    light: { x: 0, y: 0, r: 0 }, // what is drawn
    flicker: true,
  };

  /* ---------------------------------------------------------
     Drawing
     --------------------------------------------------------- */

  function setLight(x, y, r) {
    state.light.x = x;
    state.light.y = y;
    state.light.r = r;
    // The warm tint stays a glow around the flame rather than washing the whole screen
    const { w, h } = viewport();
    const warmR = Math.min(r, Math.max(w, h) * 0.75);
    for (const [layer, radius] of [[el.darkness, r], [el.warmth, warmR]]) {
      layer.style.setProperty("--lx", `${x.toFixed(1)}px`);
      layer.style.setProperty("--ly", `${y.toFixed(1)}px`);
      layer.style.setProperty("--lr", `${Math.max(0, radius).toFixed(1)}px`);
    }
  }

  /** Place the lamp so that the given point of its image lands on (x, y). */
  function placeLamp(x, y, frac, rotate = 0) {
    const size = el.lamp.offsetWidth;
    const left = x - size * frac.x;
    const top = y - size * frac.y;
    el.lamp.style.transformOrigin = `${frac.x * 100}% ${frac.y * 100}%`;
    el.lamp.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) rotate(${rotate.toFixed(2)}deg)`;
  }

  /** Candle flames never burn perfectly still. */
  function flicker(time) {
    if (!state.flicker || MOTION < 1) return 1;
    const t = time / 1000;
    return 1 + 0.022 * Math.sin(t * 7.3) + 0.014 * Math.sin(t * 13.7 + 1.3) + 0.008 * Math.sin(t * 23.1 + 0.4);
  }

  /** How far to shift the candle's canvas so the candle body is centred. */
  function altarOffset() {
    const b = ART.candle.bounds;
    return {
      x: `${(-(b.x0 + b.x1) / 2 * 100).toFixed(2)}%`,
      y: `${(-(b.y0 + b.y1) / 2 * 100).toFixed(2)}%`,
    };
  }

  /** Centre the candle body itself (not its padded canvas) in the screen. */
  function layoutAltar() {
    el.altar.style.setProperty("--altar-dx", altarOffset().x);
    el.altar.style.setProperty("--altar-dy", altarOffset().y);
    el.altarGlow.style.left = `${ART.candleLitFlame.x * 100}%`;
    el.altarGlow.style.top = `${ART.candleLitFlame.y * 100}%`;
  }

  /* ---------------------------------------------------------
     Exploring: the lamp follows the pointer
     --------------------------------------------------------- */

  let lastTime = performance.now();

  function exploreFrame(now) {
    if (state.phase !== "exploring") return;
    const dt = Math.min(64, now - lastTime);
    lastTime = now;

    // Frame-rate independent smoothing: quick, but not jumpy
    const k = 1 - Math.pow(1 - CONFIG.follow, dt / 16.7);
    state.flame.x = lerp(state.flame.x, state.target.x, k);
    state.flame.y = lerp(state.flame.y, state.target.y, k);

    placeLamp(state.flame.x, state.flame.y, ART.lampFrontFlame);
    const r = state.radius * state.intro * flicker(now);
    setLight(state.flame.x, state.flame.y, r);

    // Found the candle?
    if (state.intro > 0.9 && distanceToBox(state.flame, candleBox()) < state.radius * CONFIG.discoverAt) {
      lightTheCandle();
      return;
    }
    requestAnimationFrame(exploreFrame);
  }

  function onPointer(event) {
    if (state.phase !== "exploring") return;
    const offset = event.pointerType === "touch" ? CONFIG.touchOffset : CONFIG.mouseOffset;
    state.target.x = event.clientX + offset.x;
    state.target.y = event.clientY + offset.y;
  }

  /* ---------------------------------------------------------
     Lighting the candle, then flooding the room with light
     --------------------------------------------------------- */

  async function lightTheCandle() {
    if (state.phase !== "exploring") return; // only ever once
    state.phase = "lighting";

    // The hint has done its job
    animate(el.hint, [{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: "ease-out" });

    const size = el.lamp.offsetWidth;
    const wick = pointIn(el.altar, ART.candle.wick);
    const startFlame = { ...state.flame };
    // The side-on lamp's flame meets the wick
    const endFlame = { x: wick.x - size * 0.01, y: wick.y + size * 0.03 };
    const r0 = state.radius;

    // 1) Glide to the candle while turning sideways (front -> side image)
    const turn = tween(900, (e, t) => {
      const fx = lerp(startFlame.x, endFlame.x, e);
      const fy = lerp(startFlame.y, endFlame.y, e);
      // Track a flame point that slides from the front image's flame to the
      // side image's flame in step with the crossfade below (200-700ms)
      const c = clamp((t * 900 - 200) / 500, 0, 1);
      const frac = {
        x: lerp(ART.lampFrontFlame.x, ART.lampSideFlame.x, c),
        y: lerp(ART.lampFrontFlame.y, ART.lampSideFlame.y, c),
      };
      // a small tilt while it turns, settling level against the wick
      placeLamp(fx, fy, frac, -12 * Math.sin(Math.PI * c));
      setLight(fx, fy, r0 * flicker(performance.now()));
    });
    animate(el.lampFront, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 200, easing: "ease-in-out" });
    animate(el.lampSide, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 200, easing: "ease-in-out" });
    await turn;

    // 2) A beat with the flame on the wick, then the candle catches
    await wait(280);
    const flame = pointIn(el.altar, ART.candleLitFlame);
    animate(el.candleLit, [{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
    animate(el.candleUnlit, [{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "ease-out" });
    animate(
      el.altarGlow,
      [
        { opacity: 0, transform: "translate(-50%, -50%) scale(0.2)" },
        { opacity: 1, transform: "translate(-50%, -50%) scale(1.15)", offset: 0.6 },
        { opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
      ],
      { duration: 900, easing: "ease-out" }
    ).then((anim) => {
      // Hand over to the CSS "breathing" glow
      el.altarGlow.style.opacity = "1";
      anim.cancel();
      el.altar.classList.add("is-lit");
    });

    // The light moves to the new flame and settles into a small warm circle
    const from = { ...state.light };
    const small = r0 * 0.85;
    await tween(600, (e) => {
      setLight(lerp(from.x, flame.x, e), lerp(from.y, flame.y, e), lerp(from.r, small, e));
    }, easeOut);

    // 3) The lamp is no longer needed
    animate(el.lamp, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "ease-in" });

    // 4) The light bursts outward until the whole screen is lit.
    //    The gradient is fully clear inside ~30% of its radius, so expand
    //    until the farthest corner is well inside that.
    await wait(200);
    const { w, h } = viewport();
    const farthest = Math.hypot(Math.max(flame.x, w - flame.x), Math.max(flame.y, h - flame.y));
    const rMax = farthest / 0.3;
    state.flicker = false;
    // Accelerating curve: a slow swell around the candle, then a rush outward.
    // The dark edge passes the corners a little after halfway; the rest of the
    // time clears the last soft shadow, so nothing pops at the end.
    await tween(CONFIG.expandDuration, (e) => {
      setLight(flame.x, flame.y, lerp(small, rMax, e));
    }, (t) => Math.pow(t, 2.3));

    // 5) Fully revealed: drop the darkness
    state.phase = "revealed";
    el.landing.classList.add("is-revealed");

    // 6) The candle floats up and off the screen, then the overlay goes
    await wait(500);
    await floatCandleAway();
    el.landing.classList.add("is-done");
    unlockPage();
  }

  /** Drift the lit candle up and out of view with a gentle sway. */
  function floatCandleAway() {
    const off = altarOffset();
    const base = `translate(${off.x}, ${off.y})`;
    const rise = el.altar.getBoundingClientRect().bottom + 40; // clear the top edge
    return animate(
      el.altar,
      [
        { transform: `${base} translateY(0px) rotate(0deg)`, opacity: 1 },
        { transform: `${base} translateY(${(-rise * 0.12).toFixed(0)}px) rotate(-3deg)`, opacity: 1, offset: 0.25 },
        { transform: `${base} translateY(${(-rise * 0.5).toFixed(0)}px) rotate(3deg)`, opacity: 1, offset: 0.6 },
        { transform: `${base} translateY(${(-rise).toFixed(0)}px) rotate(-2deg)`, opacity: 0.85 },
      ],
      { duration: 1800, easing: "cubic-bezier(0.45, 0, 0.7, 1)" }
    );
  }

  /* ---------------------------------------------------------
     After the landing: let the page scroll on to the sections below
     --------------------------------------------------------- */

  function unlockPage() {
    document.body.classList.remove("landing-active");
    document.body.classList.add("landing-done");
    document.dispatchEvent(new CustomEvent("landing:complete"));
  }

  /* ---------------------------------------------------------
     Intro portrait cartwheel (unchanged)
     --------------------------------------------------------- */

  async function cartwheelPortrait() {
    const portrait = el.portrait;
    const { w } = viewport();
    const rect = portrait.getBoundingClientRect();
    const leftExit = -rect.right - 24;
    const rightEntry = w - rect.left + 24;
    const outDuration = 1500;
    const pauseDuration = 200;
    const teleportDuration = 1;
    const fadeDuration = 1;
    const duration = outDuration * 2 + pauseDuration * 2 + teleportDuration + fadeDuration;
    const outEnd = outDuration / duration;
    const fadeEnd = (outDuration + fadeDuration) / duration;
    const teleportStart = (outDuration + fadeDuration + pauseDuration) / duration;
    const teleportEnd = (outDuration + fadeDuration + pauseDuration + teleportDuration) / duration;
    const returnStart = (outDuration + fadeDuration + pauseDuration + teleportDuration + pauseDuration) / duration;

    portrait.classList.add("is-cartwheeling");
    try {
      await animate(
        portrait,
        [
          { transform: "translateX(0px) rotate(0deg)", opacity: 1, offset: 0 },
          { transform: `translateX(${leftExit}px) rotate(-720deg)`, opacity: 1, offset: outEnd },
          { transform: `translateX(${leftExit}px) rotate(-720deg)`, opacity: 0, offset: fadeEnd },
          { transform: `translateX(${leftExit}px) rotate(-720deg)`, opacity: 0, offset: teleportStart },
          { transform: `translateX(${rightEntry}px) rotate(-720deg)`, opacity: 0, offset: teleportEnd },
          { transform: `translateX(${rightEntry}px) rotate(-720deg)`, opacity: 1, offset: returnStart },
          { transform: "translateX(0px) rotate(-1440deg)", opacity: 1, offset: 1 },
        ],
        { duration, easing: "linear" }
      );
    } finally {
      portrait.classList.remove("is-cartwheeling");
    }
  }

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */

  /** Coming back from another page to a section (e.g. index.html#characters)? */
  function arrivingAtSection() {
    if (!location.hash) return null;
    try {
      return document.querySelector(location.hash);
    } catch (e) {
      return null; // not a valid selector
    }
  }

  function init() {
    bindPortrait();

    // Returning from another page: skip the candle and go straight to the section
    const section = arrivingAtSection();
    if (section) {
      state.phase = "revealed";
      el.landing.classList.add("is-done");
      unlockPage();
      section.scrollIntoView({ block: "start" });
      return;
    }

    layoutAltar();

    const { w, h } = viewport();
    state.radius = CONFIG.radius(w, h);

    // The lamp starts in the bottom-left corner
    const start = { x: Math.max(70, w * 0.1), y: h * 0.86 };
    state.target = { ...start };
    state.flame = { ...start };
    placeLamp(start.x, start.y, ART.lampFrontFlame);
    setLight(start.x, start.y, 0);

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    window.addEventListener("resize", () => {
      const v = viewport();
      state.radius = CONFIG.radius(v.w, v.h);
      if (state.phase === "revealed") return;
      state.target.x = clamp(state.target.x, 0, v.w);
      state.target.y = clamp(state.target.y, 0, v.h);
    });

    // Wait (briefly) for the artwork, then let the lamp's light fade in
    const ready = preloadImages(ASSETS);
    Promise.race([ready, wait(1500)]).then(async () => {
      await wait(500);
      animate(el.lamp, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: "ease-out" });
      lastTime = performance.now();
      requestAnimationFrame(exploreFrame);
      // "find the candle..." types out in the top-left corner
      typewriter(el.hint, el.hint.dataset.text, { speed: 85, startDelay: 600 });
      await tween(1400, (e) => { state.intro = e; }, easeOut);
    });
  }

  function bindPortrait() {
    let portraitAnimating = false;
    el.portrait.addEventListener("click", async () => {
      if (portraitAnimating) return;
      portraitAnimating = true;
      try {
        await cartwheelPortrait();
      } finally {
        portraitAnimating = false;
      }
    });
  }

  init();
})();
