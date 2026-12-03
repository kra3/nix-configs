import test from "node:test";
import assert from "node:assert/strict";
import { orderPlayers, defaultTarget, mergeEvents, mergeRecent, mergeResume, resumeSource, pickSession, pickTvSession, isId, startMs, ymdIn, stepVolume, volFromY, swipeDir, supports, letterIndex, extraPlayers, FILTERS, searchTypes, parseSearch, parseUri, unwrap, parseTracks, upNextItems, DETAIL, detailArgs, isCompact, teaserOpen, pushRecent, favOnly, pickLast, itemSub, groupPlayers, sortsFor, libQuery } from "./media.js";

const P = [{ entity: "a" }, { entity: "b", ma: true }, { entity: "c", ma: true }, { entity: "d", ma: true }];
const st = (state, last_changed) => ({ state, last_changed });

test("playing before paused before idle, stable", () => {
  const s = { a: st("idle"), b: st("paused"), c: st("playing"), d: st("off") };
  assert.deepEqual(orderPlayers(P, s).map((p) => p.entity), ["c", "b", "a", "d"]);
});

test("default target is most recently changed active MA player", () => {
  const s = { a: st("playing", "2026-01-01T10:00:00Z"), b: st("paused", "2026-01-01T09:00:00Z"), c: st("playing", "2026-01-01T08:00:00Z"), d: st("idle") };
  assert.equal(defaultTarget(P, s), "b");
});

test("default target falls back to first MA player, then first player", () => {
  assert.equal(defaultTarget(P, { a: st("idle") }), "b");
  assert.equal(defaultTarget([{ entity: "a" }], {}), "a");
});

test("events merge across calendars, sorted, limited", () => {
  const r = { "calendar.x": { events: [{ start: "2026-12-03", summary: "x1" }, { start: "2026-12-01T20:00:00+01:00", summary: "x0" }] }, "calendar.y": { events: [{ start: "2026-12-02", summary: "y0" }] }, "calendar.z": {} };
  assert.deepEqual(mergeEvents(r, 2).map((e) => e.summary), ["x0", "y0"]);
  assert.equal(mergeEvents(r)[2].calendar, "calendar.x");
});

test("recent interleaves types and respects limit", () => {
  assert.deepEqual(mergeRecent([[1, 2, 3], [4], [5, 6]], 5), [1, 4, 5, 2, 6]);
});

test("resume dedupes across servers by series+episode, keeps newer, newest first, limited", () => {
  const a = [{ id: "1", series: "Show", episode: "S1E2", played_at: "2026-11-01T10:00:00Z" }, { id: "2", name: "Movie", played_at: "2026-11-03T10:00:00Z" }];
  const b = [{ id: "x", series: "show", episode: "S1E2", played_at: "2026-11-02T10:00:00Z" }, { id: "y", name: "Other" }];
  assert.deepEqual(mergeResume([{ items: a }, { items: b }]).map((x) => x.id), ["2", "x", "y"]);
  assert.equal(mergeResume([{ items: a }, { items: b }], 2).length, 2);
});

test("all-day events parse in the given zone, not UTC", () => {
  assert.equal(startMs("2026-12-05", "Europe/Stockholm"), Date.parse("2026-12-04T23:00:00Z"));
  assert.equal(startMs("2026-07-05", "Europe/Stockholm"), Date.parse("2026-07-04T22:00:00Z"));
  const r = { c: { events: [{ start: "2026-12-05", summary: "a" }, { start: "2026-12-04T23:30:00Z", summary: "b" }] } };
  assert.deepEqual(mergeEvents(r, 5, "Europe/Stockholm").map((e) => e.summary), ["a", "b"]);
  assert.equal(ymdIn(new Date("2026-12-04T23:30:00Z"), "Europe/Stockholm"), "2026-12-05");
});

test("volume step clamps and rounds to 2 dp", () => {
  assert.equal(stepVolume(0.3, 1), 0.32);
  assert.equal(stepVolume(0.01, -1), 0);
  assert.equal(stepVolume(0.99, 1), 1);
  assert.equal(stepVolume(undefined, 1), 0.02);
});

test("volume from drag y: top is loud, bottom is silent", () => {
  assert.equal(volFromY(100, 100, 200), 1);
  assert.equal(volFromY(200, 100, 200), 0.5);
  assert.equal(volFromY(500, 100, 200), 0);
});

test("swipe needs 50px and mostly horizontal", () => {
  assert.equal(swipeDir(-60, 5), "next");
  assert.equal(swipeDir(60, 5), "prev");
  assert.equal(swipeDir(40, 0), null);
  assert.equal(swipeDir(60, 60), null);
});

