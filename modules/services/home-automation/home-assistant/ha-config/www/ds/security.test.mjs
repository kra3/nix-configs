import test from "node:test";
import assert from "node:assert/strict";
import { lastSeen, seenText } from "./security.js";

const NOW = Date.parse("2026-12-03T14:10:00");
const img = (iso, pic = "/api/image_proxy/x") => ({ state: iso, attributes: { entity_picture: pic } });
const SNAPS = [{ image: "image.a", name: "Living room" }, { image: "image.b", name: "Front" }];

test("newest recent snapshot wins", () => {
  const states = { "image.a": img("2026-12-03T14:02:00"), "image.b": img("2026-12-03T14:05:00", "/b") };
  assert.deepEqual(lastSeen(states, SNAPS, NOW), { id: "image.b", url: "/b", name: "Front", at: Date.parse("2026-12-03T14:05:00") });
});

test("older than the window, missing, unknown or without picture is ignored", () => {
  assert.equal(lastSeen({ "image.a": img("2026-12-03T13:00:00") }, SNAPS, NOW), null);
  assert.equal(lastSeen({}, SNAPS, NOW), null);
  assert.equal(lastSeen({}, undefined, NOW), null);
  assert.equal(lastSeen({ "image.a": { state: "unknown", attributes: {} } }, SNAPS, NOW), null);
  assert.equal(lastSeen({ "image.a": img("2026-12-03T14:02:00", "") }, SNAPS, NOW), null);
});

test("snapshots re-delivered at HA start are ignored", () => {
  const started = Date.parse("2026-12-03T14:00:00");
  assert.equal(lastSeen({ "image.a": img("2026-12-03T14:00:40") }, SNAPS, NOW, started), null);
  assert.equal(lastSeen({ "image.a": img("2026-12-03T14:03:00") }, SNAPS, NOW, started).name, "Living room");
  assert.equal(lastSeen({ "image.a": img("2026-12-03T14:00:40") }, SNAPS, NOW, NaN).name, "Living room");
});

test("seen text is clock time, with Yesterday when not today", () => {
  assert.equal(seenText(Date.parse("2026-12-03T09:05:00"), NOW), "09:05");
  assert.equal(seenText(Date.parse("2026-12-02T22:10:00"), NOW), "Yesterday 22:10");
});
