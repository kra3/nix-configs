// Room climate tile: status-tinted icon, comfort word and readings; tapping asks the dashboard for a detail pane (cc_detail) and falls back to a history popup.

import { tokens } from "/local/ds/tokens.js?v=@localVersion@";
import { primitives } from "/local/ds/primitives.js?v=@localVersion@";
import { drill, esc, moreInfo, mount } from "/local/ds/dom.js?v=@localVersion@";
import { clock, dayIn } from "/local/ds/time.js?v=@localVersion@";

const STYLE = `
  :host { display: block; }
  .tile { position: relative; overflow: hidden; display: flex; align-items: center; gap: var(--ds-space-3); cursor: pointer; min-height: var(--ds-touch); --g: .14; --gx: 34px; --gy: 50%; --gr: 180px; }
  .tile > :not(.glow) { position: relative; z-index: 1; }
  .ic { position: relative; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; flex: none; background: color-mix(in srgb, var(--c) 20%, transparent); color: var(--c); }
  .ic ha-icon { --mdc-icon-size: 22px; }
  .bd { position: absolute; top: -3px; right: -3px; width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center; background: var(--c); color: var(--card-background-color, #fff); }
  .bd ha-icon { --mdc-icon-size: 12px; }
  .txt { min-width: 0; }
  .line { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; margin-top: 2px; }
  .st { font-weight: 600; color: var(--c); }
  .rd { display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
  .rd ha-icon { --mdc-icon-size: 14px; }
  .crow { display: flex; align-items: center; gap: var(--ds-space-3); cursor: pointer; padding: 8px 12px 8px 14px; background: var(--ha-card-background, var(--card-background-color)); border: 1px solid var(--ha-card-border-color, var(--divider-color)); border-radius: var(--ha-card-border-radius, 12px); }
  :host([stack="top"]) .crow { border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
  :host([stack="mid"]) .crow { border-radius: 0; border-top: none; }
  :host([stack="bot"]) .crow { border-top-left-radius: 0; border-top-right-radius: 0; border-top: none; }
  :host([stack="mid"]), :host([stack="bot"]) { margin-top: calc(-1 * var(--ha-section-grid-row-gap, var(--row-gap, 8px))); }
  .crow .ic { width: 32px; height: 32px; }
  .crow .ic ha-icon { --mdc-icon-size: 18px; }
  .crow .nm { flex: 1; min-width: 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .crow .st { margin-left: 8px; font-weight: 600; }
  .crow .vals { color: var(--secondary-text-color); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .crow .chev { color: var(--secondary-text-color); --mdc-icon-size: 18px; }
`;

const POPUP_STYLE = `
  .crc-overlay { position: fixed; inset: 0; z-index: 9; background: rgba(0, 0, 0, 0.6); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .crc-sheet { width: min(520px, 100%); max-height: 90vh; overflow: auto; background: var(--card-background-color, #1c1c1c); border-radius: 16px; padding: 8px 16px 16px; box-sizing: border-box; }
  .crc-head { display: flex; justify-content: space-between; align-items: center; }
  .crc-title { font-size: 16px; font-weight: 600; color: var(--primary-text-color); }
  .crc-close { background: none; border: 0; color: var(--secondary-text-color); font-size: 26px; line-height: 1; cursor: pointer; min-width: 44px; min-height: 44px; }
  .crc-sum { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 16px; }
  .crc-word { font-size: 20px; font-weight: 600; color: var(--c); }
  .crc-rd { display: flex; flex-wrap: wrap; gap: 2px 14px; font-size: 14px; color: var(--primary-text-color); }
  .crc-rd .rd { display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
  .crc-rd ha-icon { --mdc-icon-size: 16px; color: var(--secondary-text-color); }
  .crc-why { margin-top: 4px; font-size: 13px; color: var(--secondary-text-color); }
  .crc-tabs { display: flex; gap: 8px; margin: 12px 0 4px; }
  .crc-tabs button { min-height: 44px; min-width: 64px; border-radius: 22px; border: 1px solid var(--divider-color); background: none; color: var(--secondary-text-color); font: inherit; font-size: 13px; cursor: pointer; }
  .crc-tabs button.on { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  .crc-leg { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 8px; font-size: 12px; color: var(--secondary-text-color); }
  .crc-leg span { display: inline-flex; align-items: center; gap: 5px; }
  .crc-leg i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
  .crc-note { margin-top: 8px; font-size: 12px; color: var(--secondary-text-color); }
  .crc-link { margin-top: 12px; min-height: 44px; padding: 0 4px; background: none; border: 0; color: var(--primary-color); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
`;

