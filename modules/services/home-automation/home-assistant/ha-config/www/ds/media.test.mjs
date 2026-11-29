import test from "node:test";
import assert from "node:assert/strict";
import { orderPlayers, defaultTarget, mergeEvents, mergeRecent, mergeResume, startMs, ymdIn } from "./media.js";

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
  assert.deepEqual(mergeResume([a, b]).map((x) => x.id), ["2", "x", "y"]);
  assert.equal(mergeResume([a, b], 2).length, 2);
});

test("all-day events parse in the given zone, not UTC", () => {
  assert.equal(startMs("2026-12-05", "Europe/Stockholm"), Date.parse("2026-12-04T23:00:00Z"));
  assert.equal(startMs("2026-07-05", "Europe/Stockholm"), Date.parse("2026-07-04T22:00:00Z"));
  const r = { c: { events: [{ start: "2026-12-05", summary: "a" }, { start: "2026-12-04T23:30:00Z", summary: "b" }] } };
  assert.deepEqual(mergeEvents(r, 5, "Europe/Stockholm").map((e) => e.summary), ["a", "b"]);
  assert.equal(ymdIn(new Date("2026-12-04T23:30:00Z"), "Europe/Stockholm"), "2026-12-05");
});
