import { sheet, tokens } from "./tokens.js?v=@localVersion@";
import { esc, formatValue, moreInfo, mount } from "./dom.js?v=@localVersion@";

const ROW = 84;
const GAP = 12;
const own = sheet(`
:host { display: block; }
.panel { container-type: inline-size; background: var(--ha-card-background, var(--card-background-color)); border-radius: var(--ds-radius-tile);
  border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color)); overflow: hidden; }
.tree { display: grid; grid-template-columns: var(--cols); grid-auto-rows: ${ROW}px; row-gap: ${GAP}px; padding: var(--ds-space-3) var(--ds-space-3) var(--ds-space-2); }
button.n { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; touch-action: manipulation; min-width: 0; }
button.n:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: var(--ds-space-2); }
.dot { display: grid; place-items: center; width: 40px; height: 40px; margin-bottom: 2px; border-radius: 50%; --mdc-icon-size: 20px;
  color: var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--c) 45%, transparent); }
.nm { font: var(--ds-label); white-space: nowrap; }
.ip { font: 400 11px/1.3 var(--ds-font); color: var(--secondary-text-color); white-space: nowrap; font-variant-numeric: tabular-nums; }
.l { position: relative; min-width: 0; }
.ln { position: absolute; left: 0; right: 0; top: 19px; border-top: 2px solid var(--c); }
.el { position: absolute; left: 32px; right: 0; top: ${40 - ROW - GAP}px; height: ${ROW + GAP - 19}px; border: 0 solid var(--c);
  border-left-width: 2px; border-bottom-width: 2px; border-bottom-left-radius: 12px; }
.bad .ln, .bad .el { border-style: dashed; }
.lt { position: absolute; left: 4px; right: 4px; top: 26px; font: 400 11px/1.3 var(--ds-font); color: var(--secondary-text-color); text-align: center; font-variant-numeric: tabular-nums; }
.elb .lt { left: 68px; }
button.n.t { flex-direction: column-reverse; justify-content: flex-start; }
.l.t .ln { top: ${ROW - 23}px; }
.l.t .lt { top: ${ROW - 16}px; }
.elb.pt .el { top: ${-GAP - 2}px; height: ${GAP + 23}px; }
.kids > * { display: block; border-top: 1px solid var(--divider-color); --ha-card-background: transparent; --card-background-color: transparent;
  --ha-card-border-width: 0; --ha-card-box-shadow: none; --ha-card-border-radius: 0; }
.dv { border-top: 1px solid var(--divider-color); }
.dv > button { display: flex; width: 100%; align-items: center; gap: var(--ds-space-2); padding: var(--ds-space-3); border: 0; background: none; color: inherit; font: var(--ds-label); cursor: pointer; }
.dv > button span { flex: 1; text-align: left; }
.dv > button ha-icon { --mdc-icon-size: 18px; color: var(--secondary-text-color); transition: transform .2s; }
.dv.open > button ha-icon { transform: rotate(180deg); }
.dv .grp { display: none; padding: 0 var(--ds-space-3) var(--ds-space-3); }
.dv.open .grp { display: block; }
.gh { font: 400 11px/1.3 var(--ds-font); color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .5px; margin: var(--ds-space-2) 0 var(--ds-space-1); }
.gl { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 2px var(--ds-space-2); }
button.d { display: flex; align-items: center; gap: var(--ds-space-2); min-width: 0; padding: 4px; border: 0; border-radius: var(--ds-space-2); background: none; color: inherit; cursor: pointer; text-align: left; }
button.d:hover { background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
button.d ha-icon { flex: none; --mdc-icon-size: 18px; color: var(--secondary-text-color); }
button.d span { display: flex; flex-direction: column; min-width: 0; }
button.d b, button.d small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
button.d b { font: var(--ds-label); }
.dv em, button.d.un small { font-style: normal; color: var(--warning-color); }
button.d.un ha-icon { color: var(--warning-color); }
button.d small { font: 400 11px/1.3 var(--ds-font); color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
@container (max-width: 440px) { .lt { display: none; } .ip { font-size: 10px; } }
`);

const OK = "var(--success-color, #4caf50)";
const BAD = "var(--error-color)";
const IDLE = "var(--disabled-text-color, #888)";
const dead = (s) => !s || s.state === "unavailable" || s.state === "unknown";
const text = (h, v, spec = {}) => {
  if (!v || !v.includes(".") || !h.states[v]) return v || "";
  const s = h.states[v];
  return dead(s) ? "" : isNaN(s.state) ? s.state : formatValue(s, spec).text;
};

