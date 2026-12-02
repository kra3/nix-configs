import { sheet, tokens } from "./tokens.js?v=38";
import { primitives } from "./primitives.js?v=38";
import { drillOr, mount } from "./dom.js?v=38";
import { brightnessPct, climateParts, comfortPill, cropGeometry, glowAlpha, lightColor, lightLabel, sinceText, sliderCall } from "./room-tile.js?v=38";

const own = sheet(`
:host { display: block; height: 100%; }
.tile { position: relative; overflow: hidden; min-height: 104px; height: 100%; box-sizing: border-box; padding: 12px 16px 14px;
  display: flex; flex-direction: column; justify-content: space-between; gap: 8px; }
.hit { position: absolute; inset: 0; z-index: 1; width: 100%; border: 0; padding: 0; margin: 0; background: none; cursor: pointer; border-radius: inherit; touch-action: manipulation; }
.hit:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
.glow { position: absolute; inset: 0; pointer-events: none; z-index: 0; opacity: 0;
  background: radial-gradient(circle at 38px 34px, color-mix(in srgb, var(--c) calc(var(--g) * 100%), transparent) 0, transparent 150px); animation: breathe 4s ease-in-out infinite; }
.on .glow { opacity: 1; }
.on { background: color-mix(in srgb, var(--c) 4%, var(--ha-card-background, var(--card-background-color))); }
@keyframes breathe { 50% { opacity: .8; } }
.art { position: absolute; right: 0; top: 0; bottom: 0; width: 40%; display: grid; place-items: center; pointer-events: none; z-index: 0;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 45%); mask-image: linear-gradient(90deg, transparent, #000 45%); }
.crop { position: relative; border-radius: 8px; overflow: hidden; }
.crop b { position: absolute; inset: 0; background: var(--primary-text-color); opacity: .8; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }
.off .crop b { opacity: .22; }
.crop i { position: absolute; inset: 0; border-radius: 8px; background: var(--c); mix-blend-mode: screen; opacity: 0; }
.lt .crop i { mix-blend-mode: multiply; }
.on .crop i { opacity: var(--g); }
.occ { position: absolute; right: 10px; top: 10px; z-index: 2; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; pointer-events: none;
  background: var(--ha-card-background, var(--card-background-color)); box-shadow: 0 0 0 1px color-mix(in srgb, var(--primary-color) 40%, transparent); color: var(--primary-color); --mdc-icon-size: 15px; }
.top { position: relative; z-index: 2; display: flex; align-items: center; gap: 10px; pointer-events: none; min-height: 44px; }
.ic { flex: none; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; border: 0; padding: 0; pointer-events: auto; cursor: pointer; touch-action: manipulation;
  background: color-mix(in srgb, var(--primary-text-color) 8%, transparent); color: var(--secondary-text-color); --mdc-icon-size: 24px; transition: background var(--ds-motion-state) var(--ds-ease); }
.ic:disabled { cursor: default; }
.ic:focus-visible, .x:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
.on .ic { background: color-mix(in srgb, var(--c) calc(var(--g) * 60%), transparent); color: var(--c); }
.lt.on .ic { color: color-mix(in srgb, var(--c) 65%, #000); }
.nm { font: var(--ds-title); }
.sub { color: var(--secondary-text-color); }
.meta { position: relative; z-index: 2; display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; min-height: 26px; pointer-events: none; }
.pa .meta { padding-right: 40%; }
.nar .art { width: 100%; -webkit-mask-image: none; mask-image: none; }
.nar .crop { border-radius: 0; }
.nar .crop b { opacity: .35; }
.nar.off .crop b { opacity: .18; }
.nar.pa .meta { padding-right: 0; }
.s { display: inline-flex; align-items: center; gap: 2px; --mdc-icon-size: 14px; }
.t { font: var(--ds-value); font-variant-numeric: tabular-nums; line-height: 1; }
.s { font: var(--ds-label); font-weight: 400; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
.pill { font: var(--ds-label); padding: 3px 10px; border-radius: 999px; color: var(--pc); background: color-mix(in srgb, var(--pc) 14%, transparent); }
.x { position: relative; pointer-events: auto; display: inline-flex; align-items: center; gap: 4px; border: 0; cursor: pointer; font: var(--ds-label); padding: 4px 10px; border-radius: 999px; touch-action: manipulation;
  color: var(--secondary-text-color); background: color-mix(in srgb, var(--secondary-text-color) 14%, transparent); --mdc-icon-size: 14px; }
.x::after { content: ""; position: absolute; inset: -9px -3px; }
.x.sc { margin-left: auto; min-height: 26px; --mdc-icon-size: 18px; }
.x.sc::after { inset: -9px; }
.x[aria-pressed=true] { color: var(--warning-color); background: color-mix(in srgb, var(--warning-color) 18%, var(--ha-card-background, var(--card-background-color))); }
.sl { position: relative; z-index: 2; display: flex; align-items: center; gap: 10px; min-height: 44px; margin: 0 -4px -6px; }
.sl input { flex: 1; min-width: 0; min-height: 44px; margin: 0; accent-color: var(--c); touch-action: pan-y; cursor: pointer; }
.off .sl input { accent-color: var(--primary-color); }
.sl input:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: 8px; }
.sl span { font: var(--ds-label); font-variant-numeric: tabular-nums; width: 3.2em; text-align: right; color: var(--secondary-text-color); }
.bar { position: absolute; z-index: 2; left: 16px; right: 16px; bottom: 4px; height: 3px; pointer-events: none; }
.bar i { display: block; height: 100%; border-radius: 3px; background: var(--c); transition: width var(--ds-motion-state) var(--ds-ease); }
@media (prefers-reduced-motion: reduce) { .glow { animation: none; } }
`);

