import test from "node:test";
import assert from "node:assert/strict";
import { energyHero, laundryHero, healthHero, climateHero, comfortTone, toneColor } from "./tab-hero.js";

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const E = { cost: "sensor.c", energy: "sensor.e", power: "sensor.p" };
const ES = (c, e, p) => ({ "sensor.c": { state: c }, "sensor.e": { state: e }, "sensor.p": { state: p } });

test("energy hero is cost-led", () => {
  assert.equal(energyHero(ES("30.23", "5.42", "634"), E).sentence, "30 kr so far today, 5.4 kWh. Using 634 W now.");
  assert.equal(energyHero(ES("30.23", "5.42", "unavailable"), E).sentence, "30 kr so far today, 5.4 kWh.");
  assert.equal(energyHero(ES("unknown", "5.42", "634"), E).sentence, "No energy data for today yet.");
  assert.equal(energyHero(ES("30.23", "5.42", "634"), E).tone, "none");
});

const S = (washer, dryer, wp = "Off", dp = "Off", care = ["0", "0"]) => ({
  "sensor.ws": { state: washer }, "sensor.ds": { state: dryer }, "sensor.wp": { state: wp }, "sensor.dp": { state: dp },
  "counter.a": { state: care[0] }, "counter.b": { state: care[1] },
});
const LC = {
  machines: [{ name: "Washer", status: "sensor.ws", phase: "sensor.wp" }, { name: "Dryer", status: "sensor.ds", phase: "sensor.dp" }],
  care: [{ entity: "counter.a", every: 10 }, { entity: "counter.b", every: 5 }],
};

test("laundry hero states each machine in words", () => {
  assert.equal(laundryHero(S("Running", "Done", "Rinsing"), LC).sentence, "The washer is rinsing. The dryer is done and not emptied.");
  assert.equal(laundryHero(S("Running", "Done", "Rinsing"), LC).tone, "warning");
  assert.equal(laundryHero(S("Idle", "Running", "Off", "Anti-crease"), LC).sentence, "The dryer is on anti-crease.");
  assert.equal(laundryHero(S("Idle", "Running", "Off", "Anti-crease"), LC).tone, "info");
  assert.equal(laundryHero(S("Running", "Idle", "Off"), LC).sentence, "The washer is running.");
  assert.equal(laundryHero(S("Idle", "Idle"), LC).sentence, "Both machines are idle.");
  assert.equal(laundryHero(S("Idle", "Idle"), LC).tone, "none");
  assert.equal(laundryHero(S("Unknown", "Idle"), LC).sentence, "The washer is not reporting.");
});

test("laundry hero values: per machine and care due", () => {
  assert.deepEqual(laundryHero(S("Running", "Idle", "Spinning", "Off", ["10", "2"]), LC).values, [
    { name: "Washer", text: "Spinning" }, { name: "Care due", text: "1" },
  ]);
});

test("laundry idle hero names the last run", () => {
  const st = { ...S("Idle", "Idle"), "sensor.wl": { state: new Date(2026, 11, 2, 14).toISOString() }, "sensor.dl": { state: new Date(2026, 11, 0, 14).toISOString() } };
  const cfg = { ...LC, machines: LC.machines.map((m, i) => ({ ...m, last_cycle: i ? "sensor.dl" : "sensor.wl" })) };
  const now = new Date(2026, 11, 3, 9).getTime();
  assert.equal(laundryHero(st, cfg, now, TZ).sentence, "Both machines are idle. Last run: washer, yesterday.");
  assert.deepEqual(laundryHero(st, cfg, now, TZ).values, []);
  assert.equal(laundryHero(st, cfg, new Date(2026, 11, 2, 20).getTime(), TZ).sentence, "Both machines are idle. Last run: washer, today at 14:00.");
  assert.equal(laundryHero(st, cfg, new Date(2026, 11, 6, 9).getTime(), TZ).sentence, "Both machines are idle. Last run: washer, 4 days ago.");
});

const HC = { sleep: "sensor.sl", steps: "sensor.st", active: "sensor.ac", goals: { steps: 10000, active: 250, sleep: 7.5 } };
const hs = (sl, st, ac, unit = "min") => ({
  "sensor.sl": { state: sl, attributes: { unit_of_measurement: unit } }, "sensor.st": { state: st, attributes: {} }, "sensor.ac": { state: ac, attributes: {} },
});