// Network tree: the first child continues the row, later children branch onto new rows; child cards share the panel.
class NetworkPathCard extends HTMLElement {
  constructor() {
    super();
    this._root = mount(this, tokens, own);
    this._root.innerHTML = `<div class="panel"><div class="tree"></div><div class="dv"></div><div class="kids"></div></div>`;
  }

  setConfig(c) {
    if (!Array.isArray(c?.nodes) || c.nodes.length < 2) throw new Error("network-path-card: at least two nodes are required");
    this._config = c;
    this._key = null;
    this._layout();
    this._kids = null;
  }

  _layout() {
    const nodes = this._config.nodes;
    const byId = new Map(nodes.map((n, i) => [n.id ?? n.name, i]));
    const kids = nodes.map(() => []);
    nodes.forEach((n, i) => { if (n.parent !== undefined) kids[byId.get(n.parent)].push(i); });
    const pos = [];
    let row = 0;
    const walk = (i, depth, r) => {
      pos[i] = { depth, row: r };
      kids[i].forEach((k, j) => walk(k, depth + 1, j === 0 ? r : ++row));
    };
    walk(nodes.findIndex((n) => n.parent === undefined), 0, 0);
    this._pos = pos;
    this._byId = byId;
    this._depth = Math.max(...pos.map((p) => p.depth));
  }

  getCardSize() { return 3 + (this._config?.cards?.length || 0) * 2; }
  getGridOptions() { return { columns: "full", min_columns: 6 }; }

  async _mountKids(h) {
    const cards = this._config.cards || [];
    this._kids = [];
    if (!cards.length) return;
    const helpers = await window.loadCardHelpers();
    this._kids = await Promise.all(cards.map((c) => helpers.createCardElement(c)));
    this._kids.forEach((k) => { k.hass = this._hass; });
    this._root.querySelector(".kids").replaceChildren(...this._kids);
  }

  set hass(h) {
    this._hass = h;
    if (!this._kids) this._mountKids(h);
    else this._kids.forEach((k) => { k.hass = h; });
    const nodes = this._config.nodes;
    const up = nodes.map((n) => { const s = h.states[n.entity]; return !n.entity || (!dead(s) && (!n.ok || n.ok.includes(s.state))); });
    const view = nodes.map((n, i) => {
      const l = n.link || {};
      const p = n.parent !== undefined ? this._byId.get(n.parent) : -1;
      const bad = p >= 0 && (!up[i] || !up[p] || (l.problem && h.states[l.problem]?.state === "on"));
      return { up: up[i], bad, ip: text(h, n.ip), lt: [l.label, text(h, l.entity, l)].filter(Boolean).join(" "), p };
    });
    this._devices(h);
    const key = JSON.stringify(view);
    if (key === this._key) return;
    this._key = key;
    const cols = Array.from({ length: this._depth + 1 }, (_, d) => (d ? "minmax(24px, 1fr) 64px" : "64px")).join(" ");
    let html = "";
    nodes.forEach((n, i) => {
      const { depth, row } = this._pos[i];
      const v = view[i];
      const r = row + 1;
      if (v.p >= 0) {
        const elbow = this._pos[v.p].row !== row;
        const c = v.bad ? BAD : up[v.p] ? OK : IDLE;
        html += elbow
          ? `<div class="l elb${v.bad ? " bad" : ""}${this._pos[v.p].row === 0 ? " pt" : ""}" style="grid-row:${r};grid-column:${2 * depth - 1} / span 2;--c:${c}"><div class="el"></div>${v.lt ? `<div class="lt">${esc(v.lt)}</div>` : ""}</div>`
          : `<div class="l${v.bad ? " bad" : ""}${row === 0 ? " t" : ""}" style="grid-row:${r};grid-column:${2 * depth};--c:${c}"><div class="ln"></div>${v.lt ? `<div class="lt">${esc(v.lt)}</div>` : ""}</div>`;
      }
      html += `<button class="n${row === 0 ? " t" : ""}" data-i="${i}" style="grid-row:${r};grid-column:${2 * depth + 1}" aria-label="${esc(n.name)} ${v.up ? "online" : "offline"}">` +
        `<span class="dot" style="--c:${v.up ? OK : BAD}"><ha-icon icon="${esc(n.icon)}"></ha-icon></span><span class="nm">${esc(n.name)}</span>${v.ip ? `<span class="ip">${esc(v.ip)}</span>` : ""}</button>`;
    });
    const tree = this._root.querySelector(".tree");
    tree.style.setProperty("--cols", cols);
    tree.innerHTML = html;
    tree.querySelectorAll("button.n").forEach((b) => b.addEventListener("click", () => { const e = nodes[b.dataset.i].entity; if (e) moreInfo(this, e); }));
  }

