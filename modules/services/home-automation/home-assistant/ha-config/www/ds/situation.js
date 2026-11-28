import { roomEntities } from "./areas.js?v=17";
import { hourIn } from "./time.js?v=17";

const HOUR = 36e5;

export function timeOfDay(now, sunElevation, sunsetDate, tz) {
  const h = hourIn(now, tz);
  if (h < 5) return "night";
  if (sunsetDate instanceof Date && !isNaN(sunsetDate)) {
    if (now >= new Date(sunsetDate.getTime() + 2 * HOUR)) return "night";
    if (now >= new Date(sunsetDate.getTime() - HOUR)) return "evening";
  } else if (h >= 12 && typeof sunElevation === "number") {
    if (sunElevation < -6) return "night";
    if (sunElevation < 10) return "evening";
  }
  return h < 10 ? "morning" : "day";
}

const isHome = (p) => !!p && p.state === "home";
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : a[0]);
const arr = (a) => (Array.isArray(a) ? a : null);

function viewerState(s) {
  const p = s.people[s.viewer];
  if (!p || isHome(p)) return "home";
  if (p.arriving) return "arriving";
  if (p.justLeft) return "left";
  return "away";
}

const othersOut = (s) => Object.keys(s.people).filter((k) => k !== s.viewer && !isHome(s.people[k]));
const homeNames = (s) => Object.keys(s.people).filter((k) => isHome(s.people[k])).map(cap);
const anyHome = (s) => homeNames(s).length > 0;

function personClause(k, p) {
  const n = cap(k);
  if (typeof p.eta === "number") return `${n} is ≈ ${Math.round(p.eta)} min from home`;
  if (p.arriving) return `${n} is arriving`;
  if (p.justLeft) return `${n} just left`;
  return null;
}

const ALARM = { triggered: "Alarm triggered", pending: "Alarm pending", arming: "Alarm arming" };

const clauses = {
  alarm: (s) => ALARM[s.alarm] || null,
  openings: (s) => {
    const o = arr(s.openings);
    return o && o.length ? `${list(o.map((n) => n.toLowerCase()))} open` : null;
  },
  laundry: (s) => {
    const done = (s.laundry && arr(s.laundry.done)) || [];
    return done.map((n) => `${n} is done`).join(", ") || null;
  },
  others: (s) => othersOut(s).map((k) => personClause(k, s.people[k])).filter(Boolean).join(", ") || null,
};

const sentence = (parts) => `${cap(parts.filter(Boolean).join(", ") || "all quiet")}.`;

const HEADLINES = {
  guest: () => "Make yourself at home.",
  away: (s) => sentence([clauses.alarm(s), clauses.openings(s)]),
  arriving: (s) => {
    const p = s.people[s.viewer];
    return sentence([clauses.alarm(s), typeof p.eta === "number" ? `You’re ≈ ${Math.round(p.eta)} min away` : "You’re arriving", clauses.openings(s)]);
  },
  leaving: (s) => sentence([clauses.alarm(s), "You just left", clauses.openings(s)]),
};

const general = (s) => sentence([clauses.alarm(s), clauses.others(s), clauses.laundry(s), clauses.openings(s)]);

const RULES = [
  { key: "guest", when: (s) => s.viewer === "guest" || !!s.guestOnly, head: HEADLINES.guest },
  { key: "away-empty", when: (s) => viewerState(s) === "away" && !anyHome(s), head: HEADLINES.away },
  { key: "away-occupied", when: (s) => viewerState(s) === "away", head: HEADLINES.away },
  { key: "arriving", when: (s) => viewerState(s) === "arriving", head: HEADLINES.arriving },
  { key: "leaving", when: (s) => viewerState(s) === "left", head: HEADLINES.leaving },
  { key: "night-waiting", when: (s) => s.time === "night" && othersOut(s).length > 0, head: general },
  { key: "waiting", when: (s) => othersOut(s).length > 0, head: general },
  { key: (s) => `home-${s.time}`, when: () => true, head: general },
];

export function situation(input) {
  const r = RULES.find((x) => x.when(input));
  return { key: typeof r.key === "function" ? r.key(input) : r.key, headline: r.head(input) };
}