test("supports checks feature bits, permissive when unknown", () => {
  assert.equal(supports({ supported_features: 4 }, 4), true);
  assert.equal(supports({ supported_features: 16 }, 4), false);
  assert.equal(supports({}, 4), true);
});

test("letter index maps first occurrence, non-letters to #", () => {
  assert.deepEqual(letterIndex(["4K", "Apple", "avocado", "Bar"]), { "#": 0, A: 1, B: 3 });
});

test("extra players: playing or recently paused, minus configured, twins, hidden and skipped", () => {
  const now = Date.parse("2026-11-29T12:00:00Z");
  const S = (state, attributes = {}, last_changed = "2026-11-29T11:59:00Z") => ({ state, attributes, last_changed });
  const states = {
    "media_player.cfg": S("playing"),
    "media_player.ma_cfg": S("playing"),
    "media_player.ma_new": S("playing", { friendly_name: "New" }),
    "media_player.ma_lg_webos_tv_oled77c35la": S("playing"),
    "media_player.home_theater_2": S("playing"),
    "media_player.old": S("paused", {}, "2026-11-29T11:00:00Z"),
    "media_player.recent": S("paused"),
    "media_player.hid": S("playing", { hidden: true }),
    "media_player.cat": S("playing", { entity_category: "diagnostic" }),
    "media_player.idle": S("idle"),
    "light.x": S("on"),
  };
  assert.deepEqual(extraPlayers(states, [{ entity: "media_player.cfg" }], now).map((p) => p.entity), ["media_player.ma_new", "media_player.recent"]);
});

test("search types map filter chips, All is unfiltered", () => {
  assert.equal(searchTypes("all"), null);
  assert.equal(searchTypes("album"), "album");
  assert.equal(FILTERS.length, 8);
});

test("search response flattens by plural key and fills media_type", () => {
  const r = { artists: [{ name: "A", uri: "u1" }], tracks: [{ name: "T", uri: "u2", media_type: "track" }], radio: [{ name: "R", uri: "u3" }], albums: null };
  assert.deepEqual(parseSearch(r).map((x) => [x.name, x.media_type]), [["A", "artist"], ["T", "track"], ["R", "radio"]]);
  assert.deepEqual(parseSearch(undefined), []);
});

const BASE = "https://ma.example";
const TRACK = { uri: "library://track/7", name: "Song", duration: 215, artists: [{ name: "A" }, { name: "B" }], metadata: { images: [{ proxy_id: "abc123", type: "thumb" }] } };

test("parseUri splits provider, type, id", () => {
  assert.deepEqual(parseUri("library://album/42"), { provider: "library", type: "album", id: "42" });
  assert.deepEqual(parseUri("spotify://artist/xyz"), { provider: "spotify", type: "artist", id: "xyz" });
  assert.equal(parseUri("nope"), null);
  assert.deepEqual(detailArgs("library://album/42"), { item_id: "42", provider_instance_id_or_domain: "library" });
});

test("rest_command content unwraps object, list or JSON string", () => {
  assert.deepEqual(unwrap({ status: 200, content: [1] }), [1]);
  assert.deepEqual(unwrap({ status: 200, content: '{"a":1}' }), { a: 1 });
  assert.equal(unwrap({ status: 200, content: "not json" }), null);
  assert.equal(unwrap(undefined), null);
});

test("tracks parse with joined artists and proxied image", () => {
  assert.deepEqual(parseTracks([TRACK], BASE), [{ name: "Song", uri: "library://track/7", artist: "A, B", image: `${BASE}/imageproxy/abc123`, duration: 215, media_type: "track" }]);
  assert.equal(parseTracks([{ ...TRACK, metadata: {} }], BASE)[0].image, null);
  assert.deepEqual(parseTracks(null, BASE), []);
  assert.equal(parseTracks([TRACK], BASE, "podcast_episode")[0].media_type, "podcast_episode");
});

test("up next slices after current_index by queue position, with media_item fallbacks", () => {
  const q = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ queue_item_id: `q${i}`, name: `n${i}`, media_item: i === 3 ? TRACK : { artists: [] } }));
  const r = upNextItems(q, 2, BASE, 3);
  assert.deepEqual(r.map((x) => x.id), ["q3", "q4", "q5"]);
  assert.equal(r[0].artist, "A, B");
  assert.equal(r[0].image, `${BASE}/imageproxy/abc123`);
  assert.deepEqual(upNextItems(q, 7, BASE), []);
});

test("detail commands cover the four kinds", () => {
  assert.equal(DETAIL.artist.albums, "music/artists/artist_albums");
  assert.equal(DETAIL.podcast.tracks[1], "podcast_episode");
});

