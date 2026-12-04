import { sheet, tokens } from "./tokens.js?v=54";
import { primitives } from "./primitives.js?v=54";
import { drillOr, esc, formatValue, mount } from "./dom.js?v=54";
import { energyHero, laundryHero, toneColor } from "./tab-hero.js?v=54";

const KINDS = { energy: energyHero, laundry: laundryHero };

const own = sheet(`
:host { display: block; }
.tile { position: relative; overflow: hidden; --g: .22; --gx: 40px; --gy: 36px; --gr: 280px; display: flex; flex-direction: column; gap: var(--ds-space-3); }
.tile.lit { background: color-mix(in srgb, var(--c) 4%, var(--ha-card-background, var(--card-background-color))); }
.tile > :not(.glow) { position: relative; z-index: 1; }
.hit { all: unset; position: absolute; inset: 0; z-index: 2; cursor: pointer; border-radius: inherit; touch-action: manipulation; }
.hit:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
.s { font: var(--ds-title); font-size: 20px; font-weight: 700; line-height: 1.3; }
.lit .s { color: color-mix(in srgb, var(--c) 70%, var(--primary-text-color)); }
.vals { display: flex; flex-wrap: wrap; gap: var(--ds-space-1) var(--ds-space-4); color: var(--secondary-text-color); }
.v b { color: var(--primary-text-color); font-weight: 600; font-variant-numeric: tabular-nums; }
.rib { display: flex; align-items: flex-end; gap: 2px; height: 48px; }
.rib i { flex: 1; min-width: 2px; border-radius: 2px 2px 0 0; background: color-mix(in srgb, var(--secondary-text-color) 35%, transparent); }
.rib i.ch { background: color-mix(in srgb, var(--success-color) 70%, transparent); }
.rib i.now { background: var(--primary-color); }
.rl { display: flex; justify-content: space-between; margin-top: calc(-1 * var(--ds-space-2)); font: var(--ds-label); color: var(--secondary-text-color); }
`);

const ribbon = (r) => {
  if (!r?.bars.length) return "";
  const ps = r.bars.map((b) => b.price);
  const [lo, hi] = [Math.min(...ps), Math.max(...ps)];
  const bars = r.bars.map((b) => `<i class="${b.now ? "now" : b.cheap ? "ch" : ""}" style="height:${(15 + (85 * (b.price - lo)) / (hi - lo || 1)).toFixed(0)}%"></i>`).join("");
  return `<div class="rib" aria-hidden="true">${bars}</div><div class="rl" aria-hidden="true"><span>Now</span><span>${esc(r.end)}</span></div>`;
};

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
    const vals = [...(m.values || []), ...(c.values || []).map((v) => ({ name: v.name, ...formatValue(h.states[v.entity], v) }))];
    const col = toneColor(m.tone);
    const html = `<div class="tile${col ? " lit" : ""}"${col ? ` style="--c:${col}"` : ""}><div class="glow${col ? " glow--on" : ""}"></div>`
      + (c.tap ? `<button class="hit" aria-label="${esc(m.sentence)} Details"></button>` : "")
      + `<div class="s">${esc(m.sentence)}</div>`
      + (vals.length ? `<div class="vals">${vals.map((v) => `<span class="v">${v.name ? `${esc(v.name)} ` : ""}<b>${esc(v.text)}</b>${v.note ? esc(v.note) : ""}</span>`).join("")}</div>` : "")
      + `${ribbon(m.ribbon)}</div>`;
    if (html === this._html) return;
    this._html = html;
    this.shadowRoot.innerHTML = html;
    this.shadowRoot.querySelector(".hit")?.addEventListener("click", () => drillOr(this, c.tap, c.timeline ?? c.values?.[0]?.entity));
  }
}

if (!customElements.get("tab-hero-card")) {
  customElements.define("tab-hero-card", TabHeroCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "tab-hero-card", name: "Tab hero", description: "One fact sentence with state glow for a dashboard tab." });
}