  _devices(h) {
    const d = this._config.devices;
    const box = this._root.querySelector(".dv");
    if (!d) return;
    const all = Object.values(h.entities || {}).filter((e) => e.platform === d.platform && !e.hidden && e.entity_id.startsWith("device_tracker."));
    const on = all.map((e) => h.states[e.entity_id]).filter((s) => s?.state === "home");
    const away = all.filter((e) => h.states[e.entity_id]?.state !== "home" && h.states[e.entity_id]?.attributes.ip_address).length;
    const named = (s) => !!h.devices?.[h.entities[s.entity_id]?.device_id]?.name_by_user || /^.[26ae]/i.test(s.attributes.mac_address || "");
    const unnamed = on.filter((s) => !named(s)).length;
    const groups = new Map(this._config.nodes.map((n) => [n.id ?? n.name, []]));
    on.forEach((s) => groups.get(d.ports?.[s.attributes.interface] ?? d.default)?.push(s));
    const label = (s) => {
      const n = s.attributes.friendly_name || s.entity_id;
      if (!/^([0-9a-f]{2}[:_]){5}[0-9a-f]{2}$/i.test(n)) return n;
      return s.attributes.hostname && s.attributes.hostname !== "Unknown" ? s.attributes.hostname : "Unknown device";
    };
    const html = `<button aria-expanded="${!!this._open}"><span>${on.length} devices online \u00b7 ${away} away${unnamed ? ` \u00b7 <em>${unnamed} unnamed</em>` : ""}</span><ha-icon icon="mdi:chevron-down"></ha-icon></button><div class="grp">` +
      this._config.nodes.map((n) => {
        const g = groups.get(n.id ?? n.name).sort((a, b) => label(a).localeCompare(label(b)));
        if (!g.length) return "";
        return `<div class="gh">${esc(n.name)}${(n.id ?? n.name) === d.default ? " Wi-Fi" : ""} \u00b7 ${g.length}</div><div class="gl">` + g.map((s) => {
          const a = s.attributes;
          const sub = [(a.ip_address || "").replace(/^192\.168\.1\./, "."), /wi-?fi/i.test(a.connection_type || "") ? a.connection_type.replace(/^Wi-?Fi\s*/i, "") : "", a.rssi ? `${a.rssi} dBm` : ""].filter(Boolean).join(" \u00b7 ");
          return `<button class="d${named(s) ? "" : " un"}" data-e="${esc(s.entity_id)}"><ha-icon icon="${esc(a.icon || guess(label(s)))}"></ha-icon><span><b>${esc(label(s))}</b><small>${esc(sub)}</small></span></button>`;
        }).join("") + `</div>`;
      }).join("") + `</div>`;
    if (html === this._dkey) return;
    this._dkey = html;
    box.innerHTML = html;
    box.classList.toggle("open", !!this._open);
    box.firstChild.addEventListener("click", () => { this._open = !this._open; box.classList.toggle("open", this._open); box.firstChild.setAttribute("aria-expanded", this._open); });
    box.querySelectorAll("button.d").forEach((b) => b.addEventListener("click", () => moreInfo(this, b.dataset.e)));
  }
}

const ICONS = [[/iphone|phone|pixel|galaxy/i, "mdi:cellphone"], [/ipad|tablet/i, "mdi:tablet"], [/mac|laptop|book/i, "mdi:laptop"], [/watch/i, "mdi:watch"],
  [/tv|webos/i, "mdi:television"], [/ipc|cam|nomi/i, "mdi:cctv"], [/theat|speaker|sonos|denon|heos|music/i, "mdi:speaker"], [/bridge|tasmota|esp/i, "mdi:access-point"],
  [/thread|matter|meshcop/i, "mdi:hub"], [/assistant|server|sutala|surasa|\bpi\b/i, "mdi:server"]];
const guess = (n) => (ICONS.find(([r]) => r.test(n)) || [0, "mdi:devices"])[1];

if (!customElements.get("network-path-card")) {
  customElements.define("network-path-card", NetworkPathCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "network-path-card", name: "Network path", description: "Network devices as a tree, showing where a connection breaks." });
}
