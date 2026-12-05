import { sheet, tokens } from "./tokens.js?v=@localVersion@";
import { primitives } from "./primitives.js?v=@localVersion@";
import { drillOr, mount, num, rowButton, rows as own } from "./dom.js?v=@localVersion@";
import { roomEntities } from "./areas.js?v=@localVersion@";

const extra = sheet(`
.row__v { display: grid; grid-template-columns: 3.2em 4.8em 4em 3.6em; justify-content: end; align-items: center; gap: 0 var(--ds-space-1); }
.val { display: inline-flex; align-items: center; justify-content: flex-start; gap: var(--ds-space-1); font-variant-numeric: tabular-nums; white-space: nowrap; }
.val.na { opacity: 0.4; }
.val ha-icon { --mdc-icon-size: 16px; color: var(--secondary-text-color); }
.val.on ha-icon { color: var(--state-light-active-color, var(--warning-color)); }
`);

class RoomRowsCard extends HTMLElement {
  constructor() {
    super();
    mount(this, tokens, primitives, own, extra).innerHTML = `<div class="tile"><div class="tile__label"></div><div class="rows"></div></div>`;
  }

  setConfig(c) {
    if (!Array.isArray(c?.rooms)) throw new Error("room-rows-card: rooms is required");
    this._config = c;
    this.shadowRoot.querySelector(".tile__label").textContent = c.title || "";
    this.shadowRoot.querySelector(".tile__label").hidden = !c.title;
    this._key = null;
  }

  getCardSize() { return this._config?.rooms.length || 1; }
  getGridOptions() { return { columns: "full", min_columns: 3 }; }

  set hass(h) {
    const uid = h.user?.id;
    const on = (ids) => ids.some((id) => h.states[id]?.state === "on");
    const quiet = (r) => !this._config.quiet || !(h.states[r.presence]?.state === "on" || h.states[r.lights]?.state === "on" || (r.area && ((a) => on([...a.lights, ...a.occupancy, ...a.motion]))(roomEntities(h, r.area))) || (r.also && h.states[r.also.entity]?.state === r.also.state) || r.pin_users?.includes(uid));
    const rows = this._config.rooms.filter(quiet).map((r) => ({ r, text: this._text(h, r) }));
    this.hidden = rows.length === 0;
    const key = JSON.stringify(rows.map((x) => [x.r.name, x.text]));
    if (key === this._key) return;
    this._key = key;
    this.shadowRoot.querySelector(".rows").replaceChildren(...rows.map(({ r, text }) => this._row(r, text)));
  }

  _text(h, r) {
    const a = r.area ? roomEntities(h, r.area) : null;
    const ids = (k) => (r[k] ? [r[k]] : a && a[k].length === 1 ? a[k] : []);
    // Relay-switched rooms (bath, toilet) have no light entity, so a switch named "light" in the area stands in, read-only.
    const lightIds = r.lights ? [r.lights] : a ? (a.lights.length ? a.lights : a.switches.filter((id) => /light/i.test(h.states[id].attributes.friendly_name || id))) : [];
    const ls = lightIds.map((id) => h.states[id]?.state);
    const NA = (icon, label) => [icon, "—", label, "na"];
    const parts = [];
    parts.push(!ls.length ? NA("mdi:lightbulb-outline", "No light")
      : ls.includes("on") ? ["mdi:lightbulb-on", "on", "Lights on", "on"]
      : ls.includes("off") ? ["mdi:lightbulb-outline", "off", "Lights off"]
      : ["mdi:lightbulb-question-outline", "unavailable", "Lights unavailable"]);
    const lx = num(h.states[ids("illuminance")[0]]);
    parts.push(lx !== null ? ["mdi:brightness-5", Math.round(lx) + " lx", "Illuminance"] : NA("mdi:brightness-5", "No illuminance"));
    const t = num(h.states[ids("temperature")[0]]);
    parts.push(t !== null ? ["mdi:thermometer", t.toFixed(1) + "°", "Temperature"] : NA("mdi:thermometer", "No temperature"));
    const hum = num(h.states[ids("humidity")[0]]);
    parts.push(hum !== null ? ["mdi:water-percent", Math.round(hum) + "%", "Humidity"] : NA("mdi:water-percent", "No humidity"));
    return parts;
  }

  _row(r, parts) {
    const b = rowButton(r.name, "");
    b.setAttribute("aria-label", [r.name, ...parts.filter((p) => p[3] !== "na").map(([, v, l]) => (l.startsWith("Lights") ? l : `${l} ${v}`))].join(", "));
    b.lastChild.replaceChildren(...parts.map(([icon, v, , cls]) => {
      const e = document.createElement("span");
      e.className = "val " + (cls || "");
      const i = document.createElement("ha-icon");
      i.setAttribute("icon", icon);
      i.setAttribute("aria-hidden", "true");
      e.append(i, v);
      return e;
    }));
    b.addEventListener("click", () => r.detail && drillOr(this, r.detail, r.lights || r.temperature));
    return b;
  }
}

if (!customElements.get("room-rows-card")) {
  customElements.define("room-rows-card", RoomRowsCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "room-rows-card", name: "Room rows", description: "Dense room rows that open a detail." });
}