test("compact is card width under 600, unknown width is not compact", () => {
  assert.equal(isCompact(390), true);
  assert.equal(isCompact(600), false);
  assert.equal(isCompact(0), false);
});

test("teaser open: always wide, stored flag on compact", () => {
  assert.equal(teaserOpen(null, false), true);
  assert.equal(teaserOpen(null, true), false);
  assert.equal(teaserOpen("1", true), true);
  assert.equal(teaserOpen("0", true), false);
});

test("recent searches dedupe case-insensitively, cap at 8, ignore blanks", () => {
  assert.deepEqual(pushRecent(["a", "b"], " B "), ["B", "a"]);
  assert.deepEqual(pushRecent(["a"], "  "), ["a"]);
  const l = pushRecent(["1", "2", "3", "4", "5", "6", "7", "8"], "9");
  assert.equal(l.length, 8);
  assert.equal(l[0], "9");
  assert.equal(l.includes("8"), false);
});

test("favourites filter keeps only favourites", () => {
  assert.deepEqual(favOnly([{ name: "a", favorite: true }, { name: "b" }, { name: "c", favorite: false }]).map((x) => x.name), ["a"]);
});

test("last pick: newest last_played across lists, else first item", () => {
  const a = [{ name: "a", last_played: "2026-01-01T00:00:00Z" }], b = [{ name: "b", last_played: "2026-02-01T00:00:00Z" }];
  assert.equal(pickLast([a, b]).name, "b");
  assert.equal(pickLast([[{ name: "x" }], [{ name: "y" }]]).name, "x");
  assert.equal(pickLast([[], []]), null);
});

test("row subtitle: track artist and album, album artist, type label added by caller", () => {
  assert.equal(itemSub({ artists: [{ name: "A" }, { name: "B" }], album: { name: "Alb" } }, "track"), "A, B · Alb");
  assert.equal(itemSub({ artist: "X" }, "album"), "X");
  assert.equal(itemSub({ artist: "X" }, "radio"), "");
});

test("resume items are tagged with their source and user", () => {
  const r = mergeResume([{ ...resumeSource({ entity: "e", server: "aiostreams", user: "u" }), items: [{ id: "a", name: "A" }] }, { ...resumeSource("s"), items: [{ id: "b", name: "B" }, null] }]);
  assert.deepEqual(r.map((x) => [x.id, x.server, x.app, x.client, x.user]), [["a", "aiostreams", "AIOStreams", "AIOStreams", "u"], ["b", "jellyfin", "Litefin", "Litefin", undefined]]);
});

test("session pick matches client and device, needs newer activity than the baseline", () => {
  const s = [{ Client: "T", DeviceName: "TV", Id: "old", LastActivityDate: "2026-01-01T10:00:00Z" }, { Client: "T", DeviceName: "TV", Id: "new", LastActivityDate: "2026-01-01T10:05:00Z" }, { Client: "T", DeviceName: "Phone", Id: "p", LastActivityDate: "2026-01-01T11:00:00Z" }];
  assert.equal(pickSession(s, "T", "TV").Id, "new");
  assert.equal(pickSession(s, "T", "TV", Date.parse("2026-01-01T10:04:00Z")).Id, "new");
  assert.equal(pickSession(s, "T", "TV", Date.parse("2026-01-01T10:05:00Z")), null);
  assert.equal(pickSession(s, "Q", "TV"), null);
  assert.equal(pickSession(null, "T", "TV"), null);
  assert.equal(pickSession([{ Client: "T", DeviceName: "LG TV", Id: "lg", LastActivityDate: "2026-01-01T10:00:00Z" }], "T", "TV").Id, "lg");
});

test("tv session: either server, playing only, fresh, never a phone", () => {
  const now = Date.parse("2026-01-01T10:00:00Z");
  const s = (id, ago, extra = {}) => ({ Client: "L", DeviceName: "OLED", NowPlayingItem: { Id: id }, LastPlaybackCheckIn: new Date(now - ago).toISOString(), PlayState: { IsPaused: false }, ...extra });
  const pick = (a, b, paused = false) => pickTvSession([{ server: "j", sessions: a }, { server: "a", sessions: b }], "L", "OLED", paused, now);
  assert.equal(pick([s("old", 60000)], [s("new", 5000)]).server, "a");
  assert.equal(pick([s("stale", 600000)], []), null);
  assert.equal(pick([s("phone", 0, { DeviceName: "Pixel" })], []), null);
  assert.equal(pick([s("idle", 0, { NowPlayingItem: null })], [s("real", 20000)]).session.NowPlayingItem.Id, "real");
  assert.equal(pick([s("playing", 0)], [s("held", 30000, { PlayState: { IsPaused: true } })], true).server, "a");
  assert.equal(pick([s("x", 1000)], [s("y", 1000)]), null);
  assert.equal(pick([s("live", 5000)], [s("leftover", 600000, { PlayState: { IsPaused: true } })], true).server, "j");
  assert.equal(pick([s("noci", 0, { LastPlaybackCheckIn: "0001-01-01T00:00:00Z", LastActivityDate: new Date(now).toISOString() })], null).server, "j");
});

