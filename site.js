/* =========================================================
   Shared header + footer for every page
   - Header: Header.png repeated across the top, with the nav.
       <body data-header="top">  -> sits at the top of the page and scrolls
                                      away with it (main page)
       anything else               -> slides down when the cursor reaches
                                      the top of the screen (touch: shows
                                      when scrolling up)
   - Footer: Header.png repeated along the bottom of the page, with the
     social icons.
   Edit the two lists below to change the links.
   ========================================================= */
(function () {
  "use strict";

  /* Leave href "" for items that don't have a page yet */
  const NAV = [
    { label: "Music", href: "music.html" },
    { label: "Travel", href: "travel.html" },
    { label: "Dance", href: "" },
  ];

  /* Put your profile URLs in href when you have them */
  const SOCIAL = [
    {
      name: "LinkedIn",
      href: "",
      // simple "in" mark (LinkedIn isn't in the Simple Icons set)
      icon: '<path d="M4 1h16a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3zm1.5 7.5V19h3.3V8.5H5.5zm1.65-5.1a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM10.6 8.5V19h3.3v-5.4c0-1.5.6-2.5 1.9-2.5 1.2 0 1.6.9 1.6 2.4V19h3.3v-6.3c0-3-1.4-4.5-3.8-4.5-1.5 0-2.5.7-3 1.6V8.5h-3.3z"/>',
    },
    {
      name: "Spotify",
      href: "",
      icon: '<path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>',
    },
    {
      name: "Letterboxd",
      href: "",
      icon: '<path d="M8.224 14.352a4.447 4.447 0 0 1-3.775 2.092C1.992 16.444 0 14.454 0 12s1.992-4.444 4.45-4.444c1.592 0 2.988.836 3.774 2.092-.427.682-.673 1.488-.673 2.352s.246 1.67.673 2.352zM15.101 12c0-.864.247-1.67.674-2.352-.786-1.256-2.183-2.092-3.775-2.092s-2.989.836-3.775 2.092c.427.682.674 1.488.674 2.352s-.247 1.67-.674 2.352c.786 1.256 2.183 2.092 3.775 2.092s2.989-.836 3.775-2.092A4.42 4.42 0 0 1 15.1 12zm4.45-4.444a4.447 4.447 0 0 0-3.775 2.092c.427.682.673 1.488.673 2.352s-.246 1.67-.673 2.352a4.447 4.447 0 0 0 3.775 2.092C22.008 16.444 24 14.454 24 12s-1.992-4.444-4.45-4.444z"/>',
    },
    {
      name: "Strava",
      href: "",
      icon: '<path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"/>',
    },
  ];

  const page = location.pathname.split("/").pop() || "index.html";

  /* ---------- Header ---------- */

  function buildHeader() {
    const header = document.createElement("header");
    header.className = "site-header";
    const mode = document.body.dataset.header === "top" ? "top" : "reveal";
    header.dataset.mode = mode;

    const nav = document.createElement("nav");
    nav.className = "site-nav";
    nav.setAttribute("aria-label", "Main");
    const list = document.createElement("ul");

    for (const item of NAV) {
      const li = document.createElement("li");
      let link;
      if (item.href) {
        link = document.createElement("a");
        link.href = item.href;
        if (item.href === page) link.setAttribute("aria-current", "page");
      } else {
        // no page yet: a button that does nothing for now
        link = document.createElement("button");
        link.type = "button";
        link.dataset.href = "";
      }
      link.className = "site-nav__link";
      link.textContent = item.label;
      li.appendChild(link);
      list.appendChild(li);
    }

    nav.appendChild(list);
    header.appendChild(nav);
    document.body.prepend(header);

    if (mode === "reveal") setUpReveal(header);
  }

  /** Show the header when the cursor reaches the top; hide when it leaves. */
  function setUpReveal(header) {
    const HOT_ZONE = 36; // px from the top that summons the header
    let shown = false;
    let hovering = false;

    const set = (on) => {
      if (on === shown) return;
      shown = on;
      header.classList.toggle("is-shown", on);
    };

    window.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const bottom = header.offsetHeight;
      if (e.clientY <= HOT_ZONE) set(true);
      else if (shown && e.clientY > bottom + 24 && !header.contains(document.activeElement)) set(false);
    }, { passive: true });

    header.addEventListener("pointerenter", () => { hovering = true; });
    header.addEventListener("pointerleave", () => { hovering = false; });

    // Keyboard users: tabbing into the nav shows it
    header.addEventListener("focusin", () => set(true));
    header.addEventListener("focusout", () => {
      setTimeout(() => {
        if (!header.contains(document.activeElement) && !hovering) set(false);
      }, 0);
    });

    // Touch screens have no cursor: show when scrolling up, hide when scrolling down
    if (window.matchMedia("(hover: none)").matches) {
      let lastY = window.scrollY;
      set(true);
      window.addEventListener("scroll", () => {
        const y = window.scrollY;
        if (y < 10 || y < lastY - 4) set(true);
        else if (y > lastY + 4) set(false);
        lastY = y;
      }, { passive: true });
    }
  }

  /* ---------- Footer ---------- */

  function buildFooter() {
    const footer = document.createElement("footer");
    footer.className = "site-footer";
    const list = document.createElement("ul");
    list.className = "site-footer__links";

    for (const item of SOCIAL) {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.className = "site-footer__link";
      link.href = item.href || "#";
      link.setAttribute("aria-label", item.name);
      link.title = item.name;
      if (item.href) {
        link.target = "_blank";
        link.rel = "noopener";
      } else {
        // no account link yet: do nothing when clicked
        link.addEventListener("click", (e) => e.preventDefault());
      }
      link.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${item.icon}</svg>`;
      li.appendChild(link);
      list.appendChild(li);
    }

    footer.appendChild(list);
    document.body.appendChild(footer);
  }

  buildHeader();
  buildFooter();
})();
