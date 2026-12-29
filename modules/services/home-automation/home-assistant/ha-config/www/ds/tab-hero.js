import { clock } from "./time.js?v=@localVersion@";
const GONE = ["unknown", "unavailable", "", undefined, null];
const TONES = { success: "var(--success-color)", warning: "var(--warning-color)", error: "var(--error-color)", info: "var(--info-color)" };
const num = (s) => (s && !GONE.includes(s.state) && isFinite(s.state) ? Number(s.state) : null);

export const toneColor = (t) => TONES[t] || null;

export const energyHero = (states, cfg) => {
  const cost = num(states[cfg.cost]);
  const kwh = num(states[cfg.energy]);
  const w = num(states[cfg.power]);
  if (cost === null) return { tone: "none", sentence: "No energy data for today yet." };
  return { tone: "none", sentence: `${Math.round(cost)} kr so far today${kwh !== null ? `, ${kwh.toFixed(1)} kWh` : ""}.${w !== null ? ` Using ${Math.round(w)} W now.` : ""}` };
};

const PHASE = { "Anti-crease": "on anti-crease", Stopped: "finishing" };
const phaseOf = (s) => (s && !GONE.includes(s.state) && s.state !== "Off" ? s.state : "");

export const laundryHero = (states, cfg, now = Date.now(), tz) => {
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
    if (status !== "Idle") values.push({ name: m.name, text: status === "Running" && phase ? phase : status && !GONE.includes(status) ? status : "Unknown" });
  }
  const due = (cfg.care || []).filter((c) => Number(states[c.entity]?.state) >= c.every).length;
  if (due > 0) values.push({ name: "Care due", text: String(due) });
  const idle = cfg.machines.length === 2 ? "Both machines are idle." : `The ${cfg.machines[0].name.toLowerCase()} is idle.`;
  const last = cfg.machines
    .map((m) => ({ name: m.name, t: Date.parse(states[m.last_cycle]?.state) }))
    .filter((x) => !isNaN(x.t))
    .sort((a, b) => b.t - a.t)[0];
  const dn = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(t).map((x) => [x.type, x.value])); return Date.UTC(p.year, p.month - 1, p.day) / 86400000; };
  const ago = last && dn(now) - dn(last.t);
  const when = !last ? "" : ago <= 0 ? `today at ${clock(last.t, tz)}` : ago === 1 ? "yesterday" : `${ago} days ago`;
  const tail = last ? ` Last run: ${last.name.toLowerCase()}, ${when}.` : "";
  return { tone, sentence: parts.length ? `${parts.join(". ")}.` : idle + tail, values };
};