const TONES = {
  Comfortable: ["var(--success-color, #43a047)", ""],
  Cool: ["var(--info-color, #039be5)", "mdi:snowflake"],
  Cold: ["var(--info-color, #039be5)", "mdi:snowflake-alert"],
  Warm: ["var(--warning-color, #ffa600)", "mdi:white-balance-sunny"],
  Hot: ["var(--error-color, #db4437)", "mdi:thermometer-alert"],
  Humid: ["var(--warning-color, #ffa600)", "mdi:water"],
  Dry: ["var(--warning-color, #ffa600)", "mdi:water-off"],
};
const INACTIVE = "var(--state-inactive-color, var(--secondary-text-color))";


function chartSvg(series, start, end, unit, hours, tz) {
  const W = 480, H = 130, L = 40, R = 8, T = 8, B = 22;
  const vals = series.flatMap((s) => s.pts.map((p) => p.v));
  if (!vals.length) return "";
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi - lo < 1) {
    const m = (hi + lo) / 2;
    lo = m - 0.5;
    hi = m + 0.5;
  }
  const pad = (hi - lo) * 0.12;
  const x = (t) => L + ((t - start) / (end - start)) * (W - L - R);
  const y = (v) => T + (1 - (v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - T - B);
  const dec = unit === "%" ? 0 : 1;
  const paths = series
    .filter((s) => s.pts.length)
    .map((s) => {
      let d = "";
      s.pts.forEach((p, i) => {
        d += i ? `L${x(p.t).toFixed(1)} ${y(s.pts[i - 1].v).toFixed(1)}L${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}` : `M${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`;
      });
      return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`;
    })
    .join("");
  const fmtT = (t) => (hours <= 24 ? clock(new Date(t), tz) : dayIn(new Date(t), tz, { weekday: "short", day: "numeric" }));
  const lab = (tx, ty, anchor, text) => `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="11" fill="var(--secondary-text-color)">${esc(text)}</text>`;
  const grid = [hi, lo].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--divider-color)" stroke-width="1"/>${lab(L - 4, y(v) + 4, "end", v.toFixed(dec))}`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(unit)} history">${grid}${paths}${lab(L, H - 6, "start", fmtT(start))}${lab(W - R, H - 6, "end", "now")}</svg>`;
}

class ClimateRoomCard extends HTMLElement {
  setConfig(config) {
    if (!config || !config.comfort) throw new Error("climate-room-card: comfort is required");
    this._config = config;
    this._html = "";
    if (!this.shadowRoot) mount(this, tokens, primitives);
    if (config.stack) this.setAttribute("stack", config.stack);
    else this.removeAttribute("stack");
  }

  getCardSize() {
    return 1;
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._render();
  }

  _reading(id, icon, decimals) {
    const s = id && this._hass.states[id];
    const v = s ? parseFloat(s.state) : NaN;
    if (!isFinite(v)) return "";
    const unit = (s.attributes && s.attributes.unit_of_measurement) || "";
    return `<span class="rd"><ha-icon icon="${icon}"></ha-icon>${esc(v.toFixed(decimals))}${unit ? ` ${esc(unit)}` : ""}</span>`;
  }

  _render() {
    const c = this._config;
    const s = this._hass.states[c.comfort];
    const word = s && !["unavailable", "unknown", "none"].includes(s.state) ? s.state : null;
    const [color, badge] = word ? TONES[word] || [INACTIVE, ""] : [INACTIVE, ""];
    const line = word
      ? `<span class="st">${esc(word)}</span>${this._reading(c.temperature, "mdi:thermometer", 1)}${this._reading(c.humidity, "mdi:water-percent", 0)}${this._reading(c.dew, "mdi:water-thermometer-outline", 1)}${c.approx ? `<span class="rd">approx.</span>` : ""}`
      : `<span class="st">Not reporting</span>`;
    const num = (id, d) => {
      const st = id && this._hass.states[id];
      const v = st ? parseFloat(st.state) : NaN;
      return isFinite(v) ? v.toFixed(d) : null;
    };
    const t = num(c.temperature, 1), h = num(c.humidity, 0), lx = num(c.lux, 0);
    const vals = [t !== null && `${c.approx ? "≈" : ""}${t} °C`, h !== null && `${h} %`, lx !== null && `${lx} lx`].filter(Boolean).join(" · ");
    const calm = word === "Comfortable";
    const html = c.compact
      ? `<div class="crow" role="button" tabindex="0" aria-label="${esc(c.name || "")} climate details" style="--c:${calm ? INACTIVE : color}"><div class="ic"><ha-icon icon="${esc(c.icon || "mdi:thermometer")}"></ha-icon></div>` +
        `<div class="nm">${esc(c.name || "")}${calm ? "" : `<span class="st">${esc(word || "Not reporting")}</span>`}</div><span class="vals">${esc(vals)}</span><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></div>`
      :
      `<div class="tile" role="button" tabindex="0" aria-label="${esc(c.name || "")} climate details" style="--c:${color};--tint:${color}">${word && word !== "Comfortable" ? '<div class="glow glow--on"></div>' : ""}<div class="ic"><ha-icon icon="${esc(c.icon || "mdi:thermometer")}"></ha-icon>` +
      `${badge ? `<div class="bd"><ha-icon icon="${badge}"></ha-icon></div>` : ""}</div>` +
      `<div class="txt"><div class="tile__title">${esc(c.name || "")}</div><div class="line tile__sub">${line}</div></div></div>`;
    if (html !== this._html) {
      this._html = html;
      this.shadowRoot.innerHTML = `<style>${STYLE}</style>${html}`;
      const tile = this.shadowRoot.querySelector(".tile, .crow");
      tile.addEventListener("click", () => this._open());
      tile.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this._open();
        }
      });
    }
  }

  _num(id) {
    const s = id && this._hass.states[id];
    const v = s ? parseFloat(s.state) : NaN;
    return isFinite(v) ? v : null;
  }

  _reason(word) {
    const c = this._config;
    const t = this._num(c.temperature);
    const h = this._num(c.humidity);
    const low = this._num("input_number.climate_temp_low");
    const high = this._num(this._hass.states["sensor.season"]?.state === "summer" ? "input_number.climate_temp_high_summer" : "input_number.climate_temp_high");
    const ceil = this._num("sensor.humidity_ceiling");
    if (word === "Comfortable") return low !== null && high !== null ? `Within the ${low}–${high} °C comfort range` : "";
    if (t !== null && low !== null && t < low) return `${t.toFixed(1)} °C is below the ${low} °C minimum`;
    if (t !== null && high !== null && t > high) return `${t.toFixed(1)} °C is above the ${high} °C maximum`;
    if (h !== null && ceil !== null && h > ceil) return `Humidity ${Math.round(h)} % is over the ${Math.round(ceil)} % ceiling`;
    return "";
  }

  async _open() {
    if (this._overlay) return;
    const c = this._config;
    const ids = [c.temperature, c.dew, c.humidity].filter((x) => x && this._hass.states[x]);
    if (ids.length) {
      const graph = (hours) => ({ type: "history-graph", hours_to_show: hours, entities: ids.map((entity) => ({ entity })) });
      const cs = this._hass.states[c.comfort];
      const why = cs ? this._reason(cs.state) : "";
      const cc_detail = { type: "vertical-stack", cards: [{ type: "heading", heading: c.name || "", heading_style: "title" }, ...(why ? [{ type: "markdown", content: why }] : []), graph(24), graph(168)] };
      if (drill(this, cc_detail)) return;
    }
    if (!document.getElementById("crc-style")) {
      const st = document.createElement("style");
      st.id = "crc-style";
      st.textContent = POPUP_STYLE;
      document.head.appendChild(st);
    }
    const ov = document.createElement("div");
    ov.className = "crc-overlay";
    ov.innerHTML = `<div class="crc-sheet" role="dialog" aria-modal="true"><div class="crc-head"><span class="crc-title"></span><button class="crc-close" aria-label="Close">×</button></div><div class="crc-body"></div></div>`;
    ov.querySelector(".crc-title").textContent = c.name || "";
    const close = () => {
      document.removeEventListener("keydown", onKey);
      ov.remove();
      this._overlay = null;
    };
    const onKey = (e) => {
      if (e.key === "Escape") close();
    };
    ov.addEventListener("click", (e) => {
      if (e.target === ov) close();
    });
    ov.querySelector(".crc-close").addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    document.body.appendChild(ov);
    this._overlay = ov;
    this._hours = 24;
    await this._paintPopup();
  }

  async _paintPopup() {
    const ov = this._overlay;
    if (!ov) return;
    const c = this._config;
    const s = this._hass.states[c.comfort];
    const word = s && !["unavailable", "unknown", "none"].includes(s.state) ? s.state : null;
    const [color] = word ? TONES[word] || [INACTIVE] : [INACTIVE];
    const reason = word ? this._reason(word) : "";
    const notes = [];
    if (c.approx) notes.push("Temperature comes from a motion sensor and updates in coarse steps.");
    if (!c.humidity) notes.push("No humidity sensor in this room, so no dew point or comfort check on moisture.");
    const body = ov.querySelector(".crc-body");
    body.innerHTML =
      `<div class="crc-sum" style="--c:${color}"><span class="crc-word">${esc(word || "Not reporting")}</span><div class="crc-rd">${this._reading(c.temperature, "mdi:thermometer", 1)}${this._reading(c.humidity, "mdi:water-percent", 0)}${this._reading(c.dew, "mdi:water-thermometer-outline", 1)}</div></div>` +
      `${reason ? `<div class="crc-why">${esc(reason)}</div>` : ""}` +
      `<div class="crc-tabs"><button data-h="24" class="${this._hours === 24 ? "on" : ""}">24 h</button><button data-h="168" class="${this._hours === 168 ? "on" : ""}">7 d</button></div><div class="crc-graph"></div>` +
      `${notes.map((n) => `<div class="crc-note">${esc(n)}</div>`).join("")}` +
      `<button class="crc-link">Sensor details</button>`;
    body.querySelectorAll(".crc-tabs button").forEach((b) =>
      b.addEventListener("click", () => {
        this._hours = Number(b.dataset.h);
        this._paintPopup();
      }),
    );
    body.querySelector(".crc-link").addEventListener("click", () => {
      moreInfo(this, c.temperature || c.comfort);
    });
    const g = body.querySelector(".crc-graph");
    const series = [
      { id: c.temperature, name: "Temperature", color: "#ff9f6b", panel: "°C" },
      { id: c.dew, name: "Dew point", color: "#8fd9c0", panel: "°C" },
      { id: c.humidity, name: "Humidity", color: "#6bb6ff", panel: "%" },
    ].filter((x) => x.id && this._hass.states[x.id]);
    if (!series.length || !g) return;
    g.textContent = "Loading…";
    const hours = this._hours;
    const end = Date.now();
    const start = end - hours * 3600e3;
    let res = {};
    try {
      res = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: new Date(start).toISOString(),
        end_time: new Date(end).toISOString(),
        entity_ids: series.map((x) => x.id),
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
    } catch (e) {
      res = {};
    }
    if (!this._overlay || this._hours !== hours) return;
    series.forEach((x) => {
      x.pts = (res[x.id] || [])
        .map((r) => ({ t: (r.lu !== undefined ? r.lu : r.lc) * 1000, v: parseFloat(r.s) }))
        .filter((p) => isFinite(p.t) && isFinite(p.v))
        .map((p) => ({ t: Math.max(p.t, start), v: p.v }));
      const live = parseFloat(this._hass.states[x.id].state);
      if (isFinite(live)) x.pts.push({ t: end, v: live });
    });
        const panels = ["°C", "%"]
      .map((u) => ({ u, list: series.filter((x) => x.panel === u) }))
      .filter((p) => p.list.length);
    g.innerHTML = panels
      .map((p) => {
        const svg = chartSvg(p.list, start, end, p.u, hours, this._hass.config?.time_zone);
        const legend = `<div class="crc-leg">${p.list.map((x) => `<span><i style="background:${x.color}"></i>${esc(x.name)}</span>`).join("")}</div>`;
        return `${legend}${svg || `<div class="crc-note">No history recorded yet for this period.</div>`}`;
      })
      .join("");
  }
}

customElements.define("climate-room-card", ClimateRoomCard);
