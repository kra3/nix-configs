import { sheet, tokens } from "./tokens.js?v=80";
import { esc, formatValue, moreInfo, mount } from "./dom.js?v=80";

const own = sheet(`
:host { display: block; }
.path { display: flex; align-items: flex-start; padding: var(--ds-space-4) var(--ds-space-3); background: var(--ha-card-background, var(--card-background-color));
  border-radius: var(--ds-radius-tile); border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color)); }
button.n { flex: none; display: flex; flex-direction: column; align-items: center; gap: var(--ds-space-1); width: 64px; padding: 0; border: 0; background: none;
  color: inherit; font: var(--ds-label); cursor: pointer; touch-action: manipulation; }
button.n:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: var(--ds-space-2); }
.dot { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; --mdc-icon-size: 20px;
  color: var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--c) 45%, transparent); }
.nm { color: var(--secondary-text-color); white-space: nowrap; }
.l { flex: 1; min-width: 24px; display: flex; flex-direction: column; align-items: center; gap: var(--ds-space-1); padding-top: 19px; }
.ln { width: 100%; height: 2px; border-radius: 1px; background: var(--c); }
.ln.bad { background: repeating-linear-gradient(90deg, var(--c) 0 6px, transparent 6px 10px); }
.lt { font: 400 11px/1.3 var(--ds-font); color: var(--secondary-text-color); text-align: center; font-variant-numeric: tabular-nums; }
`);

const OK = "var(--success-color, #4caf50)";
const BAD = "var(--error-color)";
const IDLE = "var(--disabled-text-color, #888)";
const dead = (s) => !s || s.state === "unavailable" || s.state === "unknown";

// Nodes left to right with the links between them; red where the chain breaks.
class NetworkPathCard extends HTMLElement {
  constructor() {
    super();
    this._root = mount(this, tokens, own);
  }

  setConfig(c) {
    if (!Array.isArray(c?.nodes) || c.nodes.length < 2) throw new Error("network-path-card: at least two nodes are required");
    this._config = c;
    this._key = null;
  }

  getCardSize() { return 2; }
  getGridOptions() { return { columns: "full", min_columns: 6 }; }

  set hass(h) {
    const { nodes, links = [] } = this._config;
    const up = nodes.map((n) => { const s = h.states[n.entity]; return !dead(s) && (!n.ok || n.ok.includes(s.state)); });
    const ls = links.map((l, i) => {
      const p = l.problem && h.states[l.problem];
      const bad = !up[i] || !up[i + 1] || (p && p.state === "on");
      const s = l.entity && h.states[l.entity];
      const v = !s || dead(s) ? "" : isNaN(s.state) ? s.state : formatValue(s, l).text;
      return { bad, text: [l.label, v].filter(Boolean).join(" ") };
    });
    const key = JSON.stringify([up, ls]);
    if (key === this._key) return;
    this._key = key;
    let html = "";
    nodes.forEach((n, i) => {
      html += `<button class="n" data-i="${i}" aria-label="${esc(n.name)} ${up[i] ? "online" : "offline"}"><span class="dot" style="--c:${up[i] ? OK : BAD}"><ha-icon icon="${esc(n.icon)}"></ha-icon></span><span class="nm">${esc(n.name)}</span></button>`;
      const l = ls[i];
      if (i < nodes.length - 1) html += `<div class="l"><div class="ln${l?.bad ? " bad" : ""}" style="--c:${l?.bad ? BAD : up[i] ? OK : IDLE}"></div>${l?.text ? `<div class="lt">${esc(l.text)}</div>` : ""}</div>`;
    });
    const box = document.createElement("div");
    box.className = "path";
    box.innerHTML = html;
    box.querySelectorAll("button.n").forEach((b) => b.addEventListener("click", () => moreInfo(this, nodes[b.dataset.i].entity)));
    this._root.replaceChildren(box);
  }
}

if (!customElements.get("network-path-card")) {
  customElements.define("network-path-card", NetworkPathCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "network-path-card", name: "Network path", description: "Devices in a chain, showing where a connection breaks." });
}
