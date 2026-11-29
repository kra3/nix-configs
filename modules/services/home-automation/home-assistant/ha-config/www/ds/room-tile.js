const GONE = ["unknown", "unavailable", "", undefined, null];
const COMFORT = { Cool: "info", Cold: "info", Warm: "warning", Humid: "warning", Dry: "warning", Hot: "error" };
const isOn = (s) => s?.state === "on";

export const brightnessPct = (s) => {
  if (!isOn(s)) return 0;
  const b = s.attributes?.brightness;
  return b == null ? 100 : Math.max(1, Math.min(100, Math.round(b / 2.55)));
};

export const glowAlpha = (pct, lightTheme = false) => {
  if (pct <= 0) return 0;
  const f = (Math.min(pct, 100) - 1) / 99;
  return +(lightTheme ? 0.07 + 0.13 * f : 0.1 + 0.18 * f).toFixed(3);
};

export const sliderCall = (id, pct) => {
  const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  return p === 0 ? ["light", "turn_off", { entity_id: id }] : ["light", "turn_on", { entity_id: id, brightness_pct: p }];
};

export const lightColor = (s) => {
  const c = s?.attributes?.rgb_color;
  return isOn(s) && Array.isArray(c) && c.length === 3 ? `rgb(${c.map(Math.round).join(",")})` : "var(--state-light-active-color)";
};

const val = (s) => (s && !GONE.includes(s.state) && !isNaN(s.state) ? Number(s.state) : null);

export const climateParts = (t, h, l) => {
  const [tv, hv, lv] = [val(t), val(h), val(l)];
  return {
    temp: tv === null ? "" : `${tv.toFixed(1)}°`,
    hum: hv === null ? "" : `${Math.round(hv)}%`,
    lux: lv === null ? "" : `${Math.round(lv)} lx`,
  };
};

export const comfortPill = (s) => {
  const tone = s && COMFORT[s.state];
  return tone ? { word: s.state, color: `var(--${tone}-color)` } : null;
};

export const lightLabel = (s) => (!s ? "" : s.state === "unavailable" ? "Lights unavailable" : isOn(s) ? `Lights ${brightnessPct(s)}%` : "Lights off");

export const sinceText = (iso, now = Date.now()) => {
  const m = Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));
  return isNaN(m) ? "" : m < 1 ? "now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`;
};

// Pads rects beyond maxAspect (width/height, either way) around their centre, kept inside the image.
export const cropGeometry = (rect, img, avail, maxAspect = 2) => {
  let { x, y, w, h } = rect;
  if (w / h > maxAspect) {
    const nh = Math.min(img.h, w / maxAspect);
    y = Math.max(0, Math.min(img.h - nh, y + h / 2 - nh / 2));
    h = nh;
  } else if (h / w > maxAspect) {
    const nw = Math.min(img.w, h / maxAspect);
    x = Math.max(0, Math.min(img.w - nw, x + w / 2 - nw / 2));
    w = nw;
  }
  const s = Math.min(avail.w / w, avail.h / h);
  const f = (n) => +n.toFixed(2);
  return { width: f(w * s), height: f(h * s), size: `${f(img.w * s)}px ${f(img.h * s)}px`, pos: `${f(-x * s)}px ${f(-y * s)}px` };
};
