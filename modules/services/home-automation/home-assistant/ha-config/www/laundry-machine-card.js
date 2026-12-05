// Washer and dryer tiles (phase, finish estimate, live power, last cycle, Emptied button), care counters with a Done reset, and recent loads drawn as phase-coloured bars.
import { sheet, tokens } from "/local/ds/tokens.js?v=@localVersion@";
import { primitives } from "/local/ds/primitives.js?v=@localVersion@";
import { drill, drillOr, esc, mount, moreInfo } from "/local/ds/dom.js?v=@localVersion@";
import { clock as clockIn, dayIn } from "/local/ds/time.js?v=@localVersion@";

const STYLE = sheet(`
  :host { display: block; }
  .machines { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: var(--ds-gap); }
  .m { position: relative; overflow: hidden; display: flex; align-items: center; gap: var(--ds-space-3); cursor: pointer; outline: none; min-width: 0;
       border: 1px solid color-mix(in srgb, var(--tint) 28%, transparent); --c: var(--tint); --g: .26; --gx: 38px; --gy: 50%; --gr: 200px; }
  .m > :not(.glow) { position: relative; z-index: 1; }
  .m:focus-visible { box-shadow: 0 0 0 2px var(--tint); }
  .ic { flex: none; width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
        background: color-mix(in srgb, var(--tint) 20%, transparent); color: var(--tint); }
  .ic ha-icon { --mdc-icon-size: 26px; }
  .ic::before { content: ""; position: absolute; inset: -5px; border-radius: 50%;
    background: conic-gradient(var(--tint) calc(var(--p, 0) * 1%), color-mix(in srgb, var(--tint) 15%, transparent) 0);
    -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px));
    mask: radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px)); }
  .ic.spin::after { content: ""; position: absolute; inset: 5px; border-radius: 50%; border: 2px dashed color-mix(in srgb, var(--tint) 60%, transparent);
    animation: drum 2.4s linear infinite; }
  @keyframes drum { to { transform: rotate(360deg); } }
  .tx { flex: 1; min-width: 0; }
  .tile__sub { font-size: 12px; line-height: 1.35; overflow-wrap: anywhere; }
  .rt { flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
  .w { font-weight: 600; font-variant-numeric: tabular-nums; }
  .m .btn { font: 600 13px/1 var(--ds-font); background: var(--tint); }
  .m .btn[disabled] { opacity: 0.6; cursor: default; }
  .m.idle .tile__value, .m.unknown .tile__value { color: var(--secondary-text-color); }
  @media (prefers-reduced-motion: reduce) { .ic.spin::after { animation: none; } }
`);

const TONES = {
  running: "var(--info-color)",
  done: "var(--warning-color)",
  idle: "var(--state-inactive-color)",
  unknown: "var(--state-inactive-color)",
};
const PENDING_MS = 4000;

