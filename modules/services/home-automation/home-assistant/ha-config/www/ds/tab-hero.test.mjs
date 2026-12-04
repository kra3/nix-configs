import test from "node:test";
import assert from "node:assert/strict";
import { priceRows, priceBand, cheapestWindow, energyHero, laundryHero, toneColor } from "./tab-hero.js";

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const iso = (h) => { const d = new Date(2026, 11, 3, 0, 0, 0); d.setHours(h); return d.toISOString(); };
const PRICES = [9, 9, 2, 1, 1, 1, 3, 5, 6, 6, 5, 4, 4, 4, 5, 6, 7, 8, 8, 7, 6, 5, 4, 3];
const timeline = (prices = PRICES, from = 0) => ({ state: "x", attributes: { data: prices.map((p, i) => ({ start_time: iso(from + i), end_time: iso(from + i + 1), price_per_kwh: p })) } });
const at = (h, m = 0) => new Date(2026, 11, 3, h, m).getTime();

test("price rows parse, drop junk and sort", () => {
  const s = { attributes: { data: [{ start_time: iso(1), end_time: iso(2), price_per_kwh: 2 }, { start_time: "bad", end_time: iso(1), price_per_kwh: 1 }, { start_time: iso(0), end_time: iso(1), price_per_kwh: "1.5" }] } };
  assert.deepEqual(priceRows(s).map((r) => r.price), [1.5, 2]);
  assert.deepEqual(priceRows(undefined), []);
});

test("band is the third of today's range the current price falls in", () => {
  const rows = priceRows(timeline());
  assert.equal(priceBand(rows, at(3, 30), TZ), "cheap");
  assert.equal(priceBand(rows, at(17, 10), TZ), "expensive");
  assert.equal(priceBand(rows, at(11), TZ), "normal");
  assert.equal(priceBand(priceRows(timeline(Array(24).fill(2))), at(5), TZ), "normal");
});

test("cheapest fully covered 3 h window from the current row on", () => {
  const rows = priceRows(timeline());
  assert.equal(new Date(cheapestWindow(rows, at(0, 20)).start).getHours(), 3);
  assert.equal(new Date(cheapestWindow(rows, at(12)).start).getHours(), 21);
  assert.equal(cheapestWindow(rows, at(22, 30)), null);
});

test("energy hero sentence, tone and ribbon", () => {
  const h = energyHero({ "sensor.t": timeline() }, { timeline: "sensor.t" }, at(0, 20), TZ);
  assert.equal(h.tone, "warning");
  assert.equal(h.sentence, "Expensive now, 9.00 kr/kWh. Cheapest 3 h from 03:00.");
  assert.equal(h.ribbon.bars.length, 24);
  assert.equal(h.ribbon.bars.filter((b) => b.cheap).length, 3);
  assert.ok(h.ribbon.bars[0].now);
  const c = energyHero({ "sensor.t": timeline() }, { timeline: "sensor.t" }, at(3, 10), TZ);
  assert.equal(c.tone, "success");
  assert.equal(c.sentence, "Cheap now, 1.00 kr/kWh. Now is the cheapest 3 h ahead.");
  assert.deepEqual(energyHero({}, { timeline: "sensor.t" }, at(1), TZ), { tone: "none", sentence: "No electricity price for now yet." });
});

test("a window on the next day says tomorrow and stays inside the 24 h ribbon", () => {
  const two = [...PRICES, 9, 9, 9, 0.5, 0.5, 0.5, ...Array(18).fill(9)];
  const h = energyHero({ "sensor.t": timeline(two) }, { timeline: "sensor.t" }, at(14), TZ);
  assert.equal(h.sentence, "Normal price now, 5.00 kr/kWh. Cheapest 3 h from 03:00 tomorrow.");
  assert.equal(h.ribbon.bars.filter((b) => b.cheap).length, 3);
  assert.ok(cheapestWindow(priceRows(timeline(two)), at(1)).start < at(1) + 24 * 3600000);
});

test("quarter-hour prices are drawn as hourly bars", () => {
  const q = { state: "x", attributes: { data: Array.from({ length: 96 }, (_, i) => {
    const s = new Date(2026, 11, 3, 0, i * 15), e = new Date(2026, 11, 3, 0, i * 15 + 15);
    return { start_time: s.toISOString(), end_time: e.toISOString(), price_per_kwh: PRICES[Math.floor(i / 4)] };
  }) } };
  const h = energyHero({ "sensor.t": q }, { timeline: "sensor.t" }, at(0, 20), TZ);
  assert.equal(h.ribbon.bars.length, 24);
  assert.equal(h.ribbon.bars[3].price, 1);
});

test("a window with a missing interval is not a candidate", () => {
  const rows = priceRows(timeline()).filter((r) => new Date(r.start).getHours() !== 4);
  assert.notEqual(new Date(cheapestWindow(rows, at(0, 20)).start).getHours(), 3);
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
    { name: "Washer", text: "Spinning" }, { name: "Dryer", text: "Idle" }, { name: "Care due", text: "1" },
  ]);
});

test("tone colours are theme variables", () => {
  assert.equal(toneColor("success"), "var(--success-color)");
  assert.equal(toneColor("none"), null);
});
