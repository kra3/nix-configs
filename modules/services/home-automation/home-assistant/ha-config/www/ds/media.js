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

export const stepVolume = (v, dir, step = 0.02) => Math.min(1, Math.max(0, Math.round(((v ?? 0) + dir * step) * 100) / 100));

export const volFromY = (y, top, height) => Math.min(1, Math.max(0, Math.round((1 - (y - top) / height) * 100) / 100));

export const swipeDir = (dx, dy, th = 50) => (Math.abs(dx) >= th && Math.abs(dx) > Math.abs(dy) * 1.5 ? (dx < 0 ? "next" : "prev") : null);

export const supports = (attrs, bit) => attrs?.supported_features == null || (attrs.supported_features & bit) !== 0;

export const letterIndex = (list) => {
  const m = {};
  list.forEach((x, i) => { const c = (String(x)[0] || "#").toUpperCase(); const k = /[A-Z]/.test(c) ? c : "#"; if (!(k in m)) m[k] = i; });
  return m;
};

const SKIP = ["media_player.ma_lg_webos_tv_oled77c35la", "media_player.home_theater_2"];
const twin = (e) => (e.startsWith("media_player.ma_") ? `media_player.${e.slice(16)}` : `media_player.ma_${e.slice(13)}`);

export const extraPlayers = (states, players, now = Date.now()) => {
  const shown = new Set(players.flatMap((p) => [p.entity, p.receiver].filter(Boolean)));
  return Object.entries(states)
    .filter(([e, s]) => e.startsWith("media_player.") && !shown.has(e) && !shown.has(twin(e)) && !SKIP.includes(e)
      && !s.attributes?.hidden && !s.attributes?.entity_category
      && (s.state === "playing" || (s.state === "paused" && now - Date.parse(s.last_changed) < 600000)))
    .map(([e, s]) => ({ entity: e, name: s.attributes?.friendly_name || e, icon: s.attributes?.icon, ma: e.startsWith("media_player.ma_") }));
};

export const FILTERS = [["all", "All", null], ["artist", "Artist", "artist"], ["album", "Album", "album"], ["track", "Track", "track"], ["playlist", "Playlist", "playlist"], ["radio", "Radio", "radio"], ["podcast", "Podcast", "podcast"]];

const PLURAL = { artists: "artist", albums: "album", tracks: "track", playlists: "playlist", radio: "radio", podcasts: "podcast", audiobooks: "audiobook" };

export const searchTypes = (filter) => FILTERS.find((f) => f[0] === filter)?.[2] || null;

export const parseSearch = (resp) =>
  Object.entries(PLURAL).flatMap(([k, t]) => (resp?.[k] || []).map((x) => ({ ...x, media_type: x.media_type || t })));
