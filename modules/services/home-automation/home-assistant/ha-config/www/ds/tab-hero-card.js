import { sheet, tokens } from "./tokens.js?v=73";
import { primitives } from "./primitives.js?v=73";
import { drillOr, esc, formatValue, moreInfo, mount } from "./dom.js?v=73";
import { climateHero, energyHero, healthHero, laundryHero, toneColor } from "./tab-hero.js?v=73";

const KINDS = { climate: climateHero, energy: energyHero, health: healthHero, laundry: laundryHero };

const own = sheet(`
:host { display: block; }
.tile { position: relative; overflow: hidden; --g: .22; --gx: 40px; --gy: 36px; --gr: 280px; display: flex; flex-direction: column; gap: var(--ds-space-3); }
.tile.lit { background: color-mix(in srgb, var(--c) 4%, var(--ha-card-background, var(--card-background-color))); }
.tile > :not(.glow) { position: relative; z-index: 1; }
.hit { all: unset; position: absolute; inset: 0; z-index: 2; cursor: pointer; border-radius: inherit; touch-action: manipulation; }
.hit:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
.s { font: var(--ds-title); font-size: 20px; font-weight: 700; line-height: 1.3; }
.vals { display: flex; flex-wrap: wrap; gap: var(--ds-space-1) var(--ds-space-4); color: var(--secondary-text-color); }
.v b { color: var(--primary-text-color); font-weight: 600; font-variant-numeric: tabular-nums; }
.act { display: flex; align-items: center; gap: var(--ds-space-4); }
.act svg { width: 140px; height: 140px; flex: none; transform: rotate(-90deg); }
.act circle { fill: none; stroke-width: 9; }
.act .tr { stroke: color-mix(in srgb, var(--rc) 18%, transparent); }
.act .pr { stroke: var(--rc); stroke-linecap: round; }
.lg { display: grid; grid-template-columns: auto 1fr; gap: 6px 10px; align-items: center; }
.lg i { width: 8px; height: 8px; border-radius: 50%; background: var(--rc); }
.lg span { color: var(--secondary-text-color); }
.lg b { font-weight: 600; font-variant-numeric: tabular-nums; }
.lg b.full { color: var(--rc); }
.lg .goal { cursor: pointer; }
.lg .goal:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: 4px; }
.tile.side { flex-direction: row; flex-wrap: wrap; align-items: center; }
.tile.side .main { flex: 1 1 320px; }
.main { min-width: 0; display: flex; flex-direction: column; gap: var(--ds-space-3); }
.aside { flex: 0 1 260px; min-width: 200px; cursor: pointer; padding: var(--ds-space-3) var(--ds-space-4); border-radius: var(--ha-card-border-radius, 12px); background: color-mix(in srgb, var(--primary-text-color) 5%, transparent); }
.aside:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
.aside .an { display: flex; justify-content: space-between; font-size: 13px; color: var(--secondary-text-color); }
.aside .av { margin-top: 2px; }
.aside .av b { font-size: 30px; font-weight: 700; font-variant-numeric: tabular-nums; }
.aside .av span { margin-left: 4px; font-size: 13px; font-weight: 600; color: var(--secondary-text-color); }
.aside .bar { display: flex; height: 6px; margin-top: 8px; border-radius: 3px; overflow: hidden; gap: 2px; }
.aside .bar i { display: block; }
.aside .al { display: flex; justify-content: space-between; margin-top: 6px; font-size: 12px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
.aside .al b { color: var(--primary-text-color); font-weight: 600; }
.v.dt { cursor: pointer; position: relative; z-index: 2; }
.v.dt:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: 4px; }
`);

const RC = ["#ff6b81", "#c3e88d", "#79c0ff"];
const rings = (rs) => !rs?.length ? "" : `<div class="act"><svg viewBox="0 0 100 100" aria-hidden="true">${rs.map((r, i) => { const rad = 44 - i * 11; return `<g style="--rc:${RC[i]}"><circle class="tr" cx="50" cy="50" r="${rad}"/>${r.pct >= 3 ? `<circle class="pr" cx="50" cy="50" r="${rad}" pathLength="100" stroke-dasharray="${r.pct} 100"/>` : ""}</g>`; }).join("")}</svg><div class="lg">${rs.map((r, i) => `<i style="--rc:${RC[i]}"></i><div style="--rc:${RC[i]}"${r.goal ? ` class="goal" role="button" tabindex="0" data-goal="${esc(r.goal)}" aria-label="${esc(r.name)} goal"` : ""}><span>${esc(r.name)}</span> <b class="${r.pct >= 100 ? "full" : ""}">${esc(r.text)}</b></div>`).join("")}</div></div>`;

