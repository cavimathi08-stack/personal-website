/* =========================================================
   Passport flip book (travel.html)

   The passport is a stack of leaves turning on a spine. Each leaf has a
   front and a back face:
     leaf 0          front cover   / page 1
     leaves 1..N     page          / page
     last leaf       last page     / back cover

   To add travels later, put HTML in PAGES below (page 1 is the inside of
   the front cover). Empty strings leave a page blank.
   ========================================================= */
(function () {
  "use strict";

  const INNER_LEAVES = 3; // leaves between the covers (2 pages each)

  // Contents of each page, in order. e.g. '<img src="images/Japan.png" alt="Japan stamp">'
  const PAGES = [];

  const root = document.getElementById("passport");
  if (!root) return;
  const book = root.querySelector(".passport__book");
  const shadow = root.querySelector(".passport__shadow");
  const status = root.querySelector(".passport__status");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Build ---------- */

  let pageNo = 0;

  function coverFace(which) {
    const face = document.createElement("div");
    face.className = `face face--cover face--${which}`;
    face.innerHTML = `<div class="face__turn"><img class="face__img" src="images/passport.png" alt="" draggable="false"></div>`;
    return face;
  }

  function pageFace(side) {
    pageNo += 1;
    const face = document.createElement("div");
    face.className = `face face--page face--${side}`;
    face.innerHTML = `
      <img class="face__img" src="images/passportPages.png" alt="" draggable="false">
      <div class="face__content"></div>
      <span class="face__number">${pageNo}</span>`;
    face.querySelector(".face__content").innerHTML = PAGES[pageNo - 1] || "";
    return face;
  }

  const total = INNER_LEAVES + 2;
  const leaves = [];
  for (let i = 0; i < total; i++) {
    const leaf = document.createElement("div");
    leaf.className = "leaf";
    const front = i === 0 ? coverFace("front") : pageFace("right");
    const back = i === total - 1 ? coverFace("back") : pageFace("left");
    front.classList.add("face--recto");
    back.classList.add("face--verso");
    leaf.append(front, back);
    book.appendChild(leaf);
    leaves.push(leaf);
  }
  const pageCount = pageNo;

  /* ---------- State ---------- */

  let turned = 0; // how many leaves have been turned to the left

  function render() {
    // stack order: unturned leaves, first on top; turned leaves, last on top
    leaves.forEach((leaf, i) => {
      const isTurned = i < turned;
      leaf.classList.toggle("is-turned", isTurned);
      leaf.style.transform = isTurned
        ? `rotateY(-180deg) translateZ(${-(i + 1) * 0.6}px)`
        : `rotateY(0deg) translateZ(${(total - i) * 0.6}px)`;
    });

    // closed books are centred on the visible cover
    const state = turned === 0 ? "closed-front" : turned === total ? "closed-back" : "open";
    root.dataset.state = state;

    if (state === "closed-front") status.textContent = "Cover";
    else if (state === "closed-back") status.textContent = "Back cover";
    else {
      const left = turned * 2 - 1;
      const right = left + 1;
      status.textContent = right <= pageCount ? `Pages ${left}–${right}` : `Page ${left}`;
    }

    root.querySelector('[data-turn="-1"]').disabled = turned === 0;
    root.querySelector('[data-turn="1"]').disabled = turned === total;
  }

  function turn(step) {
    const next = Math.max(0, Math.min(total, turned + step));
    if (next === turned) return;
    // the turning leaf rides above the others for the whole turn
    const leaf = leaves[step > 0 ? turned : next];
    leaf.classList.add("is-turning");
    clearTimeout(leaf._t);
    leaf._t = setTimeout(() => leaf.classList.remove("is-turning"), reduceMotion ? 0 : 950);
    turned = next;
    render();
  }

  /* ---------- Input ---------- */

  book.addEventListener("click", (e) => {
    const r = book.getBoundingClientRect();
    turn(e.clientX >= r.left + r.width / 2 ? 1 : -1);
  });

  book.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); turn(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); turn(-1); }
  });

  root.querySelectorAll("[data-turn]").forEach((btn) => {
    btn.addEventListener("click", () => turn(Number(btn.dataset.turn)));
  });

  // swipe on touch screens
  let startX = null;
  book.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
  book.addEventListener("touchend", (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(dx) > 40) {
      e.preventDefault(); // don't also count it as a click
      turn(dx < 0 ? 1 : -1);
    }
  });

  render();
  void shadow;
})();
