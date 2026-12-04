import { clock } from "./time.js?v=67";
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
