import test from "node:test";
import assert from "node:assert/strict";
import { energyHero, laundryHero, toneColor } from "./tab-hero.js";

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

test("tone colours are theme variables", () => {
  assert.equal(toneColor("success"), "var(--success-color)");
  assert.equal(toneColor("none"), null);
});