class TabHeroCard extends HTMLElement {
  setConfig(c) {
    if (!KINDS[c?.kind]) throw new Error(`tab-hero-card: kind must be one of ${Object.keys(KINDS).join(", ")}`);
    this._config = c;
    this._html = "";
    if (!this.shadowRoot) mount(this, tokens, primitives, own);
  }

  getCardSize() { return 2; }
  getGridOptions() { return { columns: "full" }; }

  set hass(h) {
    const c = this._config;
    const m = KINDS[c.kind](h.states, c, Date.now(), h.config?.time_zone);
    const split = (v) => {
      const st = h.states[v.entity], p = st && parseFloat(st.attributes?.[v.split.attribute]), t = st && parseFloat(st.state);
      return isFinite(p) && isFinite(t) ? ` (${v.split.name} ${p.toFixed(2)} + ${v.split.rest} ${(t - p).toFixed(2)})` : "";
    };
    const vals = [...(m.values || []), ...(c.values || []).map((v, i) => ({ name: v.name, ...formatValue(h.states[v.entity], v), ...(v.split && { tail: split(v) }), ...(v.detail && { di: i }) }))];
    const col = toneColor(m.tone);
    const a = c.aside, ast = a && h.states[a.entity];
    let asideHtml = "";
    if (a) {
      const t = ast ? parseFloat(ast.state) : NaN, p = ast && a.split ? parseFloat(ast.attributes?.[a.split.attribute]) : NaN;
      const d = a.decimals ?? 2;
      const parts = isFinite(t) && isFinite(p) ? [[a.split.name, p, "var(--primary-color)"], [a.split.rest, t - p, "color-mix(in srgb, var(--primary-color) 35%, transparent)"]] : [];
      asideHtml = `<div class="aside" role="button" tabindex="0" aria-label="${esc(a.name)} details"><div class="an"><span>${esc(a.name)}${a.note ? ` · ${esc(a.note)}` : ""}</span><span>›</span></div>`
        + `<div class="av"><b>${isFinite(t) ? t.toFixed(d) : "–"}</b><span>${esc(a.unit || "")}</span></div>`
        + (parts.length ? `<div class="bar">${parts.map(([, v, cl]) => `<i style="flex:${Math.max(v, 0)};background:${cl}"></i>`).join("")}</div><div class="al">${parts.map(([n, v]) => `<span>${esc(n)} <b>${v.toFixed(d)}</b></span>`).join("")}</div>` : "")
        + "</div>";
    }
    const html = `<div class="tile${col ? " lit" : ""}${a ? " side" : ""}"${col ? ` style="--c:${col}"` : ""}><div class="glow${col ? " glow--on" : ""}"></div>`
      + (c.tap ? `<button class="hit" aria-label="${esc(m.sentence)} Details"></button>` : "")
      + `<div class="main"><div class="s">${esc(m.sentence)}</div>`
      + (vals.length ? `<div class="vals">${vals.map((v) => `<span class="v${v.di !== undefined ? " dt" : ""}"${v.di !== undefined ? ` role="button" tabindex="0" data-di="${v.di}"` : ""}>${v.name ? `${esc(v.name)} ` : ""}<b>${esc(v.text)}</b>${v.note ? esc(v.note) : ""}${v.tail ? esc(v.tail) : ""}${v.di !== undefined ? " ›" : ""}</span>`).join("")}</div>` : "")
      + `${rings(m.rings)}</div>${asideHtml}</div>`;
    if (html === this._html) return;
    this._html = html;
    this.shadowRoot.innerHTML = html;
    this.shadowRoot.querySelector(".hit")?.addEventListener("click", () => drillOr(this, c.tap, c.timeline ?? c.comfort ?? c.values?.[0]?.entity));
    this.shadowRoot.querySelectorAll(".dt").forEach((el) => {
      const v = c.values[el.dataset.di];
      const open = () => drillOr(this, v.detail, v.entity);
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
    const asideEl = this.shadowRoot.querySelector(".aside");
    if (asideEl) {
      const open = () => drillOr(this, a.detail, a.entity);
      asideEl.addEventListener("click", open);
      asideEl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    }
    this.shadowRoot.querySelectorAll(".goal").forEach((el) => {
      const open = () => moreInfo(this, el.dataset.goal);
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
  }
}

if (!customElements.get("tab-hero-card")) {
  customElements.define("tab-hero-card", TabHeroCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "tab-hero-card", name: "Tab hero", description: "One fact sentence with state glow for a dashboard tab." });
}