test("health hero sentence and rings", () => {
  const h = healthHero(hs("430", "6240", "120"), HC);
  assert.equal(h.tone, "none");
  assert.equal(h.sentence, "Slept 7 h 10 min, 6,240 steps so far.");
  assert.deepEqual(h.rings, [
    { name: "Steps", pct: 62, text: "6,240 / 10,000" },
    { name: "Active", pct: 48, text: "120 / 250 kcal" },
    { name: "Sleep", pct: 96, text: "7 h 10 min / 7.5 h" },
  ]);
  assert.equal(healthHero(hs("7.5", "12000", "300", "h"), HC).rings[2].text, "7 h 30 min / 7.5 h");
  assert.equal(healthHero(hs("7.5", "12000", "300", "h"), HC).rings[0].pct, 100);
});

test("health hero sleep units and rounding carry", () => {
  assert.equal(healthHero(hs("7.995", "1", "1", "h"), HC).sentence, "Slept 8 h, 1 steps so far.");
  assert.equal(healthHero(hs("25800", "1", "1", "s"), HC).sentence, "Slept 7 h 10 min, 1 steps so far.");
  assert.equal(healthHero(hs("59.6", "1", "1"), HC).rings[2].text, "1 h / 7.5 h");
});

test("goals can come from helper entities", () => {
  const st = { ...hs("450", "5000", "100"), "input_number.sg": { state: "5000" }, "input_number.ag": { state: "unavailable" } };
  const h = healthHero(st, { ...HC, goals: { steps: "input_number.sg", active: "input_number.ag", sleep: 7.5 } });
  assert.equal(h.rings[0].pct, 100);
  assert.equal(h.rings[0].goal, "input_number.sg");
  assert.equal(h.rings[1].text, "100 / 250 kcal");
  assert.equal(h.rings[2].goal, undefined);
});

test("bad goals fall back to defaults", () => {
  const h = healthHero(hs("450", "0", "0"), { ...HC, goals: { steps: 0, active: "x", sleep: -1 } });
  assert.deepEqual(h.rings.map((r) => r.pct), [0, 0, 100]);
  assert.equal(h.rings[1].text, "0 / 250 kcal");
});

test("health hero skips what is unknown", () => {
  const h = healthHero(hs("unavailable", "900", "unknown"), HC);
  assert.equal(h.sentence, "900 steps so far.");
  assert.deepEqual(h.rings.map((r) => r.name), ["Steps"]);
  assert.equal(healthHero(hs("unknown", "unknown", "unknown"), HC).sentence, "No health data today yet.");
});


const CC = { comfort: "sensor.c", ventilation: "sensor.v", open: "sensor.o", sensors: "sensor.r" };
const cs = (c, v = "No room needs it", action = "not_needed", o = "All closed", r = "All reporting") => ({
  "sensor.c": { state: c }, "sensor.v": { state: v, attributes: { action } }, "sensor.o": { state: o }, "sensor.r": { state: r },
});

const ROOMS = [{ name: "Bedroom", comfort: "sensor.b" }, { name: "Bathroom", comfort: "sensor.ba" }, { name: "Toilet", comfort: "sensor.t" }, { name: "Hall", comfort: "sensor.h" }];
const rs = (b, ba, t, h) => ({ "sensor.b": { state: b }, "sensor.ba": { state: ba }, "sensor.t": { state: t }, "sensor.h": { state: h } });

test("climate hero: room summary, chips and tone", () => {
  const ok = climateHero({ ...cs("All comfortable"), ...rs("Comfortable", "Comfortable", "Comfortable", "unavailable") }, { ...CC, rooms: ROOMS });
  assert.equal(ok.sentence, "All rooms comfortable.");
  assert.equal(ok.tone, "none");
  assert.deepEqual(ok.chips, []);
  const cool = climateHero({ ...cs("Bathroom cool, Toilet cool", "Air out briefly: Bathroom", "air_out_briefly", "Patio Door, Kitchen Window"), ...rs("Warm", "Cool", "Cool", "Comfortable") }, { ...CC, rooms: ROOMS });
  assert.equal(cool.sentence, "Bedroom warm, 2 rooms cool. Air out Bathroom briefly.");
  assert.equal(cool.tone, "warning");
  assert.deepEqual(cool.chips.map((x) => [x.text, x.tone, x.icon]), [
    ["Bedroom", "warning", "mdi:white-balance-sunny"], ["Bathroom", "info", "mdi:snowflake"], ["Toilet", "info", "mdi:snowflake"],
    ["Patio Door", "none", "mdi:door-open"], ["Kitchen Window", "none", "mdi:window-open-variant"],
  ]);
  assert.equal(climateHero({ ...cs("Toilet cool"), ...rs("Comfortable", "Comfortable", "Cool", "Comfortable") }, { ...CC, rooms: ROOMS }).tone, "info");
  const lost = climateHero({ ...cs("All comfortable", undefined, undefined, "All closed", "Kitchen: no data"), ...rs("Comfortable", "Comfortable", "Comfortable", "Comfortable") }, { ...CC, rooms: ROOMS });
  assert.equal(lost.tone, "error");
  assert.deepEqual(lost.chips.map((x) => x.text), ["Kitchen: no data"]);
});

