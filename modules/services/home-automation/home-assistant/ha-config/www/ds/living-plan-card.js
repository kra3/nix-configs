import { sheet, tokens } from "./tokens.js?v=@localVersion@";
import { primitives } from "./primitives.js?v=@localVersion@";
import { cameraMotion } from "./areas.js?v=@localVersion@";
import { drill, mount, moreInfo } from "./dom.js?v=@localVersion@";
import { livingHtml, livingSheet } from "./living-plan.js?v=@localVersion@";

const OPEN_CLASSES = ["door", "window", "garage_door", "opening"];
const GONE = ["unknown", "unavailable"];
const NOT_PERSON = /_(cat|dog|all)_occupancy$/;
const PERSON = /^binary_sensor\..*_person_occupancy$/;
const personFor = (id, away, states) => !PERSON.test(id) || !!states["camera." + id.slice(14, -17)] !== away;
const SOUND = /^binary_sensor\.(.+)_(glass|shatter|scream|fire_alarm)_sound$/;

function areaFor(hass, id, cfg) {
  const over = cfg && cfg.area_override && cfg.area_override[id];
  if (over) return over;
  const e = hass.entities && hass.entities[id];
  const dev = e && e.device_id && hass.devices && hass.devices[e.device_id];
  const areaId = (e && e.area_id) || (dev && dev.area_id);
  return (areaId && hass.areas && hass.areas[areaId] && hass.areas[areaId].name) || "";
}

function badgeFor(s, armed) {
  const id = s.entity_id;
  const name = s.attributes.friendly_name || id;
  if (id.startsWith("camera.")) return { id, name, icon: "mdi:cctv", tone: GONE.includes(s.state) ? "dead" : "cam", kind: "camera" };
  if (id.startsWith("lock.")) {
    if (GONE.includes(s.state)) return { id, name, icon: "mdi:lock-alert", tone: "dead", kind: "lock" };
    const bad = ["unlocked", "open", "jammed"].includes(s.state);
    return { id, name, icon: bad ? "mdi:lock-open-variant" : "mdi:lock", tone: bad ? "open" : "ok", kind: "lock" };
  }
  const cls = s.attributes.device_class;
  const win = cls === "window";
  if (GONE.includes(s.state)) return { id, name, icon: "mdi:help-circle-outline", tone: "dead", kind: "opening" };
  const on = s.state === "on";
  return {
    id,
    name,
    icon: win ? (on ? "mdi:window-open-variant" : "mdi:window-closed-variant") : on ? "mdi:door-open" : "mdi:door-closed",
    tone: on ? (armed ? "alert" : "open") : "ok",
    kind: "opening",
  };
}

