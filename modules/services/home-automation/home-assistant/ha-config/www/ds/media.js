const live = (s) => s?.state === "playing" || s?.state === "paused";
const rank = (s) => (s?.state === "playing" ? 0 : s?.state === "paused" ? 1 : 2);

export const orderPlayers = (players, states) =>
  players.map((p, i) => [p, i]).sort((a, b) => rank(states[a[0].entity]) - rank(states[b[0].entity]) || a[1] - b[1]).map(([p]) => p);

export const defaultTarget = (players, states) => {
  const ma = players.filter((p) => p.ma);
  const active = ma.filter((p) => live(states[p.entity])).sort((a, b) => Date.parse(states[b.entity].last_changed) - Date.parse(states[a.entity].last_changed));
  return (active[0] || ma[0] || players[0])?.entity;
};

export const mergeEvents = (byCalendar, limit = 5) =>
  Object.entries(byCalendar || {})
    .flatMap(([calendar, v]) => (v?.events || []).map((e) => ({ ...e, calendar })))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .slice(0, limit);

export const mergeRecent = (lists, limit = 20) => {
  const out = [];
  for (let i = 0; out.length < limit && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && out.length < limit) out.push(l[i]);
  return out;
};

export const mergeResume = (lists, limit = 10) => {
  const seen = new Map();
  for (const it of lists.flat()) if (it?.id && !seen.has(it.id)) seen.set(it.id, it);
  return [...seen.values()].sort((a, b) => (Date.parse(b.played_at) || 0) - (Date.parse(a.played_at) || 0)).slice(0, limit);
};
