import { sheet, tokens } from "./tokens.js?v=@localVersion@";
import { esc, moreInfo, mount } from "./dom.js?v=@localVersion@";

const own = sheet(`
:host { display: block; }
.hd { display: flex; align-items: center; gap: var(--ds-space-3); padding: var(--ds-space-3); flex-wrap: wrap; }
.hd > ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
.rs { display: flex; flex-wrap: wrap; gap: 4px var(--ds-space-4); flex: 1; min-width: 0; }
.r { display: flex; align-items: baseline; gap: 6px; font: 400 12px/1.4 var(--ds-font); color: var(--secondary-text-color); white-space: nowrap; cursor: pointer; font-variant-numeric: tabular-nums; }
.r i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); align-self: center; }
.r b { font: var(--ds-label); color: var(--primary-text-color); }
button { border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.pz { font: var(--ds-label); padding: 6px 12px; border-radius: 999px; background: color-mix(in srgb, var(--primary-text-color) 8%, transparent); white-space: nowrap; }
.pz.on { background: color-mix(in srgb, var(--warning-color) 22%, transparent); color: var(--warning-color); }
.tg ha-icon { --mdc-icon-size: 18px; color: var(--secondary-text-color); transition: transform .2s; }
.open .tg ha-icon { transform: rotate(180deg); }
.bd { display: none; padding: 0 var(--ds-space-3) var(--ds-space-3); }
.open .bd { display: block; }
.ch { display: flex; align-items: flex-end; gap: 2px; height: 56px; }
.ch div { flex: 1; position: relative; background: color-mix(in srgb, var(--info-color, #039be5) 35%, transparent); border-radius: 2px 2px 0 0; min-height: 1px; }
.ch div i { position: absolute; left: 0; right: 0; bottom: 0; background: var(--error-color); opacity: .75; border-radius: 2px 2px 0 0; }
.ax { display: flex; justify-content: space-between; font: 400 11px/1.3 var(--ds-font); color: var(--secondary-text-color); margin: 2px 0 var(--ds-space-3); }
.ax span:nth-child(2) { display: flex; gap: 10px; }
.ax em { font-style: normal; display: inline-flex; align-items: center; gap: 4px; }
.ax em::before { content: ""; width: 8px; height: 8px; border-radius: 2px; background: var(--k); }
.tops { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: var(--ds-space-3) var(--ds-space-4); }
.gh { font: 400 11px/1.3 var(--ds-font); color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .5px; margin-bottom: 4px; }
.tl { display: grid; grid-template-columns: 1fr auto; gap: 2px var(--ds-space-2); font: 400 12px/1.5 var(--ds-font); font-variant-numeric: tabular-nums; }
.tl span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tl b { font-weight: 400; color: var(--secondary-text-color); text-align: right; }
`);

const OK = "var(--success-color, #4caf50)";
const PAUSED = "var(--warning-color)";
const DOWN = "var(--error-color)";
const n = (v) => Number(v || 0).toLocaleString();

// Merges AdGuard top lists ([{key: count}]) from several resolvers.
const merge = (lists) => {
  const m = new Map();
  lists.flat().forEach((o) => Object.entries(o || {}).forEach(([k, v]) => m.set(k, (m.get(k) || 0) + v)));
  return [...m].sort((a, b) => b[1] - a[1]);
};

class DnsCard extends HTMLElement {
  constructor() {
    super();
    this._root = mount(this, tokens, own);
    this._root.addEventListener("click", (e) => {
      const t = e.target.closest("[data-a]");
      if (!t || !this._hass) return;
      const a = t.dataset.a;
      if (a === "toggle") { this._open = !this._open; this._key = null; this._render(); }
      else if (a === "pause") this._hass.callService("script", "turn_on", { entity_id: this._config.pause });
      else if (a === "resume") this._hass.callService("script", "turn_on", { entity_id: this._config.resume });
      else if (a === "info") moreInfo(this, t.dataset.e);
    });
  }

  setConfig(c) {
    if (!Array.isArray(c?.resolvers) || !c.resolvers.length) throw new Error("dns-card: resolvers are required");
    this._config = c;
    this._key = null;
  }

  getCardSize() { return 2; }

  set hass(h) {
    this._hass = h;
    this._render();
  }

  disconnectedCallback() { clearInterval(this._tick); this._tick = null; }

  _left(st) {
    const until = st?.attributes.protection_disabled_until;
    if (until) return Math.max(0, Date.parse(until) - Date.now());
    const d = st?.attributes.protection_disabled_duration;
    return d ? Math.max(0, d - (Date.now() - Date.parse(st.last_updated))) : 0;
  }