function planModel(states, areaOf, cfg, camMotion = () => false) {
  const all = Object.values(states);
  const alarm = cfg.alarm ? states[cfg.alarm] : all.find((s) => s.entity_id.startsWith("alarm_control_panel."));
  const away = !!alarm && ["armed_away", "armed_vacation", "armed_custom_bypass"].includes(alarm.state);
  const armed = !!alarm && (alarm.state.startsWith("armed_") || ["triggered", "pending"].includes(alarm.state));
  const rooms = (cfg.rooms || []).map((r) => {
    const areas = new Set([].concat(r.areas || r.area || []));
    const extra = new Set(r.entities || []);
    const mine = all.filter((s) => extra.has(s.entity_id) || (areas.has(areaOf(s.entity_id)) && !(cfg.hide || []).includes(s.entity_id)));
    const badges = mine
      .filter((s) => {
        const id = s.entity_id;
        if (id.startsWith("camera.") || id.startsWith("lock.")) return true;
        return id.startsWith("binary_sensor.") && OPEN_CLASSES.includes(s.attributes.device_class);
      })
      .map((s) => badgeFor(s, armed))
      .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
    const presenceIds = new Set([
      ...(r.presence || []),
      ...mine.filter((s) => s.entity_id.startsWith("binary_sensor.") && ["occupancy", "presence", "motion"].includes(s.attributes.device_class) && !NOT_PERSON.test(s.entity_id) && !camMotion(s.entity_id) && personFor(s.entity_id, away, states)).map((s) => s.entity_id),
    ]);
    const occupied = [...presenceIds].some((id) => states[id] && states[id].state === "on");
    const person = mine.some((s) => PERSON.test(s.entity_id) && personFor(s.entity_id, away, states) && s.state === "on");
    const isGroup = (s) => !!(s.attributes.entity_id || s.attributes.group_entities || s.attributes.is_hue_group);
    const lights = mine.filter((s) => s.entity_id.startsWith("light.") && !isGroup(s));
    const group = mine.find((s) => s.entity_id.startsWith("light.") && isGroup(s));
    const on = lights.filter((s) => s.state === "on");
    const glow = on.length ? Math.max(...on.map((s) => (s.attributes.brightness == null ? 255 : s.attributes.brightness))) / 255 : 0;
    const posOf = cfg.positions || {};
    for (const b of badges) if (posOf[b.id]) (b.pos = posOf[b.id]), (b.swing = (cfg.swing || {})[b.id]);
    const status = badges.some((b) => b.tone === "alert") ? "alert" : badges.some((b) => b.tone === "open") ? "open" : occupied ? "occ" : "";
    if (person) for (const b of badges) if (b.kind === "camera") b.seen = true;
    return { climate: { comfort: r.comfort, temperature: r.temperature, humidity: r.humidity, dew: r.dew, approx: r.approx }, comfort: r.comfort ? states[r.comfort]?.state || "" : "", name: r.name || [...areas][0] || "", short: r.short, rect: r.rect, outdoor: !!r.outdoor, badges, occupied, person, status, lights: lights.map((s) => s.entity_id), group: group?.entity_id, lit: on.length, glow };
  });
  for (const s of all) {
    const hit = SOUND.exec(s.entity_id);
    if (!hit || s.state !== "on") continue;
    for (const r of rooms) for (const b of r.badges) if (b.id === "camera." + hit[1]) b.heard = hit[2].replace("_", " ");
  }
  return { rooms, armed };
}

const STYLE = `
  :host { display: block; }
  ha-card { padding: 10px; }
  .plan { position: relative; width: 100%; container: plan / inline-size; }
  .room { position: absolute; box-sizing: border-box; border: 2px solid var(--divider-color); background: var(--secondary-background-color); border-radius: 4px; padding: 3px 5px; overflow: hidden; container: room / inline-size; }
  .plan.img::before { content: ""; position: absolute; inset: 0; background: var(--secondary-text-color); opacity: 0.6; -webkit-mask: var(--img) center / 100% 100% no-repeat; mask: var(--img) center / 100% 100% no-repeat; }
  .plan.img .room { border: 0; background: transparent; border-radius: 0; }
  .plan.img .room.lit { background: radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--state-light-active-color) calc(var(--glow) + 8%), transparent), color-mix(in srgb, var(--state-light-active-color) var(--glow), transparent)); }
  .plan.img .room.tog { cursor: pointer; }
  .plan.img .room.occ .nm { color: var(--primary-color); }
  .room.out { background: transparent; border-style: dashed; opacity: 0.8; }
  .room.occ { background: color-mix(in srgb, var(--primary-color) 20%, var(--secondary-background-color)); }
  .room.open { border-color: var(--warning-color); }
  .room.alert { border-color: var(--error-color); background: color-mix(in srgb, var(--error-color) 14%, var(--secondary-background-color)); }
  .nm { font-size: 11px; font-weight: 600; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dot { display: inline-block; width: 9px; height: 9px; margin-left: 5px; border-radius: 50%; background: var(--primary-color); animation: beat 2s ease-in-out infinite; }
  @keyframes beat { 50% { box-shadow: 0 0 0 4px color-mix(in srgb, var(--primary-color) 30%, transparent); } }
  .bs { display: flex; flex-wrap: wrap; gap: 2px; margin-top: 2px; }
  .b { position: relative; border: 0; padding: 2px; border-radius: 6px; cursor: pointer; background: transparent; color: var(--secondary-text-color); line-height: 0; }
  .b ha-icon { --mdc-icon-size: 20px; }
  .b::after { content: ""; position: absolute; inset: calc((100% - var(--ds-touch)) / 2); }
  .b:focus-visible, .sw button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .b.open { color: var(--warning-color); background: color-mix(in srgb, var(--warning-color) 18%, transparent); }
  .b.alert { color: var(--error-color); background: color-mix(in srgb, var(--error-color) 18%, transparent); }
  .b.cam { color: var(--primary-color); }
  .b.heard { outline: 2px dashed var(--error-color); outline-offset: 1px; border-radius: 50%; }
  .b.dead { opacity: 0.45; }
  .b.w { position: absolute; transform: translate(-50%, -50%); z-index: 1; padding: 0; background: none; color: var(--secondary-text-color); opacity: 0.6; border-radius: 50%; }
  .b.w ha-icon { --mdc-icon-size: 15px; }
  .b.w.open { opacity: 1; color: var(--warning-color); background: none; }
  .b.w.alert { opacity: 1; color: var(--error-color); background: none; }
  .b.w.dead { opacity: 0.3; }
  .b.w.seen { opacity: 1; color: var(--error-color); box-shadow: 0 0 0 3px color-mix(in srgb, var(--error-color) 22%, transparent); }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 8px; font-size: 11px; color: var(--secondary-text-color); }
  .legend .k { display: inline-block; width: 10px; height: 10px; margin-right: 5px; border-radius: 3px; vertical-align: -1px; }
  .k.occ { background: var(--primary-color); border-radius: 50%; width: 7px; height: 7px; margin: 0 7px 0 1.5px; }
  .k.open { background: var(--warning-color); border-radius: 50%; }
  .k.alert { background: var(--error-color); border-radius: 50%; }
  .k.lit { background: color-mix(in srgb, var(--state-light-active-color) 45%, transparent); }
  .legend .k.cam { --mdc-icon-size: 15px; width: 15px; height: 15px; margin-right: 4px; vertical-align: -3px; background: none; color: var(--secondary-text-color); opacity: 0.6; }
  .k.heard { border: 2px dashed var(--error-color); border-radius: 50%; width: 6px; height: 6px; }
  @container plan (max-width: 560px) {
    .nm { font-size: 9px; }
    .room { padding: 2px 3px; }
    .b { padding: 1px; }
    .b ha-icon { --mdc-icon-size: 16px; }
  }
  @container room (max-width: 64px) { .nm { font-size: 8px; } }
  @container room (max-width: 34px) { .nm { display: none; } .b ha-icon { --mdc-icon-size: 14px; } }
`;

const own = sheet(STYLE);

class LivingPlanCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._html = "";
    if (!this.shadowRoot) mount(this, tokens, primitives, own, livingSheet);
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  set hass(hass) {
    this._hass = hass;
    if (this._popupCard) this._popupCard.hass = hass;
    if (this._config) this._render();
  }

  async _openCamera(id) {
    const base = this._config.camera_card;
    const cameras = (base.cameras || []).filter((c) => c.camera_entity === id);
    if (this._overlay || !cameras.length) return;
    if (!document.getElementById("spc-style")) {
      const st = document.createElement("style");
      st.id = "spc-style";
      st.textContent = `
        .spc-overlay { position: fixed; inset: 0; z-index: 9; background: color-mix(in srgb, black 60%, transparent); display: flex; align-items: center; justify-content: center; padding: 16px; }
        .spc-sheet { width: min(900px, 100%); max-height: 92vh; overflow: auto; background: var(--card-background-color); border-radius: 16px; padding: 8px; box-sizing: border-box; }
        .spc-head { display: flex; justify-content: flex-end; }
        .spc-close { background: none; border: 0; color: var(--secondary-text-color); font-size: 26px; line-height: 1; cursor: pointer; padding: 4px 10px; }`;
      document.head.appendChild(st);
    }
    const detail = { ...base, type: "custom:advanced-camera-card", cameras, view: { ...(base.view || {}), default: "live" } };
    if (drill(this, detail)) return;
    const helpers = await window.loadCardHelpers();
    const card = await helpers.createCardElement(detail);
    card.hass = this._hass;
    const ov = document.createElement("div");
    ov.className = "spc-overlay";
    ov.innerHTML = '<div class="spc-sheet" role="dialog" aria-modal="true"><div class="spc-head"><button class="spc-close" aria-label="Close">×</button></div></div>';
    ov.querySelector(".spc-sheet").appendChild(card);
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
    ov.querySelector(".spc-close").addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    document.body.appendChild(ov);
    this._overlay = ov;
    this._popupCard = card;
  }

  _render() {
    const cfg = this._config;
    const model = planModel(this._hass.states, (id) => areaFor(this._hass, id, cfg), cfg, (id) => cameraMotion(this._hass, id));
    const html = livingHtml(model, cfg, this._hass, new Date(), !["lights", "comfort"].includes(cfg.layer));
    if (html === this._html) return;
    this._html = html;
    const was = new Map([...this.shadowRoot.querySelectorAll(".room[data-room]")].map((el) => [el.dataset.room, el.classList.contains("lit")]));
    this.shadowRoot.innerHTML = `<ha-card>${html}</ha-card>`;
    const rooms = [...this.shadowRoot.querySelectorAll(".room[data-room]")];
    for (const el of rooms) {
      const flip = was.get(el.dataset.room);
      if (flip !== undefined && flip !== el.classList.contains("lit")) {
        el.classList.toggle("lit", flip);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.toggle("lit", !flip)));
      }
    }
    const detail = (r) => {
      const climate = cfg.layer === "comfort" ? Object.fromEntries(Object.entries(r.climate).filter(([, v]) => v)) : {};
      const variables = { name: r.name, ...(r.group || r.lights[0] ? { light: r.group || r.lights[0] } : {}), ...climate };
      const fallback = climate.temperature || r.lights[0];
      if (!drill(this, { type: "custom:streamline-card", template: "room_detail", variables }) && fallback) moreInfo(this, fallback);
    };
    const open = (el) => {
      const r = model.rooms.find((x) => x.name === el.dataset.room);
      if (cfg.layer === "lights" && r.lights.length) return this._hass.callService("light", "toggle", { entity_id: r.lights });
      detail(r);
    };
    const touch = parseFloat(getComputedStyle(this).getPropertyValue("--ds-touch")) || 44;
    const near = (e, el) => {
      if (!e.detail) return el;
      const box = rooms.map((x) => [x, x.getBoundingClientRect()]);
      const inside = box.find(([, b]) => e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom);
      if (inside) return inside[0];
      const dist = ([, b]) => Math.hypot(e.clientX - (b.left + b.right) / 2, e.clientY - (b.top + b.bottom) / 2);
      const hit = box.filter(([, b]) => Math.abs(e.clientX - (b.left + b.right) / 2) <= Math.max(b.width, touch) / 2 && Math.abs(e.clientY - (b.top + b.bottom) / 2) <= Math.max(b.height, touch) / 2);
      return hit.length ? hit.sort((a, b) => dist(a) - dist(b))[0][0] : el;
    };
    for (const el of rooms) {
      let held = false;
      let timer;
      const cancel = () => clearTimeout(timer);
      if (cfg.layer === "lights") {
        el.addEventListener("pointerdown", (e) => {
          held = false;
          const target = near(e, el);
          timer = setTimeout(() => {
            held = true;
            detail(model.rooms.find((x) => x.name === target.dataset.room));
          }, 500);
        });
        for (const ev of ["pointerup", "pointerleave", "pointercancel"]) el.addEventListener(ev, cancel);
        el.addEventListener("contextmenu", (e) => e.preventDefault());
      }
      el.addEventListener("click", (e) => (held ? (held = false) : open(near(e, el))));
    }
    const more = (entityId) => moreInfo(this, entityId);
    for (const el of this.shadowRoot.querySelectorAll(".b")) el.addEventListener("click", () => (el.dataset.id.startsWith("camera.") && cfg.camera_card ? this._openCamera(el.dataset.id) : more(el.dataset.id)));
  }
}

if (!customElements.get("living-plan-card")) {
  customElements.define("living-plan-card", LivingPlanCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "living-plan-card", name: "Living plan", description: "Floor plan with sun, rooms, openings, and with security: cameras, locks and armed state." });
}
