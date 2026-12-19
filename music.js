/* =========================================================
   Scroll-driven CD collection
   The section is tall; its inner stage is position: sticky, so the CD stays
   put while the scroll position inside the section drives the spin and the
   album changes. Scrolling back up plays everything in reverse.
   Album data comes from albums.js (window.ALBUMS).
   ========================================================= */
(function () {
  "use strict";

  const root = document.getElementById("music");
  const albums = (window.ALBUMS || []).filter((a) => a && a.image);
  if (!root || albums.length === 0) return;

  const reducedMotion = !!(window.Anim && window.Anim.reducedMotion);

  /* ---------- Tuning ---------- */
  const CONFIG = {
    screensPerAlbum: 0.9, // scroll distance (in screen heights) from one album to the next
    holdStart: 0.3,       // extra scroll on the first album before it starts changing
    holdEnd: 0.4,         // extra scroll on the last album before the section releases
    dwell: 0.22,          // share of each step where the album holds still (0-0.5)
    degPerScreen: reducedMotion ? 45 : 240, // spin speed relative to scrolling
    smoothing: reducedMotion ? 1 : 0.14,    // 1 = no inertia; lower = smoother/heavier
  };

  /* Where the other CDs sit behind the main one, in units of the disc's size.
     Used in this order: closest slots first. */
  const SLOTS = [
    { x: 0.6, y: -0.1, r: 14, s: 0.74 },
    { x: -0.6, y: -0.08, r: -12, s: 0.74 },
    { x: 1.02, y: 0.1, r: 26, s: 0.6 },
    { x: -1.02, y: 0.12, r: -24, s: 0.6 },
    { x: 0.26, y: -0.5, r: 6, s: 0.58 },
    { x: -0.3, y: -0.52, r: -8, s: 0.54 },
  ];
  const CENTER = { x: 0, y: 0, r: 0, s: 1, o: 0 };
  const HIDDEN = { x: 0, y: 0, r: 0, s: 0.6, o: 0 };

  const n = albums.length;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* ---------- Build the DOM from the album list ---------- */

  const track = root.querySelector(".music__track");
  const bgLayer = root.querySelector(".music__bg");
  const spin = root.querySelector(".music__spin");
  const info = root.querySelector(".music__info");

  function discArt(album) {
    const img = document.createElement("img");
    img.className = "cd-disc__art";
    img.src = album.image;
    img.alt = "";
    img.draggable = false;
    img.decoding = "async";
    return img;
  }

  const mainDiscs = albums.map((album) => {
    const disc = document.createElement("div");
    disc.className = "cd-disc cd-disc--main";
    disc.appendChild(discArt(album));
    spin.appendChild(disc);
    return disc;
  });

  const bgDiscs = albums.map((album) => {
    const disc = document.createElement("div");
    disc.className = "cd-disc cd-disc--bg";
    disc.appendChild(discArt(album));
    const hub = document.createElement("span");
    hub.className = "cd-disc__hub";
    disc.appendChild(hub);
    bgLayer.appendChild(disc);
    return disc;
  });

  const infoItems = albums.map((album) => {
    const item = document.createElement("div");
    item.className = "music__album";
    const title = document.createElement("p");
    title.className = "music__title";
    title.textContent = album.title;
    item.appendChild(title);
    if (album.artist) {
      const artist = document.createElement("p");
      artist.className = "music__artist";
      artist.textContent = album.artist;
      item.appendChild(artist);
    }
    info.appendChild(item);
    return item;
  });

  // Enough scroll height for every album plus a hold at each end
  const totalScreens =
    1 + CONFIG.holdStart + CONFIG.holdEnd + (n - 1) * CONFIG.screensPerAlbum;
  track.style.setProperty("--screens", totalScreens.toFixed(3));

  // Decode the artwork up front so nothing flickers mid-scroll
  if (window.Anim) window.Anim.preloadImages(albums.map((a) => a.image));

  /* ---------- Background slot assignment ----------
     For each active album index a, which slot each album sits in
     (-1 = centre, behind the main disc). Moving from album a to a+1 swaps:
     album a takes the slot album a+1 is leaving, so the fan stays consistent. */
  const assignments = [];
  {
    let current = albums.map((_, j) => (j === 0 ? -1 : j - 1));
    assignments.push(current);
    for (let a = 0; a < n - 1; a++) {
      const next = current.slice();
      next[a] = current[a + 1];
      next[a + 1] = -1;
      assignments.push(next);
      current = next;
    }
  }
  const poseFor = (slot) =>
    slot === -1 ? CENTER : SLOTS[slot] ? { ...SLOTS[slot], o: 1 } : HIDDEN;

  /* ---------- Scroll -> target state ---------- */

  const target = { p: 0, rot: 0 };
  const shown = { p: -1, rot: -1 };

  function readScroll() {
    const vh = window.innerHeight;
    const rect = track.getBoundingClientRect();
    const scrollable = Math.max(1, track.offsetHeight - vh);
    const screens = clamp(-rect.top, 0, scrollable) / vh;

    target.p = clamp((screens - CONFIG.holdStart) / CONFIG.screensPerAlbum, 0, n - 1);
    // Spin starts as soon as the section comes into view
    target.rot = Math.max(0, (vh - rect.top) / vh) * CONFIG.degPerScreen;
  }

  /* ---------- Render ---------- */

  function render(p, rot) {
    const a = Math.min(Math.floor(p), n - 1);
    const f = p - a;
    const t = a >= n - 1 ? 0 : smoothstep(CONFIG.dwell, 1 - CONFIG.dwell, f);
    const settled = a + t; // album position after the dwell easing

    // Main disc: album a fully visible, album a+1 fades in on top of it
    mainDiscs.forEach((disc, i) => {
      const o = i === a ? 1 : i === a + 1 ? t : 0;
      disc.style.opacity = o;
      disc.style.visibility = o > 0 ? "visible" : "hidden";
    });
    const pulse = 1 - 0.04 * Math.sin(Math.PI * t);
    spin.style.transform = `rotate(${rot.toFixed(2)}deg) scale(${pulse.toFixed(4)})`;

    // Background fan
    const from = assignments[a];
    const to = assignments[Math.min(a + 1, n - 1)];
    bgDiscs.forEach((disc, j) => {
      const p0 = poseFor(from[j]);
      const p1 = poseFor(to[j]);
      const x = lerp(p0.x, p1.x, t);
      const y = lerp(p0.y, p1.y, t);
      const r = lerp(p0.r, p1.r, t) + rot * 0.08;
      const s = lerp(p0.s, p1.s, t);
      const o = lerp(p0.o, p1.o, t);
      disc.style.opacity = o.toFixed(3);
      disc.style.transform =
        `translate(-50%, -50%) translate(${(x * 100).toFixed(2)}%, ${(y * 100).toFixed(2)}%) ` +
        `rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
    });

    // Album text: quick fade out, then the next fades in
    infoItems.forEach((item, i) => {
      const d = i - settled;
      const o = clamp(1 - Math.abs(d) * 2.4, 0, 1);
      item.style.opacity = o.toFixed(3);
      item.style.transform = `translateY(${(d * 14).toFixed(1)}px)`;
      item.setAttribute("aria-hidden", o > 0.5 ? "false" : "true");
    });
  }

  /* ---------- Loop: only runs while values are still easing ---------- */

  let frame = 0;

  function tick() {
    frame = 0;
    const k = CONFIG.smoothing;
    let p = lerp(shown.p < 0 ? target.p : shown.p, target.p, k);
    let rot = lerp(shown.rot < 0 ? target.rot : shown.rot, target.rot, k);
    const done = Math.abs(target.p - p) < 0.0005 && Math.abs(target.rot - rot) < 0.05;
    if (done) {
      p = target.p;
      rot = target.rot;
    }
    if (p !== shown.p || rot !== shown.rot) render(p, rot);
    shown.p = p;
    shown.rot = rot;
    if (!done) frame = requestAnimationFrame(tick);
  }

  function update() {
    readScroll();
    if (!frame) frame = requestAnimationFrame(tick);
  }

  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  document.addEventListener("landing:complete", update);
  update();
})();