const IMG = { w: 736, h: 374 };

class RoomTileCard extends HTMLElement {
  constructor() {
    super();
    this._root = mount(this, tokens, primitives, own);
    this._ro = new ResizeObserver(() => this._fit());
  }

  setConfig(c) {
    if (!c || !c.name) throw new Error("name is required");
    this._config = c;
    this._key = null;
  }

  getCardSize() { return 2; }
  getGridOptions() { return { columns: 6, min_columns: 4 }; }
  connectedCallback() { if (this._art) this._ro.observe(this._art); }
  disconnectedCallback() { this._ro.disconnect(); }

  set hass(h) {
    const c = this._config;
    if (!c) return;
    this._h = h;
    const S = (id) => (id ? h.states[id] : undefined);
    const lt = h.themes?.darkMode === false;
    const ids = [c.light, c.presence, c.temperature, c.humidity, c.illuminance, c.comfort, c.scene, ...(c.extras || []).map((e) => e.entity)];
    const key = JSON.stringify([ids.map((i) => { const s = S(i); return s && [s.state, s.attributes?.brightness, s.attributes?.rgb_color]; }), lt, c.presence && S(c.presence)?.last_changed]);
    if (this._hold || key === this._key) return;
    this._key = key;
    this._render(S, lt);
  }

  _render(S, lt) {
    const c = this._config;
    const light = S(c.light);
    const pct = brightnessPct(light);
    const on = pct > 0;
    const occ = S(c.presence)?.state === "on";
    const { temp, hum, lux } = climateParts(S(c.temperature), S(c.humidity), S(c.illuminance));
    const pill = comfortPill(S(c.comfort));
    const sub = light ? lightLabel(light) : c.presence && S(c.presence) ? `${occ ? "Occupied" : "Clear"}${pill ? "" : ` · ${sinceText(S(c.presence).last_changed)}`}` : "";
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const icon = (n) => { const i = el("ha-icon"); i.setAttribute("icon", n); return i; };

    const tile = el("div", `tile ${on ? "on" : "off"}${lt ? " lt" : ""}${c.plan_rect ? " pa" : ""}`);
    tile.style.setProperty("--c", lightColor(light));
    tile.style.setProperty("--g", glowAlpha(pct, lt));
    tile.style.setProperty("--pc", pill ? pill.color : "inherit");

    const hit = el("button", "hit");
    hit.setAttribute("aria-label", [c.name, sub, [temp, hum, lux].filter(Boolean).join(" "), pill?.word, occ ? "occupied" : ""].filter(Boolean).join(", ") + ". Open details");
    hit.onclick = () => c.tap && drillOr(this, c.tap, c.light || c.presence);

    const ic = el("button", "ic");
    ic.append(icon(c.icon || "mdi:home"));
    ic.disabled = !light;
    ic.setAttribute("aria-label", light ? `${c.name} lights, ${lightLabel(light).toLowerCase().replace("lights ", "")}. Toggle` : c.name);
    ic.setAttribute("tabindex", light ? "0" : "-1");
    ic.onclick = (e) => { e.stopPropagation(); this._toggle(c.light); };
    const txt = el("div");
    txt.append(el("div", "nm", c.name), el("div", "sub", sub));
    const top = el("div", "top");
    top.append(ic, txt);

    tile.append(el("div", "glow"), this._artEl(c), hit);
    if (occ) { const o = el("div", "occ"); o.append(icon("mdi:account")); tile.append(o); }
    tile.append(top);

    const row = el("div", "meta");
    if (temp) row.append(el("span", "t", temp));
    if (hum || lux) {
      const sm = el("span", "s");
      if (hum) sm.append(icon("mdi:water-percent"), hum);
      if (hum && lux) sm.append(" · ");
      if (lux) sm.append(icon("mdi:brightness-5"), lux);
      row.append(sm);
    }
    if (pill) row.append(el("span", "pill", pill.word));
    for (const x of c.extras || []) {
      const s = S(x.entity);
      if (!s) continue;
      const b = el("button", "x");
      b.append(...(x.icon ? [icon(x.icon)] : []), x.name || s.attributes?.friendly_name || x.entity);
      b.setAttribute("aria-pressed", String(s.state === "on"));
      b.setAttribute("aria-label", `${x.name || x.entity}, ${s.state}. Toggle`);
      b.onclick = (e) => { e.stopPropagation(); this._toggle(x.entity); };
      row.append(b);
    }
    const sc = S(c.scene);
    if (sc && sc.state !== "unavailable") {
      const b = el("button", "x sc");
      b.append(icon("mdi:palette"));
      b.setAttribute("aria-pressed", String(sc.state !== "Auto"));
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-label", `${c.name} scenes, ${sc.state === "Auto" ? "Auto" : "mood on"}`);
      b.onclick = (e) => { e.stopPropagation(); this._scenes(); };
      row.append(b);
    }
    if (row.childNodes.length) tile.append(row);
    if (c.slider && light && c.light.startsWith("light.")) tile.append(this._slider(c.light, pct, light.state === "unavailable"));
    else if (on) { const bar = el("div", "bar"); const i = el("i"); i.style.width = `${pct}%`; bar.append(i); tile.append(bar); }
    this._root.replaceChildren(tile);
    this._ro.disconnect();
    this._art = tile.querySelector(".art");
    if (this.isConnected) this._ro.observe(this._art);
    this._fit();
  }

