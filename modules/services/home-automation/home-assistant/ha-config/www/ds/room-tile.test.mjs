import test from "node:test";
import assert from "node:assert/strict";
import { brightnessPct, glowAlpha, lightColor, climateParts, comfortPill, lightLabel, sinceText, cropGeometry, sliderCall } from "./room-tile.js";

const L = (state, attributes = {}) => ({ state, attributes });

test("brightness percent from light state", () => {
  assert.equal(brightnessPct(L("off")), 0);
  assert.equal(brightnessPct(undefined), 0);
  assert.equal(brightnessPct(L("on", { brightness: 255 })), 100);
  assert.equal(brightnessPct(L("on", { brightness: 38 })), 15);
  assert.equal(brightnessPct(L("on", { brightness: 1 })), 1);
  assert.equal(brightnessPct(L("on")), 100);
});

test("glow alpha scales 0.10 to 0.28, capped lower on light theme", () => {
  assert.equal(glowAlpha(0), 0);
  assert.equal(glowAlpha(1), 0.1);
  assert.equal(glowAlpha(100), 0.28);
  assert.equal(glowAlpha(100, true), 0.2);
  assert.ok(glowAlpha(50) > glowAlpha(10));
});

test("light colour uses rgb_color else the theme variable", () => {
  assert.equal(lightColor(L("on", { rgb_color: [255, 180, 107] })), "rgb(255,180,107)");
  assert.equal(lightColor(L("on")), "var(--state-light-active-color)");
  assert.equal(lightColor(L("off", { rgb_color: [1, 2, 3] })), "var(--state-light-active-color)");
});

test("climate parts drop unknown, unavailable and missing", () => {
  assert.deepEqual(climateParts(L("22.43"), L("47.6"), L("11.7")), { temp: "22.4°", hum: "48%", lux: "12 lx" });
  assert.deepEqual(climateParts(L("unavailable"), undefined, L("unknown")), { temp: "", hum: "", lux: "" });
  assert.equal(climateParts(L("0"), null, null).temp, "0.0°");
});

test("comfort pill only for notable words", () => {
  assert.deepEqual(comfortPill(L("Cool")), { word: "Cool", color: "var(--info-color)" });
  assert.equal(comfortPill(L("Warm")).color, "var(--warning-color)");
  assert.equal(comfortPill(L("Hot")).color, "var(--error-color)");
  assert.equal(comfortPill(L("Comfortable")), null);
  assert.equal(comfortPill(undefined), null);
});

test("light and elapsed labels", () => {
  assert.equal(lightLabel(L("on", { brightness: 255 })), "Lights 100%");
  assert.equal(lightLabel(L("off")), "Lights off");
  assert.equal(lightLabel(L("unavailable")), "Lights unavailable");
  assert.equal(lightLabel(undefined), "");
  const now = Date.parse("2026-01-01T12:00:00Z");
  assert.equal(sinceText("2026-01-01T11:55:00Z", now), "5 min");
  assert.equal(sinceText("2026-01-01T09:00:00Z", now), "3 h");
  assert.equal(sinceText("2025-12-30T12:00:00Z", now), "2 d");
});

test("crop fits the rect into the box and offsets the image", () => {
  const g = cropGeometry({ x: 254, y: 6, w: 190, h: 174 }, { w: 736, h: 374 }, { w: 95, h: 87 });
  assert.equal(g.width, 95);
  assert.equal(g.height, 87);
  assert.equal(g.size, "368px 187px");
  assert.equal(g.pos, "-127px -3px");
});

test("thin rects are padded to the max aspect and stay inside the image", () => {
  const g = cropGeometry({ x: 254, y: 180, w: 475, h: 60 }, { w: 736, h: 374 }, { w: 100, h: 100 });
  assert.ok(g.width / g.height <= 2.001);
  assert.ok(parseFloat(g.pos.split(" ")[1]) <= 0);
  const edge = cropGeometry({ x: 0, y: 0, w: 400, h: 20 }, { w: 736, h: 374 }, { w: 100, h: 100 });
  assert.equal(edge.pos.split(" ")[1], "0px");
});

test("slider maps percent to turn_on brightness_pct and 0 to turn_off", () => {
  assert.deepEqual(sliderCall("light.a", 40), ["light", "turn_on", { entity_id: "light.a", brightness_pct: 40 }]);
  assert.deepEqual(sliderCall("light.a", "0"), ["light", "turn_off", { entity_id: "light.a" }]);
  assert.equal(sliderCall("light.a", 140)[2].brightness_pct, 100);
  assert.equal(sliderCall("light.a", -5)[1], "turn_off");
});

test("a shared room group inside a situation set is spliced in place", async () => {
  const { pickSet } = await import("./layout.js");
  assert.deepEqual(pickSet({ day: ["a", ["b", "c"], "d"] }, "day").cards, ["a", "b", "c", "d"]);
  assert.deepEqual(pickSet({}, "x", [["e"]]).cards, ["e"]);
});
