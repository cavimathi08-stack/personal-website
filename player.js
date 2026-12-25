/* =========================================================
   CD player + CD collection rack (music.html)

   Click a CD in the rack: the lid opens (CDPlayerOpen.png) and the
   album cover drops in and sits on the open player, then it starts
   "playing". Loading another CD lifts the old cover off first.

   Albums come from albums.js (window.ALBUMS), the same list as the
   scrolling top 5 above.
   ========================================================= */
(function () {
  "use strict";

  const root = document.getElementById("player-section");
  if (!root) return;

  const albums = (window.ALBUMS || []).filter((a) => a && a.image);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const el = {
    player: root.querySelector(".player"),
    cover: root.querySelector(".player__cover"),
    notes: root.querySelector(".player__notes"),
    nowTitle: root.querySelector(".player__now-title"),
    list: root.querySelector(".rack__list"),
  };

  const TIME = reduceMotion
    ? { lid: 1, lift: 1, drop: 1, settle: 1 }
    : { lid: 260, lift: 450, drop: 750, settle: 450 };

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const label = (a) => (a.artist ? `${a.title} – ${a.artist}` : a.title);

  let loaded = -1;   // index of the album in the player
  let busy = false;  // an animation is running
  let queued = -1;   // last album clicked while busy

  /* ---------- Rack ---------- */

  const buttons = albums.map((album, i) => {
    const li = document.createElement("li");
    li.className = "rack__item";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rack__btn";
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", `Load ${label(album)} into the CD player`);
    btn.innerHTML = `
      <img class="rack__cover" src="${album.image}" alt="" draggable="false">
      <span class="rack__meta">
        <span class="rack__title"></span>
        <span class="rack__artist"></span>
      </span>
      <span class="rack__badge">Load</span>`;
    btn.querySelector(".rack__title").textContent = album.title;
    btn.querySelector(".rack__artist").textContent = album.artist || "";
    btn.addEventListener("click", () => request(i));
    li.appendChild(btn);
    el.list.appendChild(li);
    return btn;
  });

  function markLoaded(i) {
    buttons.forEach((b, j) => {
      const on = j === i;
      b.setAttribute("aria-pressed", String(on));
      b.closest(".rack__item").classList.toggle("is-loaded", on);
      b.querySelector(".rack__badge").textContent = on ? "Loaded" : "Load";
    });
  }

  /* ---------- Player ---------- */

  function setLid(open) {
    el.player.classList.toggle("is-open", open);
    return wait(TIME.lid);
  }

  function animateCover(keyframes, duration, easing) {
    if (!el.cover.animate) return Promise.resolve();
    const anim = el.cover.animate(keyframes, { duration, easing, fill: "forwards" });
    return anim.finished.catch(() => {});
  }

  // The cover drops onto the open player with a little bounce
  const DROP = [
    { transform: "translateY(-55%) rotate(-4deg)", opacity: 0 },
    { opacity: 1, offset: 0.35 },
    { transform: "translateY(4%) rotate(1deg)", offset: 0.75 },
    { transform: "translateY(0) rotate(0deg)", opacity: 1 },
  ];

  // ...and is lifted off the same way
  const LIFT = [
    { transform: "translateY(0) rotate(0deg)", opacity: 1 },
    { transform: "translateY(-55%) rotate(4deg)", opacity: 0 },
  ];

  async function request(i) {
    if (busy) {
      queued = i;
      return;
    }
    if (i === loaded) return;
    busy = true;
    try {
      await load(i);
    } finally {
      busy = false;
    }
    if (queued !== -1) {
      const next = queued;
      queued = -1;
      request(next);
    }
  }

  async function load(i) {
    stopPlaying();

    // 1. open the lid (first CD only), or lift the old cover off
    if (loaded === -1) {
      await setLid(true);
    } else {
      await animateCover(LIFT, TIME.lift, "ease-in");
    }

    // 2. the new cover drops onto the player
    el.cover.src = albums[i].image;
    el.cover.alt = `${label(albums[i])} album cover`;
    loaded = i;
    markLoaded(i);
    el.nowTitle.textContent = label(albums[i]);
    await animateCover(DROP, TIME.drop, "cubic-bezier(.3,.7,.4,1)");
    startPlaying();
  }

  /* ---------- Playing: gentle bounce + floating notes ---------- */

  let noteTimer = 0;
  const NOTE_GLYPHS = ["♪", "♫", "♪", "♬"];

  function startPlaying() {
    el.player.classList.add("is-playing");
    if (reduceMotion) return;
    let n = 0;
    noteTimer = setInterval(() => spawnNote(n++), 650);
  }

  function stopPlaying() {
    el.player.classList.remove("is-playing");
    clearInterval(noteTimer);
  }

  function spawnNote(n) {
    if (document.hidden) return;
    const note = document.createElement("span");
    note.className = "player__note";
    note.textContent = NOTE_GLYPHS[n % NOTE_GLYPHS.length];
    // alternate between the two speakers
    const left = n % 2 === 0;
    note.style.left = `${(left ? 18 : 78) + Math.random() * 6}%`;
    note.style.setProperty("--drift", `${(left ? -1 : 1) * (10 + Math.random() * 25)}px`);
    el.notes.appendChild(note);
    note.addEventListener("animationend", () => note.remove());
  }

  /* ---------- Start ---------- */

  if (window.Anim) {
    window.Anim.preloadImages(["images/CDPlayer.png", "images/CDPlayerOpen.png"]);
  }
})();
