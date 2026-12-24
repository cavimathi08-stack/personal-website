/* =========================================================
   CD player + CD collection rack (music.html)

   Click a CD in the rack: the lid opens (CDPlayerOpen.png), the
   current disc lifts out, the new one drops into the tray, the lid
   closes (CDPlayer.png) and the player starts "playing".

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
    disc: root.querySelector(".player__disc"),
    discArt: root.querySelector(".player__disc-art"),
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

  function animateDisc(keyframes, duration, easing) {
    if (!el.disc.animate) return Promise.resolve();
    const anim = el.disc.animate(keyframes, { duration, easing, fill: "forwards" });
    return anim.finished.catch(() => {});
  }

  // Disc drops from above the open lid and slides in under the lid's edge
  const DROP = [
    { transform: "translateY(-430%) scaleY(2.2)", opacity: 0, clipPath: "inset(0 0 0 0)" },
    { opacity: 1, offset: 0.2 },
    { transform: "translateY(-35%) scaleY(1.08)", clipPath: "inset(0 0 0 0)", offset: 0.75 },
    { transform: "translateY(0) scaleY(1)", opacity: 1, clipPath: "inset(47% 0 0 0)" },
  ];

  // The old disc comes back out the way it went in
  const LIFT = [
    { transform: "translateY(0) scaleY(1)", opacity: 1, clipPath: "inset(47% 0 0 0)" },
    { transform: "translateY(-35%) scaleY(1.08)", clipPath: "inset(0 0 0 0)", offset: 0.3 },
    { transform: "translateY(-430%) scaleY(2.2)", opacity: 0, clipPath: "inset(0 0 0 0)" },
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

    // 1. open the lid; the old disc is in the tray
    el.disc.classList.toggle("is-empty", loaded === -1);
    await setLid(true);

    // 2. lift the old disc out
    if (loaded !== -1) {
      await animateDisc(LIFT, TIME.lift, "ease-in");
    }

    // 3. drop the new disc in
    el.discArt.src = albums[i].image;
    el.disc.classList.remove("is-empty");
    loaded = i;
    markLoaded(i);
    el.nowTitle.textContent = label(albums[i]);
    await animateDisc(DROP, TIME.drop, "cubic-bezier(.3,.7,.4,1)");
    await wait(TIME.settle);

    // 4. close the lid and play
    await setLid(false);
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
