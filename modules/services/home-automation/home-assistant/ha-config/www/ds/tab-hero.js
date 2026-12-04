import { clock, dayIn } from "./time.js?v=54";
const GONE = ["unknown", "unavailable", "", undefined, null];
const TONES = { success: "var(--success-color)", warning: "var(--warning-color)", error: "var(--error-color)", info: "var(--info-color)" };
const H = 3600000;

export const toneColor = (t) => TONES[t] || null;

export const priceRows = (s) =>
  (s?.attributes?.data || [])
    .map((r) => ({ start: Date.parse(r.start_time), end: Date.parse(r.end_time), price: Number(r.price_per_kwh) }))
    .filter((r) => !isNaN(r.start) && !isNaN(r.end) && isFinite(r.price))
    .sort((a, b) => a.start - b.start);

const current = (rows, now) => rows.find((r) => r.start <= now && now < r.end);

export const priceBand = (rows, now, tz) => {
  const cur = current(rows, now);
  const day = dayIn(now, tz);
  const today = rows.filter((r) => dayIn(r.start, tz) === day).map((r) => r.price);
  if (!cur || !today.length) return "normal";
  const [lo, hi] = [Math.min(...today), Math.max(...today)];
  if (hi - lo < 0.01) return "normal";
  const pos = (cur.price - lo) / (hi - lo);
  return pos < 1 / 3 ? "cheap" : pos > 2 / 3 ? "expensive" : "normal";
};

export const cheapestWindow = (rows, now, hours = 3) => {
  const cur = current(rows, now);
  if (!cur) return null;
  const len = hours * H;
  let best = null;
  for (const r of rows.filter((x) => x.start >= cur.start && x.start + len <= cur.start + 24 * H)) {
    const win = rows.filter((x) => x.start >= r.start && x.start < r.start + len);
    if (win.reduce((a, x) => a + (x.end - x.start), 0) !== len) continue;
    const avg = win.reduce((a, x) => a + x.price * (x.end - x.start), 0) / len;
    if (!best || avg < best.avg) best = { start: r.start, end: r.start + len, avg };
  }
  return best;
};

const hourly = (rows) => {
  const m = new Map();
  for (const r of rows) {
    const k = Math.floor(r.start / H) * H;
    const b = m.get(k) || { start: k, end: k + H, sum: 0, ms: 0 };
    b.sum += r.price * (r.end - r.start);
    b.ms += r.end - r.start;
    m.set(k, b);
  }
  return [...m.values()].map((b) => ({ start: b.start, end: b.end, price: b.sum / b.ms }));
};

const BAND = { cheap: ["Cheap now", "success"], normal: ["Normal price now", "none"], expensive: ["Expensive now", "warning"] };

export const energyHero = (states, cfg, now = Date.now(), tz) => {
  const rows = priceRows(states[cfg.timeline]);
  const cur = current(rows, now);
  if (!cur) return { tone: "none", sentence: "No electricity price for now yet." };
  const [word, tone] = BAND[priceBand(rows, now, tz)];
  const win = cheapestWindow(rows, now);
  const day = !win || dayIn(win.start, tz) === dayIn(now, tz) ? "" : " tomorrow";
  const tail = !win ? "" : win.start <= now ? " Now is the cheapest 3 h ahead." : ` Cheapest 3 h from ${clock(win.start, tz)}${day}.`;
  const shown = hourly(rows.filter((r) => r.start >= cur.start && r.start < cur.start + 24 * H));
  return {
    tone,
    sentence: `${word}, ${cur.price.toFixed(2)} kr/kWh.${tail}`,
    ribbon: {
      bars: shown.map((b) => ({ price: b.price, now: b.start <= now && now < b.end, cheap: !!win && b.start < win.end && b.end > win.start })),
      end: clock(shown.at(-1).end, tz),
    },
  };
};

const PHASE = { "Anti-crease": "on anti-crease", Stopped: "finishing" };
const phaseOf = (s) => (s && !GONE.includes(s.state) && s.state !== "Off" ? s.state : "");

export const laundryHero = (states, cfg) => {
  const parts = [];
  const values = [];
  let tone = "none";
  for (const m of cfg.machines) {
    const status = states[m.status]?.state;
    const phase = phaseOf(states[m.phase]);
    const name = m.name.toLowerCase();
    if (status === "Running") {
      if (tone === "none") tone = "info";
      parts.push(`The ${name} is ${phase ? PHASE[phase] || phase.toLowerCase() : "running"}`);
    } else if (status === "Done") {
      tone = "warning";
      parts.push(`The ${name} is done and not emptied`);
    } else if (status !== "Idle") parts.push(`The ${name} is not reporting`);
    values.push({ name: m.name, text: status === "Running" && phase ? phase : status && !GONE.includes(status) ? status : "Unknown" });
  }
  const due = (cfg.care || []).filter((c) => Number(states[c.entity]?.state) >= c.every).length;
  if (cfg.care?.length) values.push({ name: "Care due", text: String(due) });
  const idle = cfg.machines.length === 2 ? "Both machines are idle." : `The ${cfg.machines[0].name.toLowerCase()} is idle.`;
  return { tone, sentence: parts.length ? `${parts.join(". ")}.` : idle, values };
};