export const DEFAULT_CONFIG = {
  users: { arun: "a1d4401b8b714ebb83f07c5316ab399c", anjali: "6edcc5a09c3144d684077ee362e7394a" },
  people: {
    arun: { person: "person.arun_karunagath", eta: "sensor.arun_eta_home", arriving: "binary_sensor.arun_arriving", justLeft: "binary_sensor.arun_just_left" },
    anjali: { person: "person.anjalipc", eta: "sensor.anjali_eta_home", arriving: "binary_sensor.anjali_arriving", justLeft: "binary_sensor.anjali_just_left" },
  },
  sun: "sun.sun",
  openings: "binary_sensor.house_exits_open_status",
  alarm: "alarm_control_panel.vasudha_secure",
  lights: {},
  areaNames: { hall: "Hall", bedroom: "Bedroom", office: "Office", laundry: "Laundry" },
  media: [],
  mediaNames: {},
  laundry: { Washer: "sensor.washer_status", Dryer: "sensor.dryer_status" },
  guestEntity: null,
};

const trimmed = (n) => n.split(" ").filter((w) => !/\d/.test(w)).join(" ") || n;

function playerName(hass, c, p) {
  const e = hass.entities?.[p.entity_id];
  const area = e && (e.area_id || (e.device_id && hass.devices?.[e.device_id]?.area_id));
  return c.mediaNames[p.entity_id] || (area && hass.areas?.[area]?.name) || trimmed(p.attributes.friendly_name || p.entity_id);
}

export function inputFromHass(hass, userId, config = {}) {
  const c = { ...DEFAULT_CONFIG, ...config };
  const st = hass.states;
  const live = (id) => {
    const s = id && st[id];
    return s && s.state !== "unavailable" && s.state !== "unknown" ? s : null;
  };
  const tz = hass.config?.time_zone;
  const now = c.now || new Date();
  const sun = live(c.sun);
  let sunset = sun && sun.attributes.next_setting ? new Date(sun.attributes.next_setting) : null;
  if (sunset && sun.state === "below_horizon" && hourIn(now, tz) >= 12) sunset = new Date(sunset.getTime() - 24 * HOUR);
  const people = {};
  for (const [k, e] of Object.entries(c.people)) {
    const eta = live(e.eta);
    const p = st[e.person];
    people[k] = {
      state: p ? p.state : "unknown",
      arriving: !!live(e.arriving) && st[e.arriving].state === "on",
      justLeft: !!live(e.justLeft) && st[e.justLeft].state === "on",
      eta: eta && isFinite(Number(eta.state)) ? Number(eta.state) : null,
    };
  }
  const viewer = Object.keys(c.users).find((k) => c.users[k] === userId) || "guest";
  const open = live(c.openings);
  const lights = Object.entries(c.lights);
  const pid = c.media.find((e) => st[e]?.state === "playing");
  const player = pid && { ...st[pid], entity_id: pid };
  const laundry = Object.entries(c.laundry).map(([n, e]) => [n, live(e)]).filter(([, s]) => s);
  return {
    now,
    time: timeOfDay(now, sun ? sun.attributes.elevation : undefined, sunset, tz),
    viewer,
    people,
    guestOnly: !!live(c.guestEntity) && st[c.guestEntity].state === "on",
    lightsOn: lights.length
      ? lights.filter(([, e]) => st[e] && st[e].state === "on").map(([n]) => n)
      : hass.areas && Object.keys(hass.areas).length
        ? Object.entries(hass.areas)
            .filter(([id]) => roomEntities(hass, id).lights.some((l) => st[l].state === "on"))
            .map(([id, a]) => c.areaNames[id] || a.name)
        : null,
    alarm: live(c.alarm)?.state ?? null,
    openings: open ? (open.attributes.open_names || "").split(", ").filter(Boolean) : null,
    media: player ? { name: playerName(hass, c, player), title: player.attributes.media_title || null } : null,
    laundry: laundry.length
      ? { running: laundry.filter(([, s]) => s.state === "Running").map(([n]) => n), done: laundry.filter(([, s]) => s.state === "Done").map(([n]) => n) }
      : null,
  };
}
