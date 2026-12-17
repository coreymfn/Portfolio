(() => {
  document.documentElement.classList.add("js");

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  /* ---------- Navigation: mobile menu ---------- */
  const navWrap = document.getElementById("nav-wrap");
  const toggle = document.querySelector(".nav-toggle");
  const navList = document.getElementById("nav-links");
  const indicator = document.querySelector(".nav-indicator");
  const navLinks = [...navList.querySelectorAll("a")];

  function closeMenu() {
    navWrap.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  }

  toggle.addEventListener("click", () => {
    const open = navWrap.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  navList.addEventListener("click", (e) => {
    if (e.target.closest("a")) closeMenu();
  });

  // Tapping anywhere else, or pressing Escape, closes the open menu
  document.addEventListener("click", (e) => {
    if (navWrap.classList.contains("open") && !e.target.closest(".topbar")) {
      closeMenu();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navWrap.classList.contains("open")) {
      closeMenu();
      toggle.focus();
    }
  });

  /* ---------- Navigation: sliding highlight and current section ---------- */
  let activeLink = null;
  let indicatorPlaced = false;

  function moveIndicator(link) {
    if (!link) {
      indicator.style.opacity = "0";
      return;
    }
    // First placement jumps into position instead of sliding in from the left
    if (!indicatorPlaced) {
      indicator.style.transition = "none";
    }
    indicator.style.left = link.offsetLeft + "px";
    indicator.style.width = link.offsetWidth + "px";
    indicator.style.opacity = "1";
    if (!indicatorPlaced) {
      void indicator.offsetWidth; // apply the jump before restoring the transition
      indicator.style.transition = "";
      indicatorPlaced = true;
    }
  }

  function setActive(link) {
    activeLink = link;
    navLinks.forEach((a) => a.removeAttribute("aria-current"));
    if (link) link.setAttribute("aria-current", "true");
    moveIndicator(link);
  }

  const watched = [
    document.getElementById("top"),
    ...navLinks.map((a) => document.querySelector(a.getAttribute("href"))),
  ].filter(Boolean);

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        if (entry.target.id === "top") {
          setActive(null);
          return;
        }
        const link = navLinks.find(
          (a) => a.getAttribute("href") === "#" + entry.target.id
        );
        if (link) setActive(link);
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  watched.forEach((el) => sectionObserver.observe(el));

  navList.addEventListener("pointerover", (e) => {
    const link = e.target.closest("a");
    if (link) moveIndicator(link);
  });
  navList.addEventListener("pointerleave", () => moveIndicator(activeLink));
  navList.addEventListener("focusin", (e) => {
    const link = e.target.closest("a");
    if (link) moveIndicator(link);
  });
  navList.addEventListener("focusout", () => moveIndicator(activeLink));
  window.addEventListener("resize", () => moveIndicator(activeLink));

  /* ---------- Hero: project previews drift with the cursor ---------- */
  const hero = document.querySelector(".hero");
  const stack = document.querySelector(".stack");
  if (hero && stack && finePointer && !reduceMotion) {
    hero.addEventListener("pointermove", (e) => {
      const rect = hero.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const py = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      stack.style.setProperty("--px", px.toFixed(3));
      stack.style.setProperty("--py", py.toFixed(3));
    });
    hero.addEventListener("pointerleave", () => {
      stack.style.setProperty("--px", "0");
      stack.style.setProperty("--py", "0");
    });
  }

  /* ---------- Scroll reveal (About highlights and project rows only) ---------- */
  const revealObserver = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.2 }
  );
  document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

  /* ---------- Technologies: click one to filter the projects ---------- */
  const grid = document.getElementById("project-grid");
  const cards = [...grid.querySelectorAll(".project")];
  const techButtons = [...document.querySelectorAll(".tech")];
  const statusText = document.getElementById("filter-text");
  const clearButton = document.getElementById("filter-clear");
  const caption = document.getElementById("tech-caption");
  const defaultCaption = caption.textContent;
  let selected = null;

  // Alternate the image side by what is shown first, so rows keep zig-zagging
  function layoutSides() {
    const visual = [...cards].sort(
      (a, b) =>
        Number(a.style.order || 0) - Number(b.style.order || 0) ||
        cards.indexOf(a) - cards.indexOf(b)
    );
    visual.forEach((card, i) => card.classList.toggle("flip", i % 2 === 1));
  }

  function applyFilter(tech) {
    // First: remember where each row sits now
    const before = new Map(
      cards.map((c) => [c, { x: c.offsetLeft, y: c.offsetTop }])
    );

    let matches = 0;
    cards.forEach((card) => {
      const uses = tech ? card.dataset.tech.split(" ").includes(tech) : true;
      if (uses) matches++;
      card.classList.toggle("is-dim", !uses);
      card.style.order = uses ? 0 : 1;
    });
    layoutSides();

    techButtons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.tech === tech))
    );

    // Status line
    if (!tech) {
      statusText.textContent = "Showing all projects.";
      clearButton.hidden = true;
    } else {
      const label = techButtons
        .find((b) => b.dataset.tech === tech)
        .querySelector("span").textContent;
      if (matches === 0) {
        statusText.textContent = "No project is tagged with " + label + " yet.";
      } else if (matches === 1) {
        statusText.textContent =
          "1 of " + cards.length + " projects uses " + label + ".";
      } else {
        statusText.textContent =
          matches + " of " + cards.length + " projects use " + label + ".";
      }
      clearButton.hidden = false;
    }

    // Last + Invert + Play: slide each row from its old spot to its new one
    if (!reduceMotion) {
      cards.forEach((card) => {
        const from = before.get(card);
        const dx = from.x - card.offsetLeft;
        const dy = from.y - card.offsetTop;
        if (!dx && !dy) return;
        card.animate(
          [{ translate: dx + "px " + dy + "px" }, { translate: "0 0" }],
          { duration: 500, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
        );
      });
    }

    return matches;
  }

  // Shows the description of the hovered technology, or the selected one
  function showCaption(button) {
    const source =
      button || techButtons.find((b) => b.dataset.tech === selected);
    caption.textContent = source ? source.dataset.desc : defaultCaption;
  }

  const techLinkRow = document.getElementById("tech-link-row");
  const techLink = document.getElementById("tech-link");

  function select(tech) {
    selected = tech;
    const matches = applyFilter(tech);
    showCaption();

    // Point to the matching projects instead of jumping the page
    if (tech && matches > 0) {
      const label = techButtons
        .find((b) => b.dataset.tech === tech)
        .querySelector("span").textContent;
      techLink.textContent =
        matches === 1
          ? "See the 1 project that uses " + label
          : "See the " + matches + " projects that use " + label;
      techLinkRow.hidden = false;
    } else {
      techLinkRow.hidden = true;
    }
  }

  techButtons.forEach((button) => {
    button.addEventListener("click", () => {
      select(selected === button.dataset.tech ? null : button.dataset.tech);
    });
    button.addEventListener("pointerenter", () => showCaption(button));
    button.addEventListener("pointerleave", () => showCaption());
    button.addEventListener("focus", () => showCaption(button));
    button.addEventListener("blur", () => showCaption());
  });

  clearButton.addEventListener("click", () => select(null));
  layoutSides();

  /* ---------- Projects: gentle tilt and highlight on the screenshot ---------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll(".project-media").forEach((media) => {
      media.addEventListener("pointermove", (e) => {
        const rect = media.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        media.style.setProperty("--ry", ((px - 0.5) * 6).toFixed(2) + "deg");
        media.style.setProperty("--rx", ((0.5 - py) * 6).toFixed(2) + "deg");
        media.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
        media.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
      });
      media.addEventListener("pointerleave", () => {
        media.style.setProperty("--rx", "0deg");
        media.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* ---------- Contact: copy the email address ---------- */
  const copyButton = document.getElementById("copy-email");
  if (copyButton) {
    const label = copyButton.textContent;

    const copyText = (text) => {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
      }
      // Fallback for pages opened straight from a file
      return new Promise((resolve, reject) => {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        try {
          document.execCommand("copy") ? resolve() : reject();
        } catch (err) {
          reject(err);
        }
        area.remove();
      });
    };

    copyButton.addEventListener("click", () => {
      copyText(copyButton.dataset.email)
        .then(() => {
          copyButton.textContent = "Copied";
        })
        .catch(() => {
          copyButton.textContent = "Copy failed";
        })
        .finally(() => {
          setTimeout(() => {
            copyButton.textContent = label;
          }, 2000);
        });
    });
  }
})();