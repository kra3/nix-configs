import { sheet, tokens } from "./tokens.js?v=16";
import { primitives } from "./primitives.js?v=16";
import { drill, mount } from "./dom.js?v=16";
import { pickSet } from "./layout.js?v=16";
import { situation, inputFromHass, DEFAULT_CONFIG } from "./situation.js?v=16";

const own = sheet(`
:host { display: block; }
:host([hidden]) { display: none; }
.acts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 80px), 1fr)); gap: var(--ds-gap); }
.act { display: flex; flex-direction: column; justify-content: center; align-items: center; gap: var(--ds-space-1); min-height: 72px; box-sizing: border-box; padding: var(--ds-space-2); border: 0; text-align: center;
  border-radius: var(--ds-radius-tile); background: color-mix(in srgb, var(--primary-color) 14%, var(--card-background-color)); color: var(--primary-text-color);
  font: var(--ds-title); cursor: pointer; touch-action: manipulation; transition: background var(--ds-motion-state) var(--ds-ease); }
.act:hover { background: color-mix(in srgb, var(--primary-color) 22%, var(--card-background-color)); }
.act:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
.act ha-icon { --mdc-icon-size: 24px; flex: none; color: var(--primary-color); }
.act span { min-width: 0; display: flex; flex-direction: column; align-items: center; }
.act small { font: var(--ds-body); color: var(--secondary-text-color); }
`);

const match = (h, w) => !w || w.entities.some((id) => { const s = h.states[id]?.state; return w.state_not !== undefined ? s !== undefined && s !== w.state_not : s === w.state; });

export const visibleActions = (h, actions) => actions.filter((a) => match(h, a.when));
export const countOn = (h, c) => (c.entities || []).filter((id) => h.states[id]?.state === c.state).length;

class ActionRowCard extends HTMLElement {
  constructor() {
    super();
    mount(this, tokens, primitives, own).innerHTML = `<div class="acts" role="group" aria-label="Quick actions"></div>`;
  }

  setConfig(c) {
    if (!c?.situations && !c?.default) throw new Error("action-row-card: situations or default is required");
    this._config = c;
    this._sit = c.situation_config;
    const s = { ...DEFAULT_CONFIG, ...this._sit };
    this._ids = [
      s.sun, s.openings, s.guestEntity, ...s.media, ...Object.values(s.lights), ...Object.values(s.laundry),
      ...Object.values(s.people).flatMap((p) => [p.person, p.eta, p.arriving, p.justLeft]),
      ...Object.values(c.situations || {}).concat(c.default || []).flat().flatMap((a) => [...(a.when?.entities || []), ...(a.count?.entities || [])]),
    ].filter(Boolean);
    this._key = null;
  }

  getCardSize() { return 1; }
  getGridOptions() { return { columns: "full", min_columns: 3 }; }

  set hass(h) {
    this._hass = h;
    if (!this._config) return;
    const minute = Math.floor(Date.now() / 6e4);
    const sig = this._ids.map((id) => h.states[id]?.state).join("|") + minute + h.user?.id;
    if (sig === this._sig) return;
    this._sig = sig;
    let key = "default";
    try { key = situation(inputFromHass(h, h.user?.id, this._sit)).key; } catch (e) { console.error(e); }
    const acts = visibleActions(h, pickSet(this._config.situations, key, this._config.default).cards).slice(0, 4);
    this.hidden = acts.length === 0;
    this.shadowRoot.querySelector(".acts").replaceChildren(...acts.map((a) => this._btn(a, h)));
  }

  _btn(a, h) {
    const b = document.createElement("button");
    b.className = "act";
    const n = a.count ? countOn(h, a.count) : 0;
    const sub = a.count && n ? `${n}${a.count.suffix || ""}` : "";
    b.setAttribute("aria-label", [a.name, sub].filter(Boolean).join(", "));
    const i = document.createElement("ha-icon");
    i.setAttribute("icon", a.icon);
    i.setAttribute("aria-hidden", "true");
    const t = document.createElement("span");
    t.textContent = a.name;
    if (sub) { const s = document.createElement("small"); s.textContent = sub; t.append(s); }
    b.append(i, t);
    b.addEventListener("click", () => this._run(a.tap || {}));
    return b;
  }

  _run(tap) {
    if (tap.navigate) {
      history.pushState(null, "", tap.navigate);
      window.dispatchEvent(new Event("location-changed"));
      return;
    }
    if (tap.detail) { drill(this, tap.detail); return; }
    if (tap.confirm && !window.confirm(tap.confirm)) return;
    const [domain, service] = tap.service.split(".");
    this._hass.callService(domain, service, tap.data || {}, tap.target);
  }
}

if (!customElements.get("action-row-card")) {
  customElements.define("action-row-card", ActionRowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "action-row-card", name: "Action row", description: "The few big actions that fit the current situation." });
}
