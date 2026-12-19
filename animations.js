/* =========================================================
   Reusable animation helpers (no dependencies)
   Exposed on window.Anim so landing.js and future pages can share them.
   ========================================================= */
(function () {
  "use strict";

  const reducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Multiply durations by this; shortens everything for reduced-motion users. */
  const MOTION = reducedMotion ? 0.35 : 1;

  /** Random float in [min, max). */
  const rand = (min, max) => min + Math.random() * (max - min);

  /** Promise that resolves after `ms` milliseconds. */
  const wait = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms * MOTION));

  /** Next animation frame as a promise. */
  const nextFrame = () =>
    new Promise((resolve) => requestAnimationFrame(() => resolve()));

  /**
   * Web Animations API wrapper that returns a promise and keeps the end state.
   * Durations and delays are scaled for reduced motion.
   */
  function animate(el, keyframes, options = {}) {
    const anim = el.animate(keyframes, {
      fill: "forwards",
      ...options,
      duration: (options.duration ?? 600) * MOTION,
      delay: (options.delay ?? 0) * MOTION,
    });
    return anim.finished.then(() => anim);
  }

  /** Fade an element between two opacities. */
  function fade(el, from, to, options = {}) {
    return animate(el, [{ opacity: from }, { opacity: to }], {
      easing: "ease",
      ...options,
    });
  }

  /** Load and decode a list of image URLs so they paint instantly later. */
  function preloadImages(urls) {
    return Promise.all(
      urls.map((src) => {
        const img = new Image();
        img.src = src;
        return (img.decode ? img.decode() : Promise.resolve()).catch(() => {});
      }),
    );
  }

  /**
   * Typewriter: types `text` into `el` one character at a time.
   * Adds `is-typing` while running (solid caret), removes it when done.
   */
  async function typewriter(
    el,
    text,
    { speed = 65, jitter = 30, startDelay = 0 } = {},
  ) {
    el.textContent = "";
    el.classList.add("is-typing");
    await wait(startDelay);
    for (const char of text) {
      el.textContent += char;
      // Pause a touch longer after spaces and on the trailing dots
      const extra = char === " " ? 40 : char === "." ? 90 : 0;
      await wait(speed + extra + rand(-jitter / 2, jitter / 2));
    }
    el.classList.remove("is-typing");
  }

  /**
   * Run `handler` only the first time `el` is activated (click / Enter / Space).
   * Later clicks are ignored, so animations can never be triggered twice.
   */
  function onceActivated(el, handler) {
    let fired = false;
    el.addEventListener("click", (event) => {
      if (fired) return;
      fired = true;
      el.setAttribute("aria-disabled", "true");
      handler(event);
    });
  }

  window.Anim = {
    MOTION,
    reducedMotion,
    rand,
    wait,
    nextFrame,
    animate,
    fade,
    preloadImages,
    typewriter,
    onceActivated,
  };
})();