const minutes = (ms) => Math.max(0, Math.round(ms / 60000));
const span = (m) => {
  if (m < 1) return "under a minute";
  if (m < 60) return `${m} min`;
  if (m < 1440) return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 60)} h`;
  return `${Math.floor(m / 1440)} d`;
};
const num = (v, d = 2) => (isNaN(parseFloat(v)) ? "–" : parseFloat(v).toFixed(d));
const median = (xs) => {
  const v = xs.filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return NaN;
  const h = Math.floor(v.length / 2);
  return v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2;
};
const clock = (ms, tz) => clockIn(new Date(ms), tz);

class LaundryMachineCard extends HTMLElement {
  setConfig(config) {
    if (!config || !Array.isArray(config.machines) || !config.machines.length) throw new Error("laundry-machine-card: machines are required");
    this._config = config;
    this._pending = this._pending || {};
    if (!this.shadowRoot) {
      mount(this, tokens, primitives, STYLE);
      const open = (el) => {
        if (el && el.dataset.power) moreInfo(this, el.dataset.power);
      };
      this.shadowRoot.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-flag]");
        if (btn) {
          e.stopPropagation();
          if (!this._hass || btn.disabled) return;
          this._pending[btn.dataset.flag] = Date.now();
          this._hass.callService("input_boolean", "turn_off", { entity_id: btn.dataset.flag });
          this._render();
          setTimeout(() => this._render(), PENDING_MS + 100);
          return;
        }
        open(e.target.closest(".m"));
      });
      this.shadowRoot.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          const el = e.target.closest && e.target.closest(".m");
          if (el && e.target === el) {
            e.preventDefault();
            open(el);
          }
        }
      });
    }
  }

  connectedCallback() {
    this._timer = setInterval(() => this._render(), 30000);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
  }

  getCardSize() {
    return 3;
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._config || !this._hass) return;
    const hass = this._hass;
    const now = Date.now();
    const st = (id) => (id ? hass.states[id] : undefined);
    const cells = this._config.machines
      .map((m) => {
        const status = (st(m.status) && st(m.status).state) || "Unknown";
        const key = ["running", "done", "idle"].includes(status.toLowerCase()) ? status.toLowerCase() : "unknown";
        let label = key === "unknown" ? "Unknown" : status;
        const power = st(m.power);
        const watts = power && !isNaN(parseFloat(power.state)) ? `${Math.round(parseFloat(power.state))} W` : "–";
        const cycle = st(m.last_cycle);
        const cycles = (cycle && cycle.attributes && cycle.attributes.cycles) || [];
        const last = cycles[0];
        const lastEnd = cycle ? Date.parse(cycle.state) : NaN;
        const runOn = st(m.running);
        const runStart = runOn ? Date.parse(runOn.last_changed) - 30000 : NaN;
        const phase = st(m.phase);
        const phaseName = phase && !["Off", "unknown", "unavailable"].includes(phase.state) ? phase.state : "";
        const typical = cycles.length >= 2 ? median(cycles.map((c) => c.minutes)) : NaN;
        const elapsed = minutes(now - runStart);
        let sub;
        let p = key === "done" ? 100 : 0;
        if (key === "running" && !isNaN(runStart) && !isNaN(typical)) {
          sub = elapsed < typical ? `Done about ${clock(runStart + typical * 60000, hass.config?.time_zone)} · ${span(elapsed)} in` : `${span(elapsed)} in, longer than usual`;
          p = Math.min(100, Math.round((elapsed / typical) * 100));
        } else if (key === "running") sub = isNaN(runStart) ? "Cycle in progress" : `For ${span(elapsed)}`;
        else if (key === "done") sub = isNaN(lastEnd) ? "Finished, waiting to be emptied" : `Finished ${span(minutes(now - lastEnd))} ago`;
        else if (key === "idle") sub = isNaN(lastEnd) ? "No runs recorded yet" : `Last run ${span(minutes(now - lastEnd))} ago`;
        else sub = "Waiting for the plug to report";
        const extra = last && (key === "done" || key === "idle") ? `${last.minutes} min · ${num(last.kwh)} kWh · ${num(last.cost)} kr` : "";
        if (key === "running" && phaseName) label = phaseName === "Stopped" ? "Stopping" : phaseName;
        const flag = st(m.flag);
        const waiting = key === "done" && flag && flag.state === "on";
        const pending = waiting && this._pending[m.flag] && now - this._pending[m.flag] < PENDING_MS;
        const btn = waiting ? `<button class="btn" data-flag="${esc(m.flag)}"${pending ? " disabled" : ""}>${pending ? "Clearing…" : "Emptied"}</button>` : "";
        return `<div class="m tile tile--tint ${key}" style="--tint:${TONES[key]}" data-power="${esc(m.power || "")}" tabindex="0" role="button" aria-label="${esc(m.name)}, ${esc(label)}">
          ${waiting ? '<div class="glow glow--on"></div>' : ""}
          <div class="ic${key === "running" ? " spin" : ""}" style="--p:${p}"><ha-icon icon="${esc(m.icon || "mdi:washing-machine")}"></ha-icon></div>
          <div class="tx"><div class="tile__label">${esc(m.name)}</div><div class="tile__value">${esc(label)}</div><div class="tile__sub">${esc(sub)}</div>${extra ? `<div class="tile__sub">${esc(extra)}</div>` : ""}</div>
          <div class="rt"><div class="w">${esc(watts)}</div>${btn}</div>
        </div>`;
      })
      .join("");
    this.shadowRoot.innerHTML = `<div class="machines">${cells}</div>`;
  }
}

const COST_STYLE = sheet(`
  :host { display: block; }
  .plugs { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: var(--ds-gap); }
  .d { min-width: 0; }
  .d.tap { cursor: pointer; }
  .top { display: flex; align-items: center; gap: 10px; }
  .top ha-icon { --mdc-icon-size: 22px; color: var(--c); flex: none; }
  .top .tile__label { flex: 1; }
  .hero small { font: var(--ds-body); font-size: 12px; color: var(--secondary-text-color); margin-left: 4px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 10px; }
  .k { min-width: 0; }
  .k .tile__label { font-size: 10px; }
  .k .v { font-weight: 600; font-variant-numeric: tabular-nums; }
  .k .w { font-size: 11px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .foot { margin: var(--ds-space-3) var(--ds-space-1) 0; font-size: 12px; line-height: 1.4; }
  .list { padding-block: var(--ds-space-1); }
  .cr { display: flex; align-items: center; gap: var(--ds-space-3); padding: 10px 0; border-top: 1px solid var(--divider-color); }
  .cr:first-child { border-top: none; }
  .cr.tap { cursor: pointer; }
  .cr > ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); flex: none; }
  .cr .nm { flex: 1; min-width: 0; font-weight: 600; }
  .cr .sub { font-size: 12px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .cr b { font-variant-numeric: tabular-nums; }
  .cr .chev { --mdc-icon-size: 18px; color: var(--secondary-text-color); }
`);

class PlugCostCard extends HTMLElement {
  setConfig(config) {
    if (!config || !Array.isArray(config.devices) || !config.devices.length) throw new Error("plug-cost-card: devices are required");
    this._config = config;
    if (!this.shadowRoot) {
      mount(this, tokens, primitives, COST_STYLE);
      this.shadowRoot.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("cr")) {
          e.preventDefault();
          e.target.click();
        }
      });
      this.shadowRoot.addEventListener("click", (e) => {
        const cell = e.composedPath().find((n) => n.dataset && n.dataset.i !== undefined);
        const d = cell && this._config.devices[cell.dataset.i];
        if (!d || !d.popup || !customElements.get("health-metric-card")) return;
        const cfg = { entity: d.entity, name: d.name, color: d.color, popup: d.popup };
        const graph = { type: "custom:health-metric-card", ...cfg, popup_inline: true };
        if (this._config.compact && drill(this, { type: "vertical-stack", cards: [{ type: "markdown", content: this._numbers(d) }, graph] })) return;
        if (!this._config.compact && drill(this, graph)) return;
        const card = document.createElement("health-metric-card");
        card.setConfig(cfg);
        card.hass = this._hass;
        card._openPopup();
      });
    }
  }

  getCardSize() {
    return 3;
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _kwh(d, p) {
    const e = d.energy && this._hass.states[`${d.energy}_${p}`];
    return e && !isNaN(parseFloat(e.state)) ? `${num(e.state, 1)} kWh` : "";
  }

  _numbers(d) {
    const s = this._hass.states[d.entity];
    const a = (s && s.attributes) || {};
    const row = (t, v, w) => `| ${t} | ${num(v)} kr | ${w || ""} |`;
    return [`**${d.name}**, estimated cost`, "", "| | Cost | Energy |", "|---|---:|---:|", row("Today", a.today, this._kwh(d, "day")), row("Week", a.week, this._kwh(d, "week")), row("This month", s && s.state, this._kwh(d, "month")), row("Quarter", a.quarter), row("Last month", a.last_month), "", "_Estimated from this month's average spot; E.ON sets the final price after the month ends._"].join("\n");
  }

  _render() {
    if (!this._config || !this._hass) return;
    const hass = this._hass;
    if (this._config.compact) {
      const rows = this._config.devices
        .map((d, i) => {
          const s = hass.states[d.entity];
          const mk = this._kwh(d, "month");
          return `<div class="cr${d.popup ? " tap" : ""}" data-i="${i}" role="button" tabindex="0"><ha-icon icon="${esc(d.icon || "mdi:flash")}"></ha-icon><div class="nm">${esc(d.name)}<div class="sub">this month${mk ? ` · ${esc(mk)}` : ""}</div></div><b>${esc(num(s && s.state))} kr</b><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></div>`;
        })
        .join("");
      this.shadowRoot.innerHTML = `<div class="tile list">${rows}</div>`;
      return;
    }
    const cells = this._config.devices
      .map((d, i) => {
        const s = hass.states[d.entity];
        const a = (s && s.attributes) || {};
        const kwh = (p) => {
          const e = d.energy && hass.states[`${d.energy}_${p}`];
          return e && !isNaN(parseFloat(e.state)) ? `${num(e.state, 1)} kWh` : "";
        };
        const k = (t, v, w = "") => `<div class="k"><div class="tile__label">${t}</div><div class="v">${esc(num(v))}</div>${w ? `<div class="w">${esc(w)}</div>` : ""}</div>`;
        const mk = kwh("month");
        return `<div class="d tile${d.popup ? " tap" : ""}" data-i="${i}" style="--c:${esc(d.color || "var(--primary-color)")}"><div class="top"><ha-icon icon="${esc(d.icon || "mdi:flash")}"></ha-icon><div class="tile__label">${esc(d.name)}</div>
          <div class="tile__value hero">${esc(num(s && s.state))}<small>kr this month${mk ? ` · ${esc(mk)}` : ""}</small></div></div>
          <div class="grid">${k("Today", a.today, kwh("day"))}${k("Week", a.week, kwh("week"))}${k("Quarter", a.quarter)}${k("Last month", a.last_month)}</div></div>`;
      })
      .join("");
    const price = this._config.price && this._hass.states[this._config.price];
    const foot = `${price ? `Price now ${num(price.state)} kr/kWh with VAT. ` : ""}Estimated from this month's average spot; E.ON sets the final price after the month ends.`;
    this.shadowRoot.innerHTML = `<div class="plugs">${cells}</div><div class="foot tile__sub">${esc(foot)}</div>`;
  }
}

