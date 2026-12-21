(() => {
  const root = document.documentElement;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const applyTheme = () => {
    root.classList.toggle("dark", mq.matches);
    root.classList.toggle("light", !mq.matches);
  };
  localStorage.removeItem("theme-mode");
  applyTheme();
  mq.addEventListener("change", applyTheme);
  new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ["class"] });

  const COMPACT = ["Media pipeline", "System"];
  const LIVE = {
    Jellyfin: (li) => streaming(li) && "Playing",
    Navidrome: (li) => streaming(li) && "Playing",
    SABnzbd: (li) => parseFloat(stat(li, "rate")) > 0 && "Downloading",
  };
  const KEY_STAT = {
    "AdGuard Home": "blocked",
    "AdGuard (surasa)": "blocked",
    Prometheus: "targets down",
    Grafana: "alerts triggered",
  };
  const BRAND = { Jellyfin: "#AA5CC3", Navidrome: "#2F80ED", Audiobookshelf: "#E9A23B", Seerr: "#8B5CF6", "Music Assistant": "#03A9F4", "Home Assistant": "#18BCF2", Frigate: "#3B82F6", Zigbee2MQTT: "#FFC135", "RF Bridge": "#10B981", "Actual Budget": "#8719E0", Ghostfolio: "#36CFCC", Vaultwarden: "#175DDC", Fitness: "#F97316" };
  const STAGE = { Prowlarr: "Find", Radarr: "Manage", SABnzbd: "Download", Maintainerr: "Clean up", Grafana: "Monitoring", "AdGuard Home": "DNS", Tailscale: "Access" };
  const SLOT = { "Watch & listen": "m1", Home: "m2", "Money & life": "m3", "Media pipeline": "r1", System: "r2" };
  const autoOpened = new WeakSet();
  const sized = new WeakSet();
  const ro = new ResizeObserver((entries) => {
    for (const { target: t } of entries) t.style.setProperty("--hp-span", Math.ceil((t.getBoundingClientRect().height + (t.matches("li") ? 10 : 20)) / 4));
  });

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const stat = (li, label) => {
    for (const b of li?.querySelectorAll(".service-block") ?? []) {
      if (b.lastElementChild?.textContent.trim().toLowerCase() === label) return b.firstElementChild?.textContent.trim();
    }
    return null;
  };
  const streaming = (li) =>
    [...li.querySelectorAll(".service-container")].some((c) => {
      const text = c.textContent.trim();
      return !c.querySelector(".service-block") && text && !/no active streams|please wait|^-$/i.test(text);
    });
  const setIf = (el, key, value) => {
    if (value == null) {
      if (key in el.dataset) delete el.dataset[key];
    } else if (el.dataset[key] !== value) el.dataset[key] = value;
  };

  const classify = (li) => {
    if (li.querySelector('.service-tag [class*="bg-rose-500"]')) return "down";
    if (li.querySelector('summary[class*="bg-rose-900"]')) return "warn";
    if (li.querySelector('.service-tag [class*="bg-emerald-500"]')) return "up";
    if (li.querySelector(".service-tag")) return "pending";
    return null;
  };

  const tone = (pct) => (pct >= 90 ? "down" : pct >= 75 ? "warn" : "ok");

  const rings = () =>
    [...document.querySelectorAll(".information-widget-resource")]
      .map((w, i) => {
        const pct = parseFloat(w.querySelector('[style*="width"]')?.style.width);
        if (Number.isNaN(pct)) return "";
        const label = ["CPU", "Memory", "Disk"][i] ?? "";
        const free = /free/i.test(w.textContent) ? w.textContent.replace(/\s+/g, " ").trim().replace(/\s*Free$/i, " free") : "";
        return `<div class="hp-ring" data-tone="${tone(pct)}"><div class="hp-ring-dial"><svg viewBox="0 0 36 36"><circle class="tr" cx="18" cy="18" r="15.9"/><circle class="pr" cx="18" cy="18" r="15.9" pathLength="100" stroke-dasharray="${pct.toFixed(1)} 100"/></svg><b>${Math.round(pct)}%</b></div><div class="hp-ring-label">${label}</div>${free ? `<div class="hp-ring-sub">${esc(free)}</div>` : ""}</div>`;
      })
      .join("");

  const hero = document.createElement("section");
  hero.id = "hp-hero";
  hero.addEventListener("click", (e) => {
    if (!e.target.closest(".hp-hero-fact")) return;
    document
      .querySelector('.service[data-hp-state="down"], .service[data-hp-state="warn"]')
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  let heroHtml = "";

  const render = () => {
    const anchor = document.getElementById("information-widgets");
    if (anchor && !hero.isConnected) anchor.before(hero);

    for (const group of document.querySelectorAll(".services-group")) {
      const groupName = group.querySelector(".service-group-name")?.firstChild?.textContent.trim();
      if (!groupName) continue;
      setIf(group, "hpCompact", COMPACT.includes(groupName) ? "" : null);
      setIf(group, "hpSlot", SLOT[groupName] ?? null);
      if (!sized.has(group)) {
        sized.add(group);
        ro.observe(group);
      }
    }

    const problems = [];
    const live = [];
    let monitored = 0;
    let pending = 0;
    const tc = document.querySelector('meta[name="theme-color"]');
    const bg = getComputedStyle(document.body).backgroundColor;
    if (tc && tc.content !== bg) tc.content = bg;
    for (const li of document.querySelectorAll("li.service")) {
      const name = li.dataset.name;
      if (li.querySelectorAll(".service-block").length >= 3 && !li.closest("[data-hp-compact]")) li.dataset.hpFeature = "";
      if (BRAND[name] && !li.style.getPropertyValue("--brand")) li.style.setProperty("--brand", BRAND[name]);
      setIf(li, "hpStage", STAGE[name] ?? null);
      if (!sized.has(li)) {
        sized.add(li);
        ro.observe(li);
      }
      for (const row of li.querySelectorAll(".service-card > div:not(.service-title, .service-container) div")) setIf(row, "hpEmpty", row.textContent.trim() === "-" ? "" : null);
      const what = LIVE[name]?.(li) || null;
      setIf(li, "hpLive", what ? "" : null);
      const nameEl = li.querySelector(".service-name");
      let badge = nameEl?.querySelector(".hp-live-badge");
      if (what && nameEl) {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "hp-live-badge";
          nameEl.insertBefore(badge, nameEl.querySelector(".service-description"));
        }
        if (badge.textContent !== what) badge.textContent = what;
        live.push(`${name} ${what.toLowerCase()}`);
      } else badge?.remove();

      const blocks = [...li.querySelectorAll(".service-block")];
      const key =
        blocks.find((bl) => bl.lastElementChild?.textContent.trim().toLowerCase() === KEY_STAT[name]) ?? blocks[0];
      for (const bl of blocks) setIf(bl, "hpKey", bl === key ? "" : null);

      const state = classify(li);
      setIf(li, "hpState", state);
      if (!state) continue;
      monitored++;
      if (state === "pending") pending++;
      if (state === "down" || state === "warn") problems.push({ state, name });
    }

    let state;
    let lead;
    if (problems.length) {
      state = problems.some((p) => p.state === "down") ? "down" : "warn";
      lead = `${problems.length} ${problems.length === 1 ? "needs" : "need"} attention: ${problems.map((p) => p.name).join(", ")}`;
    } else if (pending) {
      state = "pending";
      lead = "Checking services…";
    } else {
      state = "ok";
      lead = `All ${monitored} services up`;
    }
    const ha = document.querySelector('li.service[data-name="Home Assistant"]');
    const facts = [];
    const home = stat(ha, "people home")?.match(/(\d+)\s*\/\s*(\d+)/);
    if (home) facts.push(`<b>${home[1]}/${home[2]}</b> home`);
    const lights = stat(ha, "lights on")?.match(/(\d+)/);
    if (lights) facts.push(`<b>${lights[1]}</b> ${lights[1] === "1" ? "light" : "lights"} on`);
    facts.push(...live.map(esc));

    const now = new Date();
    const html =
      `<div class="hp-hero-clock">` +
      `<div class="hp-hero-time">${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</div>` +
      `<div class="hp-hero-date">${now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</div></div>` +
      `<button class="hp-hero-fact" type="button"><span class="hp-hero-lead">${esc(lead)}</span>` +
      (facts.length ? `<span class="hp-hero-facts">${facts.map((f) => `<span>${f}</span>`).join("")}</span>` : "") +
      `</button>` +
      `<div class="hp-rings">${rings()}</div>`;
    if (html !== heroHtml) {
      heroHtml = html;
      hero.innerHTML = html;
    }
    setIf(hero, "state", state);

    for (const group of document.querySelectorAll(".services-group")) {
      const heading = group.querySelector(".service-group-name");
      if (!heading) continue;
      const tiles = [...group.querySelectorAll("li.service[data-hp-state]")];
      const down = tiles.filter((li) => li.dataset.hpState === "down").length;
      const warn = tiles.filter((li) => li.dataset.hpState === "warn").length;
      const up = tiles.filter((li) => li.dataset.hpState === "up").length;
      let meta = heading.querySelector(".hp-group-meta");
      if (!meta) {
        meta = document.createElement("span");
        meta.className = "hp-group-meta";
        heading.append(meta);
      }
      const text = down ? `${down} down` : warn ? `${warn} need attention` : `${up} up`;
      if (meta.textContent !== text) meta.textContent = text;
      setIf(meta, "tone", down ? "down" : warn ? "warn" : null);

      const closed = group.querySelector('button[aria-expanded="false"]');
      if (closed && (down || warn) && !autoOpened.has(group)) {
        autoOpened.add(group);
        closed.click();
      }
    }
  };

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  };
  new MutationObserver(schedule).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "style"],
  });
  setInterval(schedule, 10000);
  schedule();
})();