const group = (v) => Math.round(v).toLocaleString("en-US");
const TO_MIN = { h: 60, s: 1 / 60, d: 1440 };
const hm = (x) => { const t = Math.round(x); const h = Math.floor(t / 60); const m = t % 60; return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`; };
const pct = (v, goal) => Math.max(0, Math.min(100, Math.round((v / goal) * 100)));
const goalOr = (v, d) => (Number(v) > 0 ? Number(v) : d);

export const healthHero = (states, cfg) => {
  const cg = cfg.goals || {};
  const goal = (k, d) => goalOr(typeof cg[k] === "string" ? states[cg[k]]?.state : cg[k], d);
  const g = { steps: goal("steps", 10000), active: goal("active", 250), sleep: goal("sleep", 7.5) };
  const gk = (k) => (typeof cg[k] === "string" ? { goal: cg[k] } : {});
  const sl = states[cfg.sleep];
  const sleepRaw = num(sl);
  const sleep = sleepRaw === null ? null : sleepRaw * (TO_MIN[sl.attributes?.unit_of_measurement] ?? 1);
  const steps = num(states[cfg.steps]);
  const active = num(states[cfg.active]);
  const parts = [sleep !== null && `Slept ${hm(sleep)}`, steps !== null && `${group(steps)} steps so far`].filter(Boolean);
  if (!parts.length && active !== null) parts.push(`${group(active)} active kcal so far`);
  const rings = [
    steps !== null && { name: "Steps", ...gk("steps"), pct: pct(steps, g.steps), text: `${group(steps)} / ${group(g.steps)}` },
    active !== null && { name: "Active", ...gk("active"), pct: pct(active, g.active), text: `${group(active)} / ${group(g.active)} kcal` },
    sleep !== null && { name: "Sleep", ...gk("sleep"), pct: pct(sleep, g.sleep * 60), text: `${hm(sleep)} / ${g.sleep} h` },
  ].filter(Boolean);
  return { tone: "none", sentence: parts.length ? `${parts.join(", ")}.` : "No health data today yet.", rings };
};

const COMFORT = { Cool: "info", Cold: "info", Warm: "warning", Humid: "warning", Dry: "warning", Hot: "error" };
export const comfortTone = (word) => COMFORT[word] || "none";

const VENT = {
  air_out: (r) => `Open a window in ${r}.`,
  air_out_briefly: (r) => `Air out ${r} briefly.`,
  keep_closed: () => "Keep windows closed: outside is more humid.",
};
const COMFORT_ICON = { Cool: "mdi:snowflake", Cold: "mdi:snowflake-alert", Warm: "mdi:white-balance-sunny", Hot: "mdi:thermometer-alert", Humid: "mdi:water", Dry: "mdi:water-off" };
const RANK = { error: 3, warning: 2, info: 1, none: 0 };
const worst = (tones) => tones.reduce((w, t) => (RANK[t] > RANK[w] ? t : w), "none");

export const climateHero = (states, cfg) => {
  const c = states[cfg.comfort]?.state;
  const v = states[cfg.ventilation];
  const open = states[cfg.open]?.state;
  const rep = states[cfg.sensors]?.state;
  const off = (cfg.rooms || [])
    .map((r) => ({ ...r, word: states[r.comfort]?.state }))
    .filter((r) => COMFORT[r.word]);
  const groups = {};
  for (const r of off) (groups[r.word] ||= []).push(r.name);
  const order = Object.keys(groups).sort((x, y) => RANK[comfortTone(y)] - RANK[comfortTone(x)]);
  const rooms = order.map((w) => (groups[w].length === 1 ? `${groups[w][0]} ${w.toLowerCase()}` : `${groups[w].length} rooms ${w.toLowerCase()}`)).join(", ");
  const noData = !c || GONE.includes(c) || c === "No data";
  const comfort = rooms ? `${rooms[0].toUpperCase()}${rooms.slice(1)}.` : c === "All comfortable" ? "All rooms comfortable." : noData ? "No room climate data." : `${c}.`;
  const vent = VENT[v?.attributes?.action]?.(String(v.state).split(": ").slice(1).join(": "));
  const opened = !open || GONE.includes(open) || open === "All closed" ? [] : open.split(", ").filter(Boolean);
  const silent = !rep || GONE.includes(rep) || rep === "All reporting";
  const chips = [
    ...off.map((r) => ({ icon: COMFORT_ICON[r.word], text: r.name, tone: comfortTone(r.word), entity: r.comfort })),
    ...opened.map((n) => ({ icon: /door/i.test(n) ? "mdi:door-open" : "mdi:window-open-variant", text: n, tone: "none", entity: cfg.open })),
    ...(silent ? [] : [{ icon: "mdi:access-point-network-off", text: rep, tone: "error", entity: cfg.sensors }]),
  ];
  const houseTone = !rooms && !noData && c !== "All comfortable" && comfort !== "All rooms comfortable." ? "warning" : "none";
  const tone = worst([...off.map((r) => comfortTone(r.word)), silent ? "none" : "error", houseTone]);
  const airOut = ["air_out", "air_out_briefly"].includes(v?.attributes?.action);
  return {
    tone: tone !== "none" ? tone : airOut ? "info" : "none",
    sentence: [comfort, vent].filter(Boolean).join(" ").replace(/ \+(\d+)\b/g, " and $1 more"),
    chips,
  };
};

const checkFails = (c, s) => {
  const v = num(s);
  if (c.ok) return !c.ok.includes(s.state);
  if (c.bad) return c.bad.includes(s.state);
  if (c.above != null) return v != null && v > c.above;
  return c.below != null && v != null && v < c.below;
};

export const checksHero = (states, cfg) => {
  const bad = [];
  for (const c of cfg.checks) {
    if (c.active && states[c.active]?.state !== "on") continue;
    const s = states[c.entity];
    const gone = !s || GONE.includes(s.state);
    if (!gone && !checkFails(c, s)) continue;
    const v = num(s);
    const text = gone ? `${c.name} not reporting` : (c.text || `${c.name} {state}`).replace("{state}", s.state).replace("{v}", v == null ? s.state : Math.round(v).toLocaleString("en-US"));
    bad.push({ raw: text, text: `${text[0].toUpperCase()}${text.slice(1)}`, tone: gone ? "error" : c.tone || "warning", icon: c.icon || "mdi:alert-circle-outline", entity: c.entity });
  }
  bad.sort((a, b) => RANK[b.tone] - RANK[a.tone]);
  const words = bad.map((b) => b.raw);
  const lead = words.length > 2 ? `${words.slice(0, 2).join(", ")} and ${words.length - 2} more` : words.join(" and ");
  return {
    sentence: bad.length ? `${lead[0].toUpperCase()}${lead.slice(1)}.` : cfg.ok || "All clear.",
    tone: worst(bad.map((b) => b.tone)),
    chips: bad,
  };
};