const CARE_STYLE = sheet(`
  :host { display: block; }
  .tile { padding-block: var(--ds-space-1); }
  .r { display: flex; align-items: center; gap: var(--ds-space-3); padding: 10px 0; border-top: 1px solid var(--divider-color); }
  .r:first-child { border-top: none; }
  .ic { flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center;
        background: color-mix(in srgb, var(--c) 18%, transparent); color: var(--c); }
  .ic ha-icon { --mdc-icon-size: 22px; }
  .tx { flex: 1; min-width: 0; }
  .n { font-weight: 600; }
  .s { font-size: 12px; color: var(--secondary-text-color); margin-top: 2px; }
  .r.due .s { color: var(--c); font-weight: 600; }
  .pg { height: 6px; border-radius: 3px; margin-top: 6px; background: var(--divider-color); overflow: hidden; }
  .pg i { display: block; height: 100%; border-radius: 3px; background: var(--c); }
  .r .btn { flex: none; font: 600 13px/1 var(--ds-font); border: 1px solid color-mix(in srgb, var(--c) 50%, transparent); background: none; color: var(--c); }
  .r.due .btn { background: var(--c); border-color: var(--c); color: var(--text-primary-color); }
  .r .btn[disabled] { opacity: 0.6; cursor: default; }
`);