  _render() {
    const h = this._hass;
    const c = this._config;
    const rs = c.resolvers.map((r) => ({ r, s: h.states[r.stats], st: h.states[r.status] }));
    const paused = rs.some((x) => x.st?.state === "paused");
    const left = Math.max(0, ...rs.map((x) => (x.st?.state === "paused" ? this._left(x.st) : 0)));
    if (paused && !this._tick) this._tick = setInterval(() => this._render(), 1000);
    if (!paused && this._tick) { clearInterval(this._tick); this._tick = null; }
    const chips = rs.map(({ r, s, st }) => {
      const dead = !s || !st || ["unavailable", "unknown"].includes(st.state);
      const a = s?.attributes || {};
      const pct = a.num_blocked_filtering != null && Number(s.state) ? ` · ${((a.num_blocked_filtering / Number(s.state)) * 100).toFixed(1)} % blocked` : "";
      const ms = a.avg_processing_time != null ? ` · ${Math.round(a.avg_processing_time * 1000)} ms` : "";
      return `<span class="r" data-a="info" data-e="${esc(r.status)}" style="--c:${dead ? DOWN : st.state === "paused" ? PAUSED : OK}"><i></i><b>${esc(r.name)}</b>` +
        (dead ? "offline" : `${n(s.state)} queries${pct}${ms}`) + `</span>`;
    }).join("");
    const mm = Math.floor(left / 60000);
    const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");
    const btn = paused
      ? `<button class="pz on" data-a="resume">Paused ${mm}:${ss} · Resume</button>`
      : `<button class="pz" data-a="pause">Pause 10 min</button>`;
    let body = "";
    if (this._open) {
      const series = (k) => rs.map((x) => x.s?.attributes[k] || []);
      const sum = (lists) => Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.reduce((t, l) => t + (l[i] || 0), 0));
      const q = sum(series("dns_queries"));
      const b = sum(series("blocked_filtering"));
      const top = Math.max(1, ...q);
      const bars = q.map((v, i) => `<div style="height:${((v / top) * 100).toFixed(1)}%" title="${n(v)} queries, ${n(b[i])} blocked"><i style="height:${v ? ((b[i] / v) * 100).toFixed(1) : 0}%"></i></div>`).join("");
      const names = new Map([["127.0.0.1", "Sutala itself"], ["192.168.1.1", "Router (forwards for all)"]]);
      Object.values(h.entities || {}).filter((e) => e.platform === c.clients_platform).forEach((e) => {
        const st = h.states[e.entity_id];
        const ip = st?.attributes.ip_address;
        const fn = h.devices?.[e.device_id]?.name_by_user || st?.attributes.friendly_name || "";
        if (ip && ip !== "192.168.1.1") names.set(ip, /^([0-9a-f]{2}[:_]){5}[0-9a-f]{2}$/i.test(fn) ? `Unknown device (${ip.split(".").pop()})` : fn);
      });
      const list = (rows, label) => rows.slice(0, 5).map(([k, v]) => `<span title="${esc(k)}">${esc(label(k))}</span><b>${n(v)}</b>`).join("");
      body = `<div class="bd"><div class="ch">${bars}</div><div class="ax"><span>24 h ago</span><span><em style="--k:color-mix(in srgb, var(--info-color, #039be5) 35%, transparent)">queries</em><em style="--k:var(--error-color)">blocked</em></span><span>now</span></div>` +
        `<div class="tops"><div><div class="gh">Top blocked</div><div class="tl">${list(merge(series("top_blocked_domains")), (k) => k)}</div></div>` +
        `<div><div class="gh">Top clients</div><div class="tl">${list(merge(series("top_clients")), (k) => names.get(k) || k)}</div></div></div></div>`;
    }
    const html = `<div class="${this._open ? "open" : ""}"><div class="hd"><ha-icon icon="mdi:dns"></ha-icon><div class="rs">${chips}</div>${btn}` +
      `<button class="tg" data-a="toggle" aria-label="Details" aria-expanded="${!!this._open}"><ha-icon icon="mdi:chevron-down"></ha-icon></button></div>${body}</div>`;
    if (html === this._key) return;
    this._key = html;
    this._root.innerHTML = html;
  }
}

if (!customElements.get("dns-card")) {
  customElements.define("dns-card", DnsCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "dns-card", name: "DNS", description: "AdGuard resolvers: status, pause, 24 h queries, top blocked domains and clients." });
}
