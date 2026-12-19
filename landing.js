/* =========================================================
   Landing sequence: Slide 1 (2026) -> Slide 2 (2008) -> Slide 3 (intro)
   ========================================================= */
(function () {
  "use strict";

  const {
    rand,
    wait,
    nextFrame,
    animate,
    fade,
    preloadImages,
    typewriter,
    onceActivated,
  } = window.Anim;

  const ASSETS = {
    bg2026: "images/defaultBG2026.jpg",
    speaker: "images/JBLSpeaker.png",
    bg2008: "images/defaultBG2008.png",
    cdPlayer: "images/CDPlayer.png",
    cd: "images/CDImage.png",
    portrait: "images/CaviYayImage.png",
  };

  const el = {
    slide1: document.getElementById("slide-1"),
    slide2: document.getElementById("slide-2"),
    slide3: document.getElementById("slide-3"),
    typewriter: document.getElementById("typewriter"),
    speaker: document.getElementById("speaker"),
    speakerCover: document.getElementById("speaker-cover"),
    cdPlayer: document.getElementById("cdplayer"),
    cdRain: document.getElementById("cd-rain"),
    portrait: document.getElementById("intro-portrait"),
  };

  const viewport = () => ({ w: window.innerWidth, h: window.innerHeight });

  /* ---------------------------------------------------------
     Slide switching
     --------------------------------------------------------- */

  /** Put `slide` underneath the current one, ready to be revealed. */
  function prepareSlide(slide) {
    slide.hidden = false;
    slide.classList.remove("is-active");
  }

  /** Make `slide` the only visible slide. */
  function activateSlide(slide, previous) {
    slide.hidden = false;
    slide.classList.add("is-active");
    if (previous) {
      previous.classList.remove("is-active");
      previous.hidden = true;
      previous.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    }
  }

  /* ---------------------------------------------------------
     Slide 1 -> 2: the speaker swallows the screen
     --------------------------------------------------------- */

  async function speakerTransition() {
    const speaker = el.speaker;
    speaker.classList.add("is-engaged");

    const { w, h } = viewport();
    const rect = speaker.getBoundingClientRect();

    // Move the speaker's centre to the screen's centre while it grows
    const dx = w / 2 - (rect.left + rect.width / 2);
    const dy = h / 2 - (rect.top + rect.height / 2);

    // The speaker body is roughly 40% of the image's width tall, so its
    // inscribed circle has a radius of ~0.2 * width. Scale until that
    // circle is bigger than the screen's half-diagonal (it is spinning).
    const halfDiagonal = Math.hypot(w, h) / 2;
    const scale = (halfDiagonal / (rect.width * 0.2)) * 1.25;

    const base = "translate(-50%, -50%)";
    const duration = 2200;

    // Spin + grow, both accelerating (ease-in), so it "pulls you in"
    const grow = animate(
      speaker,
      [
        { transform: `${base} translate(0px, 0px) rotate(0deg) scale(1)` },
        {
          transform: `${base} translate(${dx}px, ${dy}px) rotate(1080deg) scale(${scale})`,
        },
      ],
      { duration, easing: "cubic-bezier(0.55, 0, 0.9, 0.3)" },
    );

    // Seal any remaining gaps with the speaker's own near-black during the last stretch
    const seal = animate(
      el.speakerCover,
      [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: 0.7 },
        { opacity: 1, offset: 1 },
      ],
      { duration, easing: "linear" },
    );

    // Slide 2 waits underneath, slightly zoomed so it can settle into place
    prepareSlide(el.slide2);
    el.slide2.style.transform = "scale(1.12)";

    await Promise.all([grow, seal]);

    // Dark -> 2008: fade slide 1 out while slide 2 eases back to normal size
    await Promise.all([
      fade(el.slide1, 1, 0, { duration: 900, easing: "ease-in-out" }),
      animate(
        el.slide2,
        [{ transform: "scale(1.12)" }, { transform: "scale(1)" }],
        {
          duration: 1300,
          easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
        },
      ),
    ]);

    el.slide2.style.transform = "";
    activateSlide(el.slide2, el.slide1);
  }

  /* ---------------------------------------------------------
     Slide 2 -> 3: CD cascade
     --------------------------------------------------------- */

  /** Create one falling CD image. */
  function createCd(size) {
    const img = document.createElement("img");
    img.className = "cd";
    img.src = ASSETS.cd;
    img.alt = "";
    img.draggable = false;
    img.style.width = `${size}px`;
    el.cdRain.appendChild(img);
    return img;
  }

  /**
   * Build the list of CDs that will come to rest on screen.
   * They sit on a tight grid (with jitter) so overlapping discs leave no gaps,
   * ordered roughly bottom row first so the pile rises up the screen.
   */
  function planCdPile(w, h) {
    const baseSize = Math.min(240, Math.max(90, Math.max(w, h) / 7.5));
    const step = baseSize * 0.42;
    const cols = Math.ceil(w / step) + 1;
    const rows = Math.ceil(h / step) + 1;
    const pile = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const size = baseSize * rand(0.9, 1.2);
        pile.push({
          size,
          x: c * step + rand(-step * 0.35, step * 0.35) - size / 2,
          y: r * step + rand(-step * 0.35, step * 0.35) - size / 2,
          order: rows - r + rand(0, 3), // bottom first, loosely
        });
      }
    }
    return pile.sort((a, b) => a.order - b.order);
  }

  /** CDs that drop straight through at the start, so it reads as a cascade. */
  function planCdShower(w, h, count) {
    const baseSize = Math.min(220, Math.max(80, Math.max(w, h) / 8));
    return Array.from({ length: count }, (_, i) => {
      const size = baseSize * rand(0.8, 1.15);
      return {
        size,
        x: rand(-size * 0.3, w - size * 0.7),
        startY: -size - rand(0, h * 0.2),
        endY: h + rand(0, h * 0.15),
        delay: (i / count) * 1100 + rand(0, 150),
        duration: rand(900, 1400),
        spin: rand(-540, 540),
      };
    });
  }

  async function cdTransition() {
    el.cdPlayer.classList.add("is-engaged");
    // A small "press" on the CD player before the rain starts
    animate(
      el.cdPlayer,
      [
        { transform: "translate(-50%, -50%) scale(1)" },
        { transform: "translate(-50%, -50%) scale(0.94)" },
        { transform: "translate(-50%, -50%) scale(1)" },
      ],
      { duration: 280, easing: "ease-out", fill: "none" },
    );

    const { w, h } = viewport();
    const falling = [];

    // 1) Early shower: a few CDs fall all the way through
    planCdShower(w, h, 16).forEach((cd) => {
      const img = createCd(cd.size);
      const rot = rand(0, 360);
      falling.push(
        animate(
          img,
          [
            {
              transform: `translate(${cd.x}px, ${cd.startY}px) rotate(${rot}deg)`,
            },
            {
              transform: `translate(${cd.x}px, ${cd.endY}px) rotate(${rot + cd.spin}deg)`,
            },
          ],
          {
            duration: cd.duration,
            delay: cd.delay,
            easing: "cubic-bezier(0.4, 0, 0.8, 0.6)",
            fill: "both",
          },
        ).then(() => img.remove()),
      );
    });

    // 2) The pile: more and more CDs land until the screen is covered
    const pile = planCdPile(w, h);
    const spawnWindow = 2600; // ms over which the pile is spawned
    const resting = [];

    pile.forEach((cd, i) => {
      const img = createCd(cd.size);
      const startY = -cd.size - rand(0, h * 0.25);
      const fallDistance = cd.y - startY;
      const startRot = rand(-180, 180);
      const endRot = startRot + rand(-300, 300) * (fallDistance / h);
      // (i / n) ^ 0.6: spawn times bunch up later, so the rate keeps increasing
      const delay = 300 + spawnWindow * Math.pow(i / pile.length, 0.6);
      const duration = 500 + (fallDistance / h) * rand(450, 750);

      falling.push(
        animate(
          img,
          [
            {
              transform: `translate(${cd.x}px, ${startY}px) rotate(${startRot}deg)`,
              offset: 0,
            },
            // tiny landing bounce
            {
              transform: `translate(${cd.x}px, ${cd.y + cd.size * 0.04}px) rotate(${endRot}deg)`,
              offset: 0.86,
            },
            {
              transform: `translate(${cd.x}px, ${cd.y}px) rotate(${endRot}deg)`,
              offset: 1,
            },
          ],
          {
            duration,
            delay,
            easing: "cubic-bezier(0.45, 0, 0.8, 0.9)",
            fill: "both",
          },
        ),
      );
      resting.push({ img, ...cd, rot: endRot });
    });

    await Promise.all(falling);
    await wait(250);

    // 3) Screen is covered: swap slide 2 for slide 3 behind the CDs
    activateSlide(el.slide3, el.slide2);
    await nextFrame();

    // 4) The pile collapses off the bottom of the screen, revealing slide 3
    await Promise.all(
      resting.map((cd) => {
        const lowness = Math.min(1, Math.max(0, cd.y / h)); // 1 = bottom of screen
        const delay = (1 - lowness) * 450 + rand(0, 300);
        const drop = h - cd.y + cd.size + rand(0, h * 0.2);
        return animate(
          cd.img,
          [
            {
              transform: `translate(${cd.x}px, ${cd.y}px) rotate(${cd.rot}deg)`,
            },
            {
              transform: `translate(${cd.x + rand(-40, 40)}px, ${cd.y + drop}px) rotate(${cd.rot + rand(-240, 240)}deg)`,
            },
          ],
          {
            duration: rand(750, 1100),
            delay,
            easing: "cubic-bezier(0.5, 0, 0.9, 0.5)",
          },
        );
      }),
    );

    el.cdRain.replaceChildren();
  }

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
    const duration =
      outDuration * 2 + pauseDuration * 2 + teleportDuration + fadeDuration;
    const outEnd = outDuration / duration;
    const fadeEnd = (outDuration + fadeDuration) / duration;
    const teleportStart =
      (outDuration + fadeDuration + pauseDuration) / duration;
    const teleportEnd =
      (outDuration + fadeDuration + pauseDuration + teleportDuration) /
      duration;
    const returnStart =
      (outDuration +
        fadeDuration +
        pauseDuration +
        teleportDuration +
        pauseDuration) /
      duration;

    portrait.classList.add("is-cartwheeling");
    try {
      await animate(
        portrait,
        [
          {
            transform: "translateX(0px) rotate(0deg)",
            opacity: 1,
            offset: 0,
          },
          {
            transform: `translateX(${leftExit}px) rotate(-720deg)`,
            opacity: 1,
            offset: outEnd,
          },
          {
            transform: `translateX(${leftExit}px) rotate(-720deg)`,
            opacity: 0,
            offset: fadeEnd,
          },
          {
            transform: `translateX(${leftExit}px) rotate(-720deg)`,
            opacity: 0,
            offset: teleportStart,
          },
          {
            transform: `translateX(${rightEntry}px) rotate(-720deg)`,
            opacity: 0,
            offset: teleportEnd,
          },
          {
            transform: `translateX(${rightEntry}px) rotate(-720deg)`,
            opacity: 1,
            offset: returnStart,
          },
          {
            transform: "translateX(0px) rotate(-1440deg)",
            opacity: 1,
            offset: 1,
          },
        ],
        { duration, easing: "linear" },
      );
    } finally {
      portrait.classList.remove("is-cartwheeling");
    }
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
     Boot
     --------------------------------------------------------- */

  function init() {
    // Decode every landing image up front so nothing flickers mid-transition
    const ready = preloadImages(Object.values(ASSETS));

    // Start typing as soon as the first slide is ready (never wait more than 1.2s)
    Promise.race([ready, wait(1200)]).then(() =>
      typewriter(el.typewriter, el.typewriter.dataset.text, {
        speed: 70,
        startDelay: 300,
      }),
    );

    onceActivated(el.speaker, async () => {
      await ready;
      await speakerTransition();
      el.cdPlayer.focus({ preventScroll: true });
    });

    onceActivated(el.cdPlayer, async () => {
      await ready;
      await cdTransition();
      unlockPage();
    });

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