class LaundryCareCard extends HTMLElement {
  setConfig(config) {
    if (!config || !Array.isArray(config.items) || !config.items.length) throw new Error("laundry-care-card: items are required");
    this._config = config;
    this._pending = this._pending || {};
    if (!this.shadowRoot) {
      mount(this, tokens, primitives, CARE_STYLE);
      this.shadowRoot.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-i]");
        if (!btn || btn.disabled || !this._hass) return;
        const item = this._config.items[+btn.dataset.i];
        if (!window.confirm(item.confirm || `${item.name} done? This resets the count.`)) return;
        this._pending[item.entity] = Date.now();
        this._hass.callService("counter", "reset", { entity_id: item.entity });
        this._render();
        setTimeout(() => this._render(), PENDING_MS + 100);
      });
    }
  }

  getCardSize() {
    return this._config ? this._config.items.length + 1 : 3;
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._config || !this._hass) return;
    const now = Date.now();
    const rows = this._config.items
      .map((item, i) => {
        const s = this._hass.states[item.entity];
        const n = s ? parseInt(s.state, 10) : NaN;
        const every = item.every || 10;
        const unit = item.unit || "cycles";
        const pending = this._pending[item.entity] && now - this._pending[item.entity] < PENDING_MS;
        let text;
        let due = false;
        if (isNaN(n)) text = "Count unavailable";
        else if (n >= every) {
          due = true;
          text = n > every ? `Due now · ${n - every} ${unit} overdue` : "Due now";
        } else text = `${n} of ${every} · ${every - n} ${unit} to go`;
        const tone = due ? "var(--warning-color)" : "var(--primary-color)";
        const pct = isNaN(n) ? 0 : Math.min(100, (n / every) * 100);
        return `<div class="r${due ? " due" : ""}" style="--c:${tone}">
          <div class="ic"><ha-icon icon="${esc(item.icon || "mdi:wrench-clock")}"></ha-icon></div>
          <div class="tx"><div class="n">${esc(item.name)}</div><div class="s">${esc(text)}</div><div class="pg"><i style="width:${pct.toFixed(0)}%"></i></div></div>
          <button class="btn" data-i="${i}"${pending || isNaN(n) ? " disabled" : ""} aria-label="${esc(item.name)} done">${pending ? "Resetting…" : "Done"}</button>
        </div>`;
      })
      .join("");
    this.shadowRoot.innerHTML = `<div class="tile">${rows}</div>`;
  }
}

