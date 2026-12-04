import { sheet, tokens } from "./tokens.js?v=67";
import { primitives } from "./primitives.js?v=67";
import { drillOr, esc, formatValue, mount } from "./dom.js?v=67";
import { energyHero, laundryHero, toneColor } from "./tab-hero.js?v=67";

const KINDS = { energy: energyHero, laundry: laundryHero };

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
.v.dt { cursor: pointer; position: relative; z-index: 2; }
.v.dt:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: 4px; }
`);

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
    const html = `<div class="tile${col ? " lit" : ""}"${col ? ` style="--c:${col}"` : ""}><div class="glow${col ? " glow--on" : ""}"></div>`
      + (c.tap ? `<button class="hit" aria-label="${esc(m.sentence)} Details"></button>` : "")
      + `<div class="s">${esc(m.sentence)}</div>`
      + (vals.length ? `<div class="vals">${vals.map((v) => `<span class="v${v.di !== undefined ? " dt" : ""}"${v.di !== undefined ? ` role="button" tabindex="0" data-di="${v.di}"` : ""}>${v.name ? `${esc(v.name)} ` : ""}<b>${esc(v.text)}</b>${v.note ? esc(v.note) : ""}${v.tail ? esc(v.tail) : ""}${v.di !== undefined ? " ›" : ""}</span>`).join("")}</div>` : "")
      + "</div>";
    if (html === this._html) return;
    this._html = html;
    this.shadowRoot.innerHTML = html;
    this.shadowRoot.querySelector(".hit")?.addEventListener("click", () => drillOr(this, c.tap, c.timeline ?? c.values?.[0]?.entity));
    this.shadowRoot.querySelectorAll(".dt").forEach((el) => {
      const v = c.values[el.dataset.di];
      const open = () => drillOr(this, v.detail, v.entity);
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
