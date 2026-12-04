const RECENT_MS = 30 * 60000;
const STARTUP_MS = 2 * 60000;
const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export const lastSeen = (states, snapshots = [], now = Date.now(), started = NaN) =>
  snapshots
    .map((s) => ({ id: s.image, s: states[s.image], name: s.name }))
    .filter(({ s }) => s?.attributes?.entity_picture && !isNaN(Date.parse(s.state)))
    .map(({ id, s, name }) => ({ id, url: s.attributes.entity_picture, name, at: Date.parse(s.state) }))
    .filter((x) => now - x.at <= RECENT_MS && !(x.at - started < STARTUP_MS))
    .sort((a, b) => b.at - a.at)[0] || null;

export const seenText = (at, now = Date.now()) => {
  const d = new Date(at);
  return new Date(now).toDateString() === d.toDateString() ? hhmm(d) : `Yesterday ${hhmm(d)}`;
};