const mix = (a, b, p) => `color-mix(in srgb, ${a} ${p}%, ${b})`;
const PHASE_COLORS = {
  Filling: mix("var(--primary-color)", "var(--secondary-text-color)", 55),
  Heating: "var(--error-color)",
  Washing: "var(--primary-color)",
  Rinsing: mix("var(--primary-color)", "var(--card-background-color)", 45),
  Spinning: mix("var(--primary-color)", "var(--error-color)", 50),
  Starting: mix("var(--warning-color)", "var(--secondary-text-color)", 55),
  Drying: "var(--warning-color)",
  Finishing: mix("var(--warning-color)", "var(--card-background-color)", 50),
  Cooling: "var(--success-color)",
  Stopped: "var(--state-inactive-color)",
  "Anti-crease": mix("var(--warning-color)", "var(--error-color)", 50),
};
const MACHINE_COLORS = { washer: "var(--primary-color)", dryer: "var(--warning-color)" };
const hatch = (c) => `repeating-linear-gradient(135deg, ${c} 0 6px, color-mix(in srgb, ${c} 45%, transparent) 6px 12px)`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = 86400000;
const GAP_DRAW_MAX = 60;

const startMs = (c, now) => {
  if (c.ts) return c.ts * 1000;
  const m = /(\d{1,2}) (\w{3}) (\d{1,2}):(\d{2})/.exec(c.start || "");
  if (!m) return NaN;
  const d = new Date(new Date(now).getFullYear(), MONTHS.indexOf(m[2]), +m[1], +m[3], +m[4]);
  if (d.getTime() > now + DAY) d.setFullYear(d.getFullYear() - 1);
  return d.getTime();
};

