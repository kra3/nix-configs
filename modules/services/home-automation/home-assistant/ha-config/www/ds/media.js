const live = (s) => s?.state === "playing" || s?.state === "paused";
const rank = (s) => (s?.state === "playing" ? 0 : s?.state === "paused" ? 1 : 2);

export const orderPlayers = (players, states) =>
  players.map((p, i) => [p, i]).sort((a, b) => rank(states[a[0].entity]) - rank(states[b[0].entity]) || a[1] - b[1]).map(([p]) => p);

export const defaultTarget = (players, states) => {
  const ma = players.filter((p) => p.ma);
  const active = ma.filter((p) => live(states[p.entity])).sort((a, b) => Date.parse(states[b.entity].last_changed) - Date.parse(states[a.entity].last_changed));
  return (active[0] || ma[0] || players[0])?.entity;
};

export const ymdIn = (d, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);

export const startMs = (v, tz = "UTC") => {
  if (v.includes("T")) return Date.parse(v);
  const guess = Date.parse(`${v}T00:00:00Z`);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(guess).map((x) => [x.type, +x.value]));
  return guess - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - guess);
};

export const mergeEvents = (byCalendar, limit = 5, tz = "UTC") =>
  Object.entries(byCalendar || {})
    .flatMap(([calendar, v]) => (v?.events || []).map((e) => ({ ...e, calendar, ms: startMs(e.start, tz) })))
    .sort((a, b) => a.ms - b.ms)
    .slice(0, limit);

export const mergeRecent = (lists, limit = 20) => {
  const out = [];
  for (let i = 0; out.length < limit && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && out.length < limit) out.push(l[i]);
  return out;
};

const resumeKey = (it) => `${(it.series || it.name || "").toLowerCase()}|${it.episode || ""}`;

export const mergeResume = (lists, limit = 10) => {
  const seen = new Map();
  const t = (x) => Date.parse(x.played_at) || 0;
  for (const it of lists.flat()) {
    const k = resumeKey(it);
    if (it && !(seen.has(k) && t(seen.get(k)) >= t(it))) seen.set(k, it);
  }
  return [...seen.values()].sort((a, b) => t(b) - t(a)).slice(0, limit);
};
