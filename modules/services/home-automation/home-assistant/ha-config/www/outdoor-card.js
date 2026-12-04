// Outdoor now: temperature and condition, feels like / humidity / dew point, tonight's low and the airing window.

const ICONS = { "clear-night": "night", partlycloudy: "partly-cloudy", "snowy-rainy": "snowy-rainy", exceptional: "cloudy-alert" };
const NONE = ["No good window", "unavailable", "unknown"];

const STYLE = `
  :host { display: block; }
  ha-card { padding: 14px 16px; height: 100%; box-sizing: border-box; }
  .top { display: flex; align-items: center; gap: 12px; }
  .top ha-icon { --mdc-icon-size: 40px; color: #9fa8ff; }
  .t { font-size: 34px; font-weight: 700; line-height: 1.1; color: var(--primary-text-color); }
  .t span { font-size: 14px; font-weight: 600; color: var(--secondary-text-color); margin-left: 2px; }
  .c { font-size: 14px; color: var(--secondary-text-color); }
  .facts { margin-top: 10px; font-size: 13px; color: var(--secondary-text-color); }
  .facts b, .r b { color: var(--primary-text-color); font-weight: 600; }
  .rows { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--divider-color); display: grid; gap: 8px; }
  .r { display: flex; align-items: flex-start; gap: 8px; font-size: 14px; color: var(--secondary-text-color); }
  .r ha-icon { --mdc-icon-size: 18px; color: var(--c, var(--secondary-text-color)); flex: none; }
  .n { display: block; font-size: 12px; margin-top: 2px; }
`;

// A window starting earlier in the day than now must be tomorrow's.
const tomorrow = (w, now = new Date()) => { const m = /^(\d{2}):(\d{2})/.exec(w); return !!m && +m[1] * 60 + +m[2] < now.getHours() * 60 + now.getMinutes() - 59; };
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

class OutdoorCard extends HTMLElement {
  setConfig(c) {
    if (!c || !c.temperature) throw new Error("outdoor-card: temperature is required");
    this._config = c;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
  }

  getCardSize() {
    return 3;
  }

  set hass(hass) {
    this._hass = hass;
    const c = this._config;
    const st = (id) => (id ? hass.states[id] : undefined);
    const num = (id, d = 1) => {
      const s = st(id);
      const v = s ? parseFloat(s.state) : NaN;
      return isFinite(v) ? v.toLocaleString(hass.language, { minimumFractionDigits: d, maximumFractionDigits: d }) : null;
    };
    const w = st(c.weather);
    const cond = w && !["unavailable", "unknown"].includes(w.state) ? w.state : null;
    const condText = cond ? (hass.formatEntityState ? hass.formatEntityState(w) : cond) : "";
    const icon = cond ? `mdi:weather-${ICONS[cond] || cond}` : "mdi:thermometer";
    const temp = num(c.temperature);
    const facts = [
      num(c.feels) !== null && `Feels like <b>${num(c.feels)} °C</b>`,
      num(c.humidity, 0) !== null && `Humidity <b>${num(c.humidity, 0)} %</b>`,
      num(c.dew) !== null && `Dew point <b>${num(c.dew)} °C</b>`,
    ].filter(Boolean);
    const rows = [];
    if (num(c.low) !== null) {
      const lo = parseFloat(st(c.low).state), inn = st(c.inside) ? parseFloat(st(c.inside).state) : NaN;
      const gap = isFinite(inn) && inn > lo ? ` · ${(inn - lo).toLocaleString(hass.language, { maximumFractionDigits: 1 })} °C colder than inside` : "";
      rows.push(`<div class="r" style="--c:var(--info-color)"><ha-icon icon="mdi:weather-night"></ha-icon><span>Low today <b>${num(c.low)} °C</b>${gap}</span></div>`);
    }
    const v = st(c.ventilation);
    const act = v?.attributes?.action;
    if (act === "air_out" || act === "air_out_briefly") {
      const who = String(v.state).split(": ").slice(1).join(": ").replace(/ \+(\d+)$/, " and $1 more");
      rows.push(`<div class="r" style="--c:var(--info-color)"><ha-icon icon="mdi:window-open-variant"></ha-icon><span>${esc(who)} now: <b>air out${act === "air_out_briefly" ? " briefly" : ""}</b></span></div>`);
    }
    const a = st(c.airing);
    if (a) {
      const none = NONE.includes(a.state);
      const note = a.attributes.note ? `<span class="n">${esc(a.attributes.note)}</span>` : "";
      rows.push(`<div class="r" style="--c:${none ? "var(--secondary-text-color)" : "var(--info-color)"}"><ha-icon icon="mdi:window-open-variant"></ha-icon><span>Whole house: ${none ? "no airing window in the next 24 h" : `<b>${esc(a.state)}</b>${tomorrow(a.state) ? " tomorrow" : ""}`}${note}</span></div>`);
    }
    const html =
      `<ha-card><div class="top"><ha-icon icon="${icon}"></ha-icon><div><div class="t">${temp ?? "–"}<span>°C</span></div><div class="c">${esc(condText)}</div></div></div>` +
      (facts.length ? `<div class="facts">${facts.join(" · ")}</div>` : "") +
      (rows.length ? `<div class="rows">${rows.join("")}</div>` : "") +
      `</ha-card>`;
    if (html === this._html) return;
    this._html = html;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>${html}`;
  }
}

customElements.define("outdoor-card", OutdoorCard);