const RUNS_STYLE = sheet(`
  :host { display: block; }
  .tile { padding-block: var(--ds-space-1) var(--ds-space-3); }
  .load { padding: 10px 0; border-top: 1px solid var(--divider-color); cursor: pointer; min-height: var(--ds-touch); }
  .load:first-child { border-top: none; }
  .load:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; border-radius: var(--ds-space-2); }
  .day { font-weight: 600; margin-bottom: 6px; }
  .track { position: relative; height: 22px; }
  .seg { position: absolute; top: 0; height: 22px; border-radius: 6px; display: flex; overflow: hidden; }
  .seg i { display: block; height: 100%; }
  .gap { position: absolute; top: 10px; border-top: 2px dashed var(--secondary-text-color); }
  .gap span { position: absolute; left: 0; right: 0; top: -17px; text-align: center; font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; }
  .meta { display: flex; flex-wrap: wrap; column-gap: 12px; row-gap: 2px; margin-top: 6px; font-size: 12px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .meta b { color: var(--primary-text-color); font-weight: 600; }
  .meta b.off { color: var(--warning-color); }
  .legend { display: flex; flex-direction: column; gap: 4px 12px; padding-top: 10px; border-top: 1px solid var(--divider-color); font-size: 11px; color: var(--secondary-text-color); }
  .lg { display: flex; flex-wrap: wrap; gap: 4px 12px; }
  .lg b { font-weight: 600; color: var(--primary-text-color); min-width: 52px; }
  .legend span.nd::before { background: var(--h); }
  .legend span::before { content: ""; display: inline-block; width: 9px; height: 9px; border-radius: 2px; background: var(--c); margin-right: 4px; vertical-align: -1px; }
  .empty { padding: 14px 0; color: var(--secondary-text-color); }
  .load.cr { display: flex; align-items: center; gap: var(--ds-space-3); min-height: 0; }
  .load.cr .day { flex: 1; margin: 0; }
  .load.cr .day small { display: block; font-weight: 400; font-size: 12px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .load.cr small b.off { color: var(--warning-color); font-weight: 600; }
  .load.cr > b { font-variant-numeric: tabular-nums; }
  .load.cr ha-icon { --mdc-icon-size: 18px; color: var(--secondary-text-color); }
`);