test("ids must be 32 hex", () => {
  assert.ok(isId("a12102000000ec42d2ffffffff000000"));
  assert.ok(!isId("@evil.example/x") && !isId("../..") && !isId(null) && !isId("abc"));
});

import { brandColor, progress, nowPlaying, sessionNowPlaying } from "./media.js";

test("now playing never uses the device name as title", () => {
  const tv = { name: "TV", apps: [] };
  const np = nowPlaying(tv, { state: "playing", attributes: { app_name: "YouTube AdFree" } });
  assert.equal(np.title, "YouTube AdFree");
  assert.equal(np.where, "TV");
  assert.equal(np.brand, "#ff0033");
});

test("series shows series and episode, episode name below", () => {
  const np = nowPlaying({ name: "TV", apps: [] }, { state: "playing", attributes: { media_series_title: "Eyes", media_season: 1, media_episode: 1, media_title: "The Threat Returns", source: "AIOStreams" } });
  assert.deepEqual([np.title, np.sub, np.where], ["Eyes · S1E1", "The Threat Returns", "TV · AIOStreams"]);
});

test("speaker shows artist, group count and next only for MA", () => {
  const s = { state: "paused", attributes: { media_title: "Bye Bye Bye", media_artist: "*NSYNC", group_members: ["a", "b"], supported_features: 32 } };
  const np = nowPlaying({ name: "Kitchen", ma: true }, s);
  assert.deepEqual([np.title, np.sub, np.where, np.group, np.next], ["Bye Bye Bye", "*NSYNC", "Kitchen", 1, true]);
  assert.equal(nowPlaying({ name: "Kitchen" }, s).next, false);
});

test("brand colour falls back to primary", () => {
  assert.equal(brandColor("Unknown"), "var(--primary-color)");
  assert.equal(brandColor(undefined), "var(--primary-color)");
});

test("progress advances only while playing and clamps", () => {
  const a = { media_duration: 100, media_position: 10, media_position_updated_at: "2026-01-01T00:00:00Z" };
  const now = Date.parse("2026-01-01T00:00:20Z");
  assert.equal(progress(a, "playing", now), 0.3);
  assert.equal(progress(a, "paused", now), 0.1);
  assert.equal(progress(a, "playing", now + 1e6), 1);
  assert.equal(progress({}, "playing", now), null);
});

test("sessionNowPlaying maps a Jellyfin session", () => {
  const n = sessionNowPlaying({ NowPlayingItem: { Id: "e1", Name: "The Threat Returns", SeriesName: "Eyes", SeriesId: "s1", SeriesPrimaryImageTag: "t", ParentIndexNumber: 1, IndexNumber: 1, RunTimeTicks: 36000000000 }, PlayState: { PositionTicks: 600000000, IsPaused: true } });
  assert.deepEqual(n, { series: "Eyes", season: 1, episode: 1, title: "The Threat Returns", durationSec: 3600, positionSec: 60, paused: true, itemId: "e1", imageId: "s1" });
  assert.equal(sessionNowPlaying({}), null);
});

test("a speaker group is one card on its leader, members in config order", () => {
  const players = [{ entity: "tv", name: "TV" }, { entity: "a", name: "Living room" }, { entity: "b", name: "Kitchen" }];
  const g = { attributes: { group_members: ["b", "a", "x"] } };
  const states = { tv: {}, a: g, b: g, x: { attributes: { friendly_name: "Bath" } } };
  const r = groupPlayers(players, players, states);
  assert.deepEqual(r.map((c) => [c.player.entity, c.members]), [["tv", []], ["b", ["Living room", "Kitchen", "Bath"]]]);
});

test("library query: year sort only for albums, favourites and album type only when asked", () => {
  assert.equal(sortsFor("radio").some(([v]) => v === "year_desc"), false);
  assert.deepEqual(libQuery("radio", { order: "year_desc", albumType: "ep" }), { media_type: "radio", order_by: "last_played_desc", limit: 50 });
  assert.deepEqual(libQuery("album", { order: "year_desc", fav: true, albumType: "ep", limit: 5 }), { media_type: "album", order_by: "year_desc", limit: 5, favorite: true, album_type: ["ep"] });
});
