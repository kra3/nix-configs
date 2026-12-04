const live = (s) => s?.state === "playing" || s?.state === "paused";
const rank = (s) => (s?.state === "playing" ? 0 : s?.state === "paused" ? 1 : 2);

export const orderPlayers = (players, states) =>
  players.map((p, i) => [p, i]).sort((a, b) => rank(states[a[0].entity]) - rank(states[b[0].entity]) || a[1] - b[1]).map(([p]) => p);

export const defaultTarget = (players, states) => {
  const ma = players.filter((p) => p.ma);
  const active = ma.filter((p) => live(states[p.entity])).sort((a, b) => Date.parse(states[b.entity].last_changed) - Date.parse(states[a.entity].last_changed));
  return (active[0] || ma[0] || players[0])?.entity;
};

export const groupPlayers = (active, players, states) => {
  const out = new Map();
  for (const p of active) {
    const g = states[p.entity]?.attributes?.group_members || [];
    const key = g.length > 1 ? g[0] : p.entity;
    if (out.has(key)) continue;
    const names = players.filter((x) => g.includes(x.entity)).map((x) => x.name);
    const extra = g.filter((e) => !players.some((x) => x.entity === e)).map((e) => states[e]?.attributes?.friendly_name || e);
    out.set(key, { player: players.find((x) => x.entity === key) || p, members: g.length > 1 ? [...names, ...extra] : [] });
  }
  return [...out.values()];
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

export const resumeSource = (s) => {
  const o = typeof s === "string" ? { entity: s } : s;
  const server = o.server === "aiostreams" ? "aiostreams" : "jellyfin";
  const app = o.app || (server === "aiostreams" ? "AIOStreams" : "Litefin");
  return { entity: o.entity, server, app, client: o.client || app, user: o.user };
};

export const mergeResume = (lists, limit = 10) => {
  const seen = new Map();
  const t = (x) => Date.parse(x.played_at) || 0;
  for (const { items, server, app, client, user } of lists) {
    for (const it of items || []) {
      const k = it && resumeKey(it);
      if (it && !(seen.has(k) && t(seen.get(k)) >= t(it))) seen.set(k, { ...it, server, app, client, user });
    }
  }
  return [...seen.values()].sort((a, b) => t(b) - t(a)).slice(0, limit);
};

export const isId = (x) => typeof x === "string" && /^[0-9a-f]{32}$/i.test(x);

export const pickSession = (sessions, client, device, after = 0) => {
  const t = (x) => Date.parse(x.LastActivityDate) || 0;
  const mine = (Array.isArray(sessions) ? sessions : []).filter((x) => x.Client === client && String(x.DeviceName).includes(device)).sort((a, b) => t(b) - t(a));
  return mine.length && t(mine[0]) > after ? mine[0] : null;
};

const STALE_MS = 90000;
// One TV app can be signed in to either server, so every server's list is searched.
export const pickTvSession = (lists, client, device, paused, now = Date.now()) => {
  const seen = (x) => [x.LastPlaybackCheckIn, x.LastActivityDate].map((d) => Date.parse(d)).find((v) => v > 0) || 0;
  const found = lists.flatMap(({ sessions, ...server }) => (Array.isArray(sessions) ? sessions : [])
    .filter((x) => x.Client === client && String(x.DeviceName).includes(device) && x.NowPlayingItem?.Id)
    .map((session) => ({ ...server, session, at: seen(session), agrees: !!session.PlayState?.IsPaused === paused })))
    .map((x) => ({ ...x, fresh: now - x.at <= STALE_MS }))
    .filter((x) => paused || x.fresh)
    .sort((a, b) => b.fresh - a.fresh || b.agrees - a.agrees || b.at - a.at);
  const [a, b] = found;
  return !a || (b && b.fresh === a.fresh && b.agrees === a.agrees && b.at === a.at) ? null : a;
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

export const FILTERS = [["all", "All", null], ["artist", "Artist", "artist"], ["album", "Album", "album"], ["track", "Track", "track"], ["playlist", "Playlist", "playlist"], ["radio", "Radio", "radio"], ["podcast", "Podcast", "podcast"], ["audiobook", "Audiobook", "audiobook"]];

const PLURAL = { artists: "artist", albums: "album", tracks: "track", playlists: "playlist", radio: "radio", podcasts: "podcast", audiobooks: "audiobook" };

export const searchTypes = (filter) => FILTERS.find((f) => f[0] === filter)?.[2] || null;

export const parseSearch = (resp) =>
  Object.entries(PLURAL).flatMap(([k, t]) => (resp?.[k] || []).map((x) => ({ ...x, media_type: x.media_type || t })));

export const parseUri = (uri) => { const m = /^([^:]+):\/\/([^/]+)\/(.+)$/.exec(uri || ""); return m ? { provider: m[1], type: m[2], id: m[3] } : null; };

export const unwrap = (r) => { let c = r?.content; if (typeof c === "string") { try { c = JSON.parse(c); } catch (e) { return null; } } return c ?? null; };

const proxy = (x) => x?.image?.proxy_id || x?.metadata?.images?.[0]?.proxy_id || x?.media_item?.metadata?.images?.[0]?.proxy_id || null;

export const imageUrl = (base, x) => { const id = proxy(x); return id ? `${base}/imageproxy/${id}` : null; };

const names = (x) => (x?.artists || x?.media_item?.artists || []).map((a) => a.name).join(", ");

export const parseTracks = (list, base, mediaType = "track") =>
  (Array.isArray(list) ? list : []).map((x) => ({ name: x.name, uri: x.uri, artist: names(x), image: imageUrl(base, x), duration: x.duration, media_type: mediaType }));

export const parseAlbums = (list, base) => parseTracks(list, base, "album").map((x) => ({ ...x, artist: x.artist }));

export const DETAIL = {
  album: { tracks: ["music/albums/album_tracks", "track"] },
  artist: { tracks: ["music/artists/artist_tracks", "track"], albums: "music/artists/artist_albums" },
  playlist: { tracks: ["music/playlists/playlist_tracks", "track"] },
  podcast: { tracks: ["music/podcasts/podcast_episodes", "podcast_episode"] },
};

export const detailArgs = (uri) => { const u = parseUri(uri); return u && { item_id: u.id, provider_instance_id_or_domain: u.provider }; };

export const upNextItems = (items, currentIndex, base, n = 5) =>
  (Array.isArray(items) ? items : []).map((x, i) => ({ ...x, index: i })).filter((x) => x.index > currentIndex).slice(0, n)
    .map((x) => ({ id: x.queue_item_id, index: x.index, name: x.name || x.media_item?.name, artist: names(x), image: imageUrl(base, x) }));

export const isCompact = (w, th = 600) => w > 0 && w < th;

export const teaserOpen = (stored, compact) => !compact || stored === "1";

export const pushRecent = (list, term, max = 8) => {
  const t = (term || "").trim();
  if (!t) return list;
  return [t, ...list.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, max);
};

export const favOnly = (items) => items.filter((x) => x.favorite);

export const pickLast = (lists) => {
  const all = lists.flat();
  const t = (x) => Date.parse(x.last_played) || 0;
  return all.reduce((best, x) => (!best || t(x) > t(best) ? x : best), null);
};

export const SEARCH_TABS = [["recent", "Recent"], ["radio", "Radio"], ["playlist", "Playlists"], ["album", "Albums"], ["artist", "Artists"], ["track", "Tracks"], ["podcast", "Podcasts"], ["audiobook", "Audiobooks"]];

export const ALBUM_TYPES = [["", "All types"], ["album", "Albums"], ["single", "Singles"], ["ep", "EPs"], ["compilation", "Compilations"]];

// Music Assistant answers 500 to a year sort on anything but albums
export const sortsFor = (type) => [["last_played_desc", "Recently played"], ["play_count_desc", "Most played"], ["timestamp_added_desc", "Recently added"], ["sort_name", "A–Z"], ...(type === "album" ? [["year_desc", "Newest year"]] : []), ["random", "Random"]];

export const libQuery = (type, { order, fav, albumType, limit = 50 }) => ({ media_type: type, order_by: sortsFor(type).some(([v]) => v === order) ? order : "last_played_desc", limit, ...(fav ? { favorite: true } : {}), ...(type === "album" && albumType ? { album_type: [albumType] } : {}) });

const artistOf = (x) => x.artist || (x.artists || []).map((a) => a.name).join(", ");

export const itemSub = (x, type) => {
  const album = typeof x.album === "string" ? x.album : x.album?.name;
  const parts = type === "track" ? [artistOf(x), album] : type === "album" ? [artistOf(x)] : [];
  return parts.filter(Boolean).join(" · ");
};

const BRANDS = [["youtube", "#ff0033"], ["aiostreams", "#7c4dff"], ["litefin", "#00a4dc"], ["svt", "#00c46a"], ["moonfin", "#e91e8c"], ["playstation", "#0070d1"]];

export const brandColor = (app) => {
  const k = String(app || "").toLowerCase();
  return BRANDS.find(([n]) => k.includes(n))?.[1] || "var(--primary-color)";
};

export const progress = (a, state, now = Date.now()) => {
  if (!a?.media_duration || a.media_position == null) return null;
  const upd = a.media_position_updated_at ? Date.parse(a.media_position_updated_at) : now;
  const pos = a.media_position + (state === "playing" ? Math.max(0, now - upd) / 1000 : 0);
  return Math.min(1, Math.max(0, pos / a.media_duration));
};

export const sessionNowPlaying = (ses) => {
  const i = ses?.NowPlayingItem;
  if (!i?.Id) return null;
  const sec = (t) => (Number.isFinite(t) ? t / 1e7 : null);
  return { series: i.SeriesName || "", season: i.ParentIndexNumber ?? null, episode: i.IndexNumber ?? null, title: i.Name || "", durationSec: sec(i.RunTimeTicks), positionSec: sec(ses.PlayState?.PositionTicks), paused: !!ses.PlayState?.IsPaused, itemId: i.Id, imageId: i.SeriesId && i.SeriesPrimaryImageTag ? i.SeriesId : i.ImageTags?.Primary ? i.Id : null };
};

export const nowPlaying = (p, s) => {
  const a = s?.attributes || {};
  const app = a.app_name || a.source || "";
  const ep = a.media_season != null && a.media_episode != null ? `S${a.media_season}E${a.media_episode}` : a.media_episode != null ? `E${a.media_episode}` : "";
  const series = a.media_series_title;
  const title = series ? [series, ep].filter(Boolean).join(" · ") : a.media_title || app || "Playing";
  const sub = series ? a.media_title || "" : a.media_artist || "";
  const tv = !!p.apps;
  const where = tv ? [p.name, app].filter((x) => x && x !== title).join(" · ") : p.name;
  const n = (a.group_members?.length || 0) - 1;
  return { title, sub, where, group: n > 0 ? n : 0, app, brand: brandColor(app), next: !!p.ma && supports(a, 32), progress: progress(a, s?.state) };
};