  _slider(id, pct, gone) {
    const w = document.createElement("label");
    w.className = "sl";
    w.innerHTML = `<input type="range" min="0" max="100" step="1"><span></span>`;
    const [inp, out] = [w.firstChild, w.lastChild];
    inp.value = pct;
    inp.disabled = gone;
    inp.setAttribute("aria-label", `${this._config.name} brightness`);
    out.textContent = `${pct}%`;
    inp.onclick = (e) => e.stopPropagation();
    inp.oninput = () => {
      out.textContent = `${inp.value}%`;
      this._hold = true;
      clearTimeout(this._t);
      this._t = setTimeout(() => {
        this._h.callService(...sliderCall(id, inp.value));
        setTimeout(() => (this._hold = false), 800);
      }, 250);
    };
    return w;
  }

  _artEl(c) {
    const art = document.createElement("div");
    art.className = "art";
    if (c.plan_rect) art.innerHTML = `<div class="crop"><b></b><i></i></div>`;
    return art;
  }

  _fit() {
    const art = this._art;
    const crop = art?.firstChild;
    if (!crop || !art.clientWidth) return;
    const tile = art.parentNode;
    const nar = tile.clientWidth < 240;
    tile.classList.toggle("nar", nar);
    const [x, y, w, h] = String(this._config.plan_rect).split(",").map(Number);
    let g = cropGeometry({ x, y, w, h }, IMG, { w: art.clientWidth - 20, h: art.clientHeight - 24 });
    if (nar) {
      const A = { w: art.clientWidth, h: art.clientHeight };
      const s = Math.max(A.w / w, A.h / h);
      g = { width: A.w, height: A.h, size: `${IMG.w * s}px ${IMG.h * s}px`, pos: `${-x * s - (w * s - A.w) / 2}px ${-y * s - (h * s - A.h) / 2}px` };
    }
    const b = crop.firstChild;
    const url = `url("${this._config.plan_image || "/local/floorplan.png?v=13"}")`;
    crop.style.width = `${g.width}px`;
    crop.style.height = `${g.height}px`;
    const [px, py] = g.pos.split(" ").map(parseFloat);
    const rep = (v) => `${v},${v},${v}`;
    const pos = `${px}px ${py}px,${px + 0.7}px ${py}px,${px}px ${py + 0.7}px`;
    b.style.cssText = `-webkit-mask-image:${rep(url)};mask-image:${rep(url)};-webkit-mask-size:${rep(g.size)};mask-size:${rep(g.size)};-webkit-mask-position:${pos};mask-position:${pos}`;
  }

  _scenes() {
    const p = document.createElement("scene-picker-card");
    p.setConfig({ entity: this._config.scene, name: this._config.name });
    p.hass = this._h;
    p.openPicker();
  }

  _toggle(id) {
    if (id) this._h.callService(id.split(".")[0], "toggle", { entity_id: id });
  }
}

if (!customElements.get("room-tile-card")) {
  customElements.define("room-tile-card", RoomTileCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "room-tile-card", name: "Room tile", description: "Room with its light colour, climate and a crop of the floor plan." });
}