test("climate hero without rooms keeps the house sentence", () => {
  assert.equal(climateHero(cs("Bedroom warm, Bathroom humid +1", "Keep closed", "keep_closed"), CC).sentence, "Bedroom warm, Bathroom humid and 1 more. Keep windows closed: outside is more humid.");
  assert.equal(climateHero(cs("Humidity high · keep under 55 %"), CC).sentence, "Humidity high · keep under 55 %.");
  assert.equal(climateHero(cs("Humidity high · keep under 55 %"), CC).tone, "warning");
  assert.equal(climateHero(cs("No data"), CC).sentence, "No room climate data.");
  assert.equal(climateHero(cs("unknown"), CC).tone, "none");
  assert.equal(climateHero(cs("All comfortable", "Air out: Bathroom", "air_out"), CC).tone, "info");
  assert.equal(climateHero(cs("All comfortable", undefined, undefined, "unavailable", "unknown"), CC).tone, "none");
});

test("comfort tone per room word", () => {
  assert.equal(comfortTone("Cold"), "info");
  assert.equal(comfortTone("Humid"), "warning");
  assert.equal(comfortTone("Hot"), "error");
  assert.equal(comfortTone("Comfortable"), "none");
  assert.equal(comfortTone("unavailable"), "none");
});


test("tone colours are theme variables", () => {
  assert.equal(toneColor("success"), "var(--success-color)");
  assert.equal(toneColor("none"), null);
});

test("health hero with only active energy still has a sentence", () => {
  assert.equal(healthHero(hs("unknown", "unknown", "120"), HC).sentence, "120 active kcal so far.");
});

import { checksHero } from "./tab-hero.js";

test("checksHero: all clear uses the ok sentence and no tone", () => {
  const m = checksHero({ "binary_sensor.wan": { state: "on" }, "sensor.disk": { state: "40" } }, { ok: "All systems normal.", checks: [{ entity: "binary_sensor.wan", name: "Internet", ok: ["on"] }, { entity: "sensor.disk", name: "Disk", above: 85 }] });
  assert.equal(m.sentence, "All systems normal.");
  assert.equal(m.tone, "none");
  assert.deepEqual(m.chips, []);
});

test("checksHero: failing checks lead the sentence, worst tone first", () => {
  const states = { "binary_sensor.wan": { state: "off" }, "sensor.disk": { state: "91.4" }, "sensor.req": { state: "2" } };
  const m = checksHero(states, { checks: [
    { entity: "sensor.req", name: "Requests", above: 0, text: "{v} requests waiting", tone: "info" },
    { entity: "sensor.disk", name: "Disk", above: 85, text: "disk {v} % full" },
    { entity: "binary_sensor.wan", name: "Internet", ok: ["on"], text: "internet offline", tone: "error" },
  ] });
  assert.equal(m.sentence, "Internet offline, disk 91 % full and 1 more.");
  assert.equal(m.tone, "error");
  assert.deepEqual(m.chips.map((c) => c.text), ["Internet offline", "Disk 91 % full", "2 requests waiting"]);
});

test("checksHero: a missing sensor counts as not reporting", () => {
  const m = checksHero({ "sensor.x": { state: "unavailable" } }, { checks: [{ entity: "sensor.x", name: "Powerline", ok: ["off"] }] });
  assert.equal(m.sentence, "Powerline not reporting.");
  assert.equal(m.tone, "error");
});

test("checksHero: an inactive check is skipped, an active one still reports", () => {
  const cfg = { checks: [{ entity: "binary_sensor.r", name: "Radarr", ok: ["off"], active: "binary_sensor.v" }] };
  const gone = { "binary_sensor.r": { state: "unavailable" } };
  assert.equal(checksHero(gone, cfg).chips.length, 0);
  const m = checksHero({ ...gone, "binary_sensor.v": { state: "on" } }, cfg);
  assert.equal(m.sentence, "Radarr not reporting.");
  assert.equal(m.tone, "error");
});