class LaundryRunsCard extends HTMLElement {
  setConfig(config) {
    if (!config || !config.washer || !config.dryer) throw new Error("laundry-runs-card: washer and dryer are required");
    this._config = config;
    if (!this.shadowRoot) {
      mount(this, tokens, primitives, RUNS_STYLE);
      const open = (el) => {
        const l = el && this._shown && this._shown[el.dataset.i];
        if (!l) return;
        drillOr(this, this._detail(l), l.wash ? this._config.washer : this._config.dryer);
      };
      this.shadowRoot.addEventListener("click", (e) => open(e.target.closest(".load")));
      this.shadowRoot.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("load")) {
          e.preventDefault();
          open(e.target);
        }
      });
    }
  }

  getCardSize() {
    return 5;
  }

  set hass(hass) {
    const sig = [this._config.washer, this._config.dryer].map((e) => hass.states[e] && hass.states[e].last_updated).join();
    this._hass = hass;
    if (sig === this._sig) return;
    this._sig = sig;
    this._render();
  }

  _runs(machine) {
    const s = this._hass.states[this._config[machine]];
    const now = Date.now();
    return ((s && s.attributes.cycles) || [])
      .map((c) => ({ ...c, machine, at: startMs(c, now), minutes: +c.minutes || 0 }))
      .filter((r) => !isNaN(r.at));
  }

  _detail(l) {
    const first = l.wash || l.dry;
    const day = dayIn(new Date(first.at), this._hass.config?.time_zone, { weekday: "long", day: "numeric", month: "long" });
    const part = (r, name) => {
      const phases = (r.phases || []).filter((p) => p[1] > 0).map((p) => `- ${p[0]}: ${Math.round(p[1])} min`);
      return [`**${name}** ${clock(r.at, this._hass.config?.time_zone)} · ${r.minutes} min · ${num(r.kwh)} kWh · ${num(r.cost)} kr`, ...phases].join("\n");
    };
    const wait = l.wash && l.dry ? `Wait between wash and dry: ${span(Math.max(0, Math.round((l.dry.at - l.wash.at) / 60000 - l.wash.minutes)))}` : "";
    return { type: "markdown", title: day, content: [l.wash && part(l.wash, "Wash"), wait, l.dry && part(l.dry, "Dry")].filter(Boolean).join("\n\n") };
  }

  _render() {
    if (!this._config || !this._hass) return;
    const washes = this._runs("washer").sort((a, b) => a.at - b.at);
    const dries = this._runs("dryer").sort((a, b) => a.at - b.at);
    const typical = { washer: washes.length >= 3 ? median(washes.map((r) => r.minutes)) : NaN, dryer: dries.length >= 3 ? median(dries.map((r) => r.minutes)) : NaN };
    const loads = washes.map((w) => ({ wash: w }));
    for (const d of dries) {
      const end = (r) => r.at + r.minutes * 60000;
      const host = loads
        .filter((l) => !l.dry && end(l.wash) <= d.at + 60000 && d.at - end(l.wash) <= DAY && !washes.some((w) => w.at > l.wash.at && w.at < d.at))
        .pop();
      if (host) host.dry = d;
      else loads.push({ dry: d });
    }
    const shown = loads.sort((a, b) => (b.wash || b.dry).at - (a.wash || a.dry).at).slice(0, this._config.loads || 6);
    this._shown = shown;
    if (!shown.length) {
      this.shadowRoot.innerHTML = `<div class="tile"><div class="empty">No runs recorded yet.</div></div>`;
      return;
    }
    if (this._config.compact) {
      const tz = this._hass.config?.time_zone;
      const part = (r, name) => {
        const t = typical[r.machine];
        const off = !isNaN(t) && (r.minutes > t * 1.3 || r.minutes < t * 0.7);
        return `${name} ${off ? `<b class="off">${r.minutes} min</b>` : `${r.minutes} min`}`;
      };
      const crow = shown
        .map((l, i) => {
          const first = l.wash || l.dry;
          const day = dayIn(new Date(first.at), tz, { weekday: "short", day: "numeric", month: "short" });
          const cost = (l.wash ? +l.wash.cost || 0 : 0) + (l.dry ? +l.dry.cost || 0 : 0);
          const parts = [l.wash && part(l.wash, "Wash"), l.dry && part(l.dry, "Dry")].filter(Boolean).join(" · ");
          return `<div class="load cr" data-i="${i}" tabindex="0" role="button" aria-label="${esc(day)}, show run details"><div class="day">${esc(day)}<small>${parts}</small></div><b>${esc(num(cost))} kr</b><ha-icon icon="mdi:chevron-right"></ha-icon></div>`;
        })
        .join("");
      this.shadowRoot.innerHTML = `<div class="tile">${crow}</div>`;
      return;
    }
    const gapOf = (l) => (l.wash && l.dry ? Math.max(0, Math.round((l.dry.at - l.wash.at) / 60000 - l.wash.minutes)) : 0);
    const drawn = (l) => (l.wash ? l.wash.minutes : 0) + (l.dry ? l.dry.minutes : 0) + Math.min(gapOf(l), GAP_DRAW_MAX) + (l.wash && l.dry ? 4 : 0);
    const scale = Math.max(150, ...shown.map(drawn));
    const pct = (m) => ((m / scale) * 100).toFixed(2);
    const used = new Set();
    const bar = (r, left) => {
      const ph = (r.phases || []).filter((p) => p[1] > 0);
      const total = ph.reduce((a, p) => a + p[1], 0);
      const inner = total
        ? ph
            .map((p) => {
              used.add(p[0]);
              return `<i style="width:${((p[1] / total) * 100).toFixed(2)}%;background:${PHASE_COLORS[p[0]] || MACHINE_COLORS[r.machine]}" title="${esc(p[0])} ${Math.round(p[1])} min"></i>`;
            })
            .join("")
        : "";
      if (!total) used.add(`${r.machine}:none`);
      return `<div class="seg" style="left:${pct(left)}%;width:${pct(r.minutes)}%;${total ? "" : `background:${hatch(MACHINE_COLORS[r.machine])}`}">${inner}</div>`;
    };
    const meta = (r) => {
      const t = typical[r.machine];
      const off = !isNaN(t) && (r.minutes > t * 1.3 || r.minutes < t * 0.7);
      const name = r.machine === "washer" ? "Wash" : "Dry";
      return `<span>${name} ${esc(clock(r.at, this._hass.config?.time_zone))} · <b${off ? ' class="off"' : ""}>${r.minutes} min</b> · <b>${num(r.kwh)} kWh</b> · <b>${num(r.cost)} kr</b></span>`;
    };
    const rows = shown
      .map((l, i) => {
        const first = l.wash || l.dry;
        const day = dayIn(new Date(first.at), this._hass.config?.time_zone, { weekday: "short", day: "numeric", month: "short" });
        let track = "";
        let x = 0;
        if (l.wash) {
          track += bar(l.wash, 0);
          x = l.wash.minutes;
        }
        if (l.wash && l.dry) {
          const g = gapOf(l);
          const w = Math.min(g, GAP_DRAW_MAX);
          track += `<div class="gap" style="left:${pct(x + 2)}%;width:${pct(w)}%"><span>⌛ ${esc(span(g))}</span></div>`;
          x += w + 4;
        }
        if (l.dry) track += bar(l.dry, x);
        return `<div class="load" data-i="${i}" tabindex="0" role="button" aria-label="${esc(day)}, show run details"><div class="day">${esc(day)}</div><div class="track">${track}</div><div class="meta">${l.wash ? meta(l.wash) : ""}${l.dry ? meta(l.dry) : ""}</div></div>`;
      })
      .join("");
    const groups = [
      ["Washer", "washer", ["Filling", "Heating", "Washing", "Rinsing", "Spinning"]],
      ["Dryer", "dryer", ["Starting", "Drying", "Finishing", "Cooling", "Anti-crease", "Stopped"]],
    ];
    const legend = groups
      .map(([label, machine, phases]) => {
        const items = phases.filter((k) => used.has(k)).map((k) => `<span style="--c:${PHASE_COLORS[k]}">${esc(k)}</span>`);
        if (used.has(`${machine}:none`)) items.push(`<span style="--c:${MACHINE_COLORS[machine]};--h:${hatch(MACHINE_COLORS[machine])}" class="nd">No phase data</span>`);
        return items.length ? `<div class="lg"><b>${label}</b>${items.join("")}</div>` : "";
      })
      .join("");
    this.shadowRoot.innerHTML = `<div class="tile">${rows}<div class="legend">${legend}</div></div>`;
  }
}

customElements.define("laundry-machine-card", LaundryMachineCard);
customElements.define("plug-cost-card", PlugCostCard);
customElements.define("laundry-care-card", LaundryCareCard);
customElements.define("laundry-runs-card", LaundryRunsCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "laundry-machine-card", name: "Laundry machines", description: "Washer and dryer state, elapsed time, power and last cycle" });
window.customCards.push({ type: "laundry-care-card", name: "Laundry care", description: "Cycles since each care task, with progress to due and a Done reset" });
window.customCards.push({ type: "laundry-runs-card", name: "Laundry runs", description: "Recent loads as phase-coloured wash and dry bars with the wait between" });
window.customCards.push({ type: "plug-cost-card", name: "Plug cost", description: "Estimated cost per plug: this month, today, week, quarter and last month" });
