import { sheet, tokens } from "./tokens.js?v=35";
import { primitives } from "./primitives.js?v=35";
import { drillOr, formatValue, mount } from "./dom.js?v=35";

const own = sheet(`
:host { display: block; }
:host([hidden]) { display: none; }
.strip { container-type: inline-size; display: flex; flex-direction: column; padding: var(--ds-space-1) var(--ds-space-2); }
button.g { display: flex; align-items: center; gap: var(--ds-space-3); width: 100%; min-height: var(--ds-touch); box-sizing: border-box; padding: var(--ds-space-2) var(--ds-space-1);
  border: 0; border-top: 1px solid var(--divider-color); background: none; color: inherit; font: var(--ds-body); text-align: left; cursor: pointer; touch-action: manipulation; }
button.g:first-child { border-top: 0; }
button.g:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; border-radius: var(--ds-space-2); }
.ic { --mdc-icon-size: 20px; flex: none; color: var(--secondary-text-color); }
.vals { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ds-space-4); }
.v { font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
@container (max-width: 480px) { .vals.pairs { display: grid; grid-template-columns: repeat(2, max-content); } }
.v small { font-weight: 400; color: var(--secondary-text-color); font-size: inherit; }
.chev { --mdc-icon-size: 20px; flex: none; color: var(--secondary-text-color); }
`);

const glanceValue = (h, v) => v.entities
  ? { text: `${v.entities.filter((id) => h.states[id]?.state === (v.state || "on")).length}${v.suffix || ""}`, note: "" }
  : v.labels ? { text: v.labels[h.states[v.entity]?.state] ?? "–", note: "" } : formatValue(h.states[v.entity], v);

class GlanceStripCard extends HTMLElement {
  constructor() {
    super();
    mount(this, tokens, primitives, own).innerHTML = `<div class="tile strip"></div>`;
  }

  setConfig(c) {
    if (!Array.isArray(c?.rows) || !c.rows.length) throw new Error("glance-strip-card: rows is required");
    this._config = c;
    this._key = null;
  }

  getCardSize() { return this._config?.rows.length || 1; }
  getGridOptions() { return { columns: "full", min_columns: 3 }; }

  set hass(h) {
    const rows = this._config.rows.map((r) => r.values.map((v) => glanceValue(h, v)));
    const key = JSON.stringify(rows);
    if (key === this._key) return;
    this._key = key;
    this.shadowRoot.querySelector(".strip").replaceChildren(...this._config.rows.map((r, i) => this._row(r, rows[i])));
  }

  _row(r, vals) {
    const b = document.createElement("button");
    b.className = "g";
    const label = r.name || "";
    b.setAttribute("aria-label", [label, ...vals.map((v) => `${v.text}${v.note}`)].filter(Boolean).join(", "));
    const icon = document.createElement("ha-icon");
    icon.className = "ic";
    icon.setAttribute("icon", r.icon);
    icon.setAttribute("aria-hidden", "true");
    const box = document.createElement("span");
    box.className = r.pairs ? "vals pairs" : "vals";
    for (const v of vals) {
      const e = document.createElement("span");
      e.className = "v";
      e.append(v.text);
      if (v.note) { const n = document.createElement("small"); n.textContent = v.note; e.append(n); }
      box.append(e);
    }
    const chev = document.createElement("ha-icon");
    chev.className = "chev";
    chev.setAttribute("icon", "mdi:chevron-right");
    chev.setAttribute("aria-hidden", "true");
    b.append(icon, box, chev);
    b.addEventListener("click", () => {
      if (!r.navigate) return drillOr(this, r.detail, r.values[0].entity);
      history.pushState(null, "", r.navigate);
      window.dispatchEvent(new Event("location-changed"));
    });
    return b;
  }
}

if (!customElements.get("glance-strip-card")) {
  customElements.define("glance-strip-card", GlanceStripCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "glance-strip-card", name: "Glance strip", description: "One-line summaries that open their full card." });
}
