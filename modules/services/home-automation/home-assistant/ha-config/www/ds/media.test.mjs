import test from "node:test";
import assert from "node:assert/strict";
import { orderPlayers, defaultTarget, mergeEvents, mergeRecent, mergeResume } from "./media.js";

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

test("resume dedupes by id, newest first, limited", () => {
  const a = [{ id: "1", played_at: "2026-11-01T10:00:00Z" }, { id: "2", played_at: "2026-11-03T10:00:00Z" }];
  const b = [{ id: "2", played_at: "2026-11-01T10:00:00Z" }, { id: "3", played_at: "2026-11-02T10:00:00Z" }, { id: "4" }];
  assert.deepEqual(mergeResume([a, b]).map((x) => x.id), ["2", "3", "1", "4"]);
  assert.equal(mergeResume([a, b], 2).length, 2);
});
