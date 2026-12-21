// Security status: one sentence for the state of the house, what is open and for how long, and arm controls.
import { sheet, tokens } from "./ds/tokens.js?v=@localVersion@";
import { primitives } from "./ds/primitives.js?v=@localVersion@";
import { esc, mount, moreInfo } from "./ds/dom.js?v=@localVersion@";
import { lastSeen, seenText } from "./ds/security.js?v=@localVersion@";

const OPEN_CLASSES = ["door", "window", "garage_door", "opening"];
const GONE = ["unknown", "unavailable"];
const ALARM = {
  disarmed: ["mdi:shield-off-outline", "Disarmed"],
  armed_away: ["mdi:shield-lock", "Armed away"],
  armed_night: ["mdi:shield-moon", "Armed night"],
  armed_home: ["mdi:shield-home", "Armed home"],
  armed_vacation: ["mdi:shield-airplane", "Armed vacation"],
  armed_custom_bypass: ["mdi:paw", "Armed with pets"],
  arming: ["mdi:shield-sync", "Arming"],
  pending: ["mdi:shield-alert", "Pending"],
  triggered: ["mdi:bell-ring", "Triggered"],
};

const titleCase = (s) => String(s).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function ago(ms, now) {
  const m = Math.max(0, Math.round((now - ms) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ${m % 60} min`;
  return `${Math.floor(h / 24)} d`;
}

function areaFor(hass, id, cfg) {
  const over = cfg && cfg.area_override && cfg.area_override[id];
  if (over) return over;
  const e = hass.entities && hass.entities[id];
  const dev = e && e.device_id && hass.devices && hass.devices[e.device_id];
  const areaId = (e && e.area_id) || (dev && dev.area_id);
  return (areaId && hass.areas && hass.areas[areaId] && hass.areas[areaId].name) || "";
}

function secModel(states, areaOf, now, cfg) {
  const skip = new Set(cfg.exclude || []);
  const all = Object.values(states).filter((s) => !skip.has(s.entity_id));
  const name = (s) => (s.attributes.friendly_name || s.entity_id).replace(/\s+Contact(\s+(Door|Window))?$/i, "");
  const where = (s) => areaOf(s.entity_id) || "";
  const openings = all.filter((s) => s.entity_id.startsWith("binary_sensor.") && OPEN_CLASSES.includes(s.attributes.device_class));
  const locks = all.filter((s) => s.entity_id.startsWith("lock."));
  const open = openings
    .filter((s) => s.state === "on")
    .map((s) => ({ id: s.entity_id, name: name(s), area: where(s), since: Date.parse(s.last_changed) }))
    .sort((a, b) => a.since - b.since);
  const lk = cfg.lock && states[cfg.lock];
  const lock = lk ? { id: lk.entity_id, state: lk.state } : null;
  const unlocked = locks.filter((s) => ["unlocked", "open", "jammed"].includes(s.state)).map((s) => ({ id: s.entity_id, name: name(s), state: s.state }));
  const dead = [...openings, ...locks].filter((s) => GONE.includes(s.state)).map((s) => ({ id: s.entity_id, name: name(s) }));
  const awayStates = ["armed_away", "armed_vacation", "armed_custom_bypass"];
  const away = awayStates.includes((states[cfg.alarm] || {}).state) || (!cfg.alarm && awayStates.includes((all.find((s) => s.entity_id.startsWith("alarm_control_panel.")) || {}).state));
  const people = all
    .filter((s) => /^binary_sensor\..*_person_occupancy$/.test(s.entity_id) && !!states["camera." + s.entity_id.slice(14, -17)] !== away && s.state === "on")
    .map((s) => ({ id: s.entity_id, area: where(s) || name(s).replace(/ person.*$/i, "") }));
  const alarm = cfg.alarm ? states[cfg.alarm] : all.find((s) => s.entity_id.startsWith("alarm_control_panel."));
  const astate = alarm ? alarm.state : "unknown";
  const [aicon, alabel] = ALARM[astate] || ["mdi:shield-outline", titleCase(astate)];
  const armed = astate.startsWith("armed_") || astate === "pending";
  const camList = all.filter((s) => s.entity_id.startsWith("camera.") && !GONE.includes(s.state));
  const cams = camList.length;
  const detect = (c) => states["switch." + c.entity_id.slice(7) + "_detect"];
  const camStat = {
    total: cams,
    rec: camList.filter((c) => c.state === "recording").length,
    det: camList.filter((c) => detect(c) && detect(c).state === "on").length,
    off: camList.filter((c) => detect(c) && detect(c).state === "off").map((c) => name(c)),
  };

  let tone;
  let title;
  let sub;
  if (astate === "triggered") {
    tone = "bad";
    title = "Alarm triggered";
    sub = [...open.map((o) => o.name), ...people.map((p) => "Person · " + p.area)].join(", ");
  } else if (armed && (open.length || people.length)) {
    tone = "bad";
    title = people.length ? `Person detected · ${people[0].area}` : `${open[0].name} is open`;
    sub = `${alabel} · ${open.length ? open.length + " open" : "all closed"}`;
  } else if (armed) {
    tone = dead.length ? "warn" : "good";
    title = "Secure";
    sub = `${alabel} · all closed${cams ? ` · ${cams} cameras watching` : ""}`;
  } else if (open.length) {
    tone = dead.length ? "warn" : "neutral";
    title = open.length === 1 ? `${open[0].name} open` : `${open.length} open`;
    sub = `${alabel}${cams ? ` · ${cams} cameras watching` : ""}`;
  } else {
    tone = dead.length || unlocked.length ? "warn" : "neutral";
    title = "All closed";
    sub = `${alabel}${cams ? ` · ${cams} cameras watching` : ""}`;
  }
  const warns = (cfg.warn || []).filter((w) => states[w.entity] && states[w.entity].state === "on").map((w) => ({ id: w.entity, label: w.label, icon: w.icon || "mdi:alert-outline" }));
  const blind = armed && camStat.off.length;
  if ((warns.length || blind) && tone !== "bad") tone = "warn";
  const seen = (armed || astate === "triggered") && lastSeen(states, cfg.snapshots, now, Date.parse(states["sensor.ha_started"]?.state));
  const pets = cfg.pets && states[cfg.pets] ? { id: cfg.pets, on: states[cfg.pets].state === "on" } : null;
  return { lock, seen, tone, pets, title, sub, icon: aicon, alarm: alarm ? alarm.entity_id : "", astate, armMode: alarm?.attributes.arm_mode, armed, open, unlocked, dead, people, warns, camStat, blind: blind ? camStat.off : [], now };
}

const LOCK = {
  locked: ["mdi:lock", "Locked", "good"],
  unlocked: ["mdi:lock-open-variant", "Unlocked", "warn"],
  open: ["mdi:door-open", "Open", "warn"],
  jammed: ["mdi:lock-alert", "Jammed", "bad"],
  locking: ["mdi:lock-clock", "Locking", ""],
  unlocking: ["mdi:lock-clock", "Unlocking", ""],
};

function lockHtml(l, ask) {
  if (!l) return "";
  const confirm = ask && l.state === "locked";
  const [icon, label, tone] = LOCK[l.state] || ["mdi:lock-question", titleCase(l.state), "warn"];
  const act = l.state === "locked" ? (confirm ? "Confirm unlock" : "Unlock") : ["unlocked", "open"].includes(l.state) ? "Lock" : "";
  return `<div class="lock ${tone}"><button class="lk" data-act="more" data-id="${esc(l.id)}"><ha-icon icon="${icon}"></ha-icon>${esc(label)}</button>${act ? `<button class="btn${confirm ? " confirm" : ""}" data-act="lock">${act}</button>` : ""}</div>`;
}

function secHtml(m, showDead, confirm) {
  const chip = (cls, icon, label, extra, attrs) =>
    `<button class="chip ${cls}" ${attrs}><ha-icon icon="${icon}"></ha-icon><span class="lbl">${esc(label)}</span>${extra ? `<span class="detail">${esc(extra)}</span>` : ""}</button>`;
  const chips = [
    ...m.people.map((p) => chip("bad pulse", "mdi:walk", "Person", p.area, `data-act="more" data-id="${esc(p.id)}"`)),
    ...m.open.map((o) => chip(m.armed ? "bad" : "amber", "mdi:door-open", o.name, [o.name.startsWith(o.area) ? "" : o.area, ago(o.since, m.now)].filter(Boolean).join(" · "), `data-act="more" data-id="${esc(o.id)}"`)),
    ...m.unlocked.filter((l) => l.id !== m.lock?.id).map((l) => chip("warn", "mdi:lock-open-variant", l.name, l.state, `data-act="more" data-id="${esc(l.id)}"`)),
    ...m.warns.map((w) => chip("warn", w.icon, w.label, "", `data-act="more" data-id="${esc(w.id)}"`)),
    ...(m.blind.length ? [chip("warn", "mdi:cctv-off", "Detection off", m.blind.join(", "), `data-act="none"`)] : []),
    ...(m.dead.length ? [chip("warn", "mdi:access-point-off", `${m.dead.length} not reporting`, "", `data-act="dead"`)] : []),
  ].join("");
  const deadRow = showDead && m.dead.length ? `<div class="dead">${m.dead.map((d) => `<button class="link" data-act="more" data-id="${esc(d.id)}">${esc(d.name)}</button>`).join("")}</div>` : "";
  const arm = m.alarm || m.lock
    ? `<div class="arm">${lockHtml(m.lock, confirm)}${m.pets ? `<button class="btn${m.pets.on ? " on" : ""}" data-act="pets" aria-pressed="${m.pets.on}"><ha-icon icon="mdi:paw${m.pets.on ? "" : "-outline"}"></ha-icon>Pets</button>` : ""}${["pending", "triggered"].includes(m.astate) && m.armMode ? `<button class="btn" data-act="false"><ha-icon icon="mdi:bell-off"></ha-icon>False alarm</button>` : ""}${m.alarm ? `<button class="btn on" data-act="alarm"><ha-icon icon="${m.icon}"></ha-icon>${m.astate === "disarmed" ? "Arm" : "Disarm"}</button>` : ""}</div>`
    : "";
  const shot = m.seen ? `<button class="shot" data-act="shot" aria-label="Last seen snapshot"></button>` : "";
  const seenSub = m.seen ? `<div class="sub">Last seen ${esc(seenText(m.seen.at, m.now))} · ${esc(m.seen.name)}</div>` : "";
  return `<div class="card ${m.tone}"><div class="glow${m.tone === "neutral" ? "" : " glow--on"}"></div>
    <div class="top"><ha-icon class="lead" icon="${m.icon}"></ha-icon><div class="txt"><div class="title">${esc(m.title)}</div><div class="sub">${esc(m.sub)}</div>${seenSub}</div>${shot}${arm}</div>
    ${chips ? `<div class="chips">${chips}</div>` : ""}${deadRow}
  </div>`;
}

const STYLE = `
  :host { display: block; }
  ha-card { overflow: hidden; }
  .card { position: relative; overflow: hidden; padding: var(--ds-tile-pad); --c: var(--secondary-text-color); --g: .12; --gx: 34px; --gy: 30px; --gr: 260px;
    background: color-mix(in srgb, var(--c) 4%, var(--ha-card-background, var(--card-background-color))); }
  .card.neutral { background: none; }
  .card > :not(.glow) { position: relative; z-index: 1; }
  .shot { width: 80px; aspect-ratio: 4 / 3; border: 0; padding: 0; border-radius: 10px; cursor: pointer; background: var(--secondary-background-color) center / cover no-repeat; }
  .card.good { --c: var(--success-color); }
  .card.warn { --c: var(--warning-color); }
  .card.bad { --c: var(--error-color); }
  .top { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .lead { --mdc-icon-size: 28px; color: var(--c); }
  .txt { flex: 1; min-width: 180px; }
  .title { font-size: 20px; font-weight: 700; color: var(--primary-text-color); }
  .sub { font-size: 13px; color: var(--secondary-text-color); margin-top: 2px; }
  .arm { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .lock { display: inline-flex; align-items: center; border-radius: 999px; --t: var(--secondary-text-color); background: var(--hero-surface); }
  .lock.good { --t: var(--success-color); }
  .lock.warn { --t: var(--warning-color); }
  .lock.bad { --t: var(--error-color); }
  .lk { font: var(--ds-label); border: 0; background: none; cursor: pointer; color: var(--primary-text-color); display: inline-flex; align-items: center; gap: 6px; min-height: var(--ds-touch); padding: 0 10px 0 14px; }
  .lk ha-icon { --mdc-icon-size: 18px; color: var(--t); }
  .lock .btn { background: none; color: var(--primary-text-color); border-left: 1px solid var(--divider-color); border-radius: 0 999px 999px 0; padding: 0 14px 0 10px; }
  .lock .btn.confirm { background: var(--warning-color); color: #000; border-color: transparent; }
  .btn { font: var(--ds-label); border: 0; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; min-height: var(--ds-touch); padding: 0 var(--ds-space-4); border-radius: 999px; touch-action: manipulation; color: var(--primary-text-color); background: var(--secondary-background-color); }
  .btn ha-icon { --mdc-icon-size: 18px; }
  .btn.on { background: var(--hero-surface); }
  .btn.on ha-icon { color: var(--c); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .card { --hero-surface: color-mix(in srgb, var(--primary-text-color) 7%, transparent); }
  .chip { max-width: 100%; border: 0; cursor: pointer; min-height: 32px; padding-inline: 10px 12px; gap: 6px; text-align: left; touch-action: manipulation; --tint: var(--secondary-text-color); background: var(--hero-surface); color: var(--primary-text-color); }
  .chip ha-icon { --mdc-icon-size: 16px; color: var(--tint); }
  .chip.amber, .chip.warn { --tint: var(--warning-color); }
  .chip.bad { --tint: var(--error-color); }
  .chip.pulse { animation: pulse 1.6s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity: 0.55; } }
  .lbl { white-space: nowrap; font-weight: 500; }
  .detail { font-weight: 400; color: var(--secondary-text-color); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dead { display: flex; flex-wrap: wrap; gap: 0 var(--ds-space-4); margin-top: 10px; font-size: 12px; }
  .link { font: inherit; border: 0; padding: var(--ds-space-3) 0; background: none; cursor: pointer; color: var(--secondary-text-color); text-decoration: underline; }
`;

const own = sheet(STYLE);

class SecurityStatusCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._html = "";
    this._showDead = false;
    if (!this.shadowRoot) mount(this, tokens, primitives, own);
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  connectedCallback() {
    this._timer = setInterval(() => this._hass && this._render(), 30000);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    clearTimeout(this._confirmTimer);
  }

  set hass(hass) {
    this._hass = hass;
    if (this._popupCard) this._popupCard.hass = hass;
    if (this._config) this._render();
  }

  _render() {
    this._model = secModel(this._hass.states, (id) => areaFor(this._hass, id, this._config), Date.now(), this._config);
    const html = secHtml(this._model, this._showDead, this._confirm);
    if (html !== this._html) {
      this._html = html;
      this.shadowRoot.innerHTML = `<ha-card>${html}</ha-card>`;
      for (const el of this.shadowRoot.querySelectorAll("[data-act]")) el.addEventListener("click", () => this._tap(el));
    }
    const shot = this.shadowRoot.querySelector(".shot");
    if (shot) shot.style.backgroundImage = `url(${JSON.stringify(this._model.seen.url)})`;
  }

  _moreInfo(entityId) {
    moreInfo(this, entityId);
  }

  _tap(el) {
    const m = this._model;
    const act = el.dataset.act;
    if (act === "more") return this._moreInfo(el.dataset.id);
    if (act === "dead") {
      this._showDead = !this._showDead;
      this._html = "";
      return this._render();
    }
    if (act === "shot") return this._moreInfo(m.seen.id);
    if (act === "lock") return this._lockTap(m.lock);
    if (act === "pets") return this._hass.callService("input_boolean", "toggle", { entity_id: m.pets.id });
    if (act === "false") return this._openAlarmo(m.alarm, [], m.armMode.replace("armed_", "").replace("custom_bypass", "custom"));
    if (act === "alarm") return this._openAlarmo(m.alarm, m.astate === "disarmed" ? m.open : []);
  }

  _lockTap(l) {
    clearTimeout(this._confirmTimer);
    if (l.state === "locked" && !this._confirm) {
      this._confirm = true;
      this._confirmTimer = setTimeout(() => {
        this._confirm = false;
        this._render();
      }, 4000);
      return this._render();
    }
    this._confirm = false;
    this._hass.callService("lock", l.state === "locked" ? "unlock" : "lock", { entity_id: l.id });
    this._render();
  }

  async _openAlarmo(entity, open = [], rearm = "") {
    if (this._overlay) return;
    if (!document.getElementById("ssc-style")) {
      const st = document.createElement("style");
      st.id = "ssc-style";
      st.textContent = `
        .ssc-overlay { position: fixed; inset: 0; z-index: 9; background: color-mix(in srgb, black 60%, transparent); display: flex; align-items: center; justify-content: center; padding: 16px; }
        .ssc-sheet { width: min(420px, 100%); max-height: 92vh; overflow: auto; background: var(--card-background-color); border-radius: 16px; padding: 8px 8px 12px; box-sizing: border-box; }
        .ssc-head { display: flex; justify-content: flex-end; }
        .ssc-force { padding: 4px 16px 8px; display: grid; gap: 12px; }
        .ssc-force h3 { margin: 0; font-size: 18px; }
        .ssc-force p { margin: 0; color: var(--secondary-text-color); font-size: 14px; }
        .ssc-force input { font-size: 22px; letter-spacing: 6px; text-align: center; padding: 10px; border-radius: 10px; border: 1px solid var(--divider-color); background: transparent; color: var(--primary-text-color); }
        .ssc-force .row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .ssc-force button { padding: 12px; border-radius: 10px; border: 0; font-size: 15px; cursor: pointer; background: var(--primary-color); color: var(--text-primary-color); }
        .ssc-force .err { color: var(--error-color); min-height: 1em; }
        .ssc-close { background: none; border: 0; color: var(--secondary-text-color); font-size: 26px; line-height: 1; cursor: pointer; padding: 4px 10px; }`;
      document.head.appendChild(st);
    }
    let card;
    if (rearm) {
      card = document.createElement("div");
      card.className = "ssc-force";
      card.innerHTML = `<h3>False alarm?</h3><p>Disarms, then re-arms ${esc(rearm)}. Open sensors will be bypassed.</p><input type="password" inputmode="numeric" autocomplete="off" placeholder="PIN"><div class="err"></div><button>Silence and re-arm</button>`;
      const btn = card.querySelector("button");
      btn.addEventListener("click", async () => {
        const code = card.querySelector("input").value;
        const state = () => this._hass.states[entity].state;
        btn.disabled = true;
        try {
          await this._hass.callService("alarm_control_panel", "alarm_disarm", { entity_id: entity, code });
          await new Promise((r) => setTimeout(r, 2000));
          if (state() !== "disarmed") throw new Error("Not disarmed. Check the PIN.");
          await this._hass.callService("script", "alarm_force_arm", { mode: rearm, title: "False alarm cleared" });
          if (!state().startsWith("armed_")) throw new Error("Disarmed, but it did not re-arm. Escalation started.");
          this._overlay.querySelector(".ssc-close").click();
        } catch (err) {
          card.querySelector(".err").textContent = err.message || "Could not re-arm";
        } finally {
          btn.disabled = false;
        }
      });
    } else if (open.length) {
      card = document.createElement("div");
      card.className = "ssc-force";
      card.innerHTML = `<h3>Arm with sensors open?</h3><p>${open.map((o) => esc(o.name)).join(", ")} will be bypassed.</p><input type="password" inputmode="numeric" autocomplete="off" placeholder="PIN"><div class="err"></div><div class="row"><button data-mode="night">Night</button>${this._model?.pets?.on ? `<button data-mode="custom">Away 🐾</button>` : `<button data-mode="away">Away</button>`}<button data-mode="vacation">Vacation</button></div>`;
      card.addEventListener("click", async (e) => {
        const b = e.target.closest("button[data-mode]");
        if (!b) return;
        try {
          await this._hass.callService("alarmo", "arm", { entity_id: entity, mode: b.dataset.mode, force: true, code: card.querySelector("input").value });
          this._overlay.querySelector(".ssc-close").click();
        } catch (err) {
          card.querySelector(".err").textContent = err.message || "Could not arm";
        }
      });
    } else {
      const helpers = await window.loadCardHelpers();
      card = await helpers.createCardElement({ type: "custom:alarmo-card", entity, states: this._model?.pets?.on ? { armed_away: { hide: true }, armed_custom_bypass: { button_label: "Away 🐾", button_icon: "mdi:paw", state_label: "Armed with pets" } } : { armed_custom_bypass: { hide: true, state_label: "Armed with pets" } } });
      card.hass = this._hass;
    }
    const ov = document.createElement("div");
    ov.className = "ssc-overlay";
    ov.innerHTML = '<div class="ssc-sheet" role="dialog" aria-modal="true"><div class="ssc-head"><button class="ssc-close" aria-label="Close">×</button></div></div>';
    ov.querySelector(".ssc-sheet").appendChild(card);
    const close = () => {
      document.removeEventListener("keydown", onKey);
      ov.remove();
      this._overlay = null;
      this._popupCard = null;
    };
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    ov.addEventListener("click", (e) => {
      if (e.target === ov) close();
    });
    ov.querySelector(".ssc-close").addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    document.body.appendChild(ov);
    this._overlay = ov;
    this._popupCard = open.length || rearm ? null : card;
  }
}

if (typeof customElements !== "undefined" && !customElements.get("security-status-card")) {
  customElements.define("security-status-card", SecurityStatusCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "security-status-card", name: "Security status card", description: "House state, open items with durations and arm controls." });
}

if (typeof module !== "undefined") {
  module.exports = { secModel, secHtml, ago };
}
