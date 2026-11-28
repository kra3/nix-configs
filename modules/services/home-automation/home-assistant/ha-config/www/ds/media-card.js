import { sheet, tokens } from "./tokens.js?v=21";
import { primitives } from "./primitives.js?v=21";
import { drillOr, mount } from "./dom.js?v=21";
import { orderPlayers, defaultTarget, mergeEvents, mergeRecent, mergeResume } from "./media.js?v=21";

const own = sheet(`
:host { display: block; }
:host([hidden]) { display: none; }
.wrap { container-type: inline-size; display: flex; flex-direction: column; gap: var(--ds-gap); }
.np { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: var(--ds-gap); }
.tile { display: flex; flex-direction: column; gap: var(--ds-space-3); min-width: 0; }
.top { display: flex; gap: var(--ds-space-3); align-items: center; min-width: 0; }
.art { flex: none; width: 88px; height: 88px; border-radius: var(--ds-space-3); object-fit: cover; background: color-mix(in srgb, var(--secondary-text-color) 14%, var(--card-background-color));
  display: grid; place-items: center; color: var(--secondary-text-color); --mdc-icon-size: 36px; overflow: hidden; }
.art.sm { width: 40px; height: 40px; border-radius: var(--ds-space-2); --mdc-icon-size: 22px; }
.meta { min-width: 0; flex: 1; }
.meta > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bar { height: 4px; border-radius: 2px; background: color-mix(in srgb, var(--secondary-text-color) 22%, transparent); overflow: hidden; }
.bar > i { display: block; height: 100%; background: var(--primary-color); }
.ctl { display: flex; align-items: center; gap: var(--ds-space-2); flex-wrap: wrap; }
.ib { flex: none; width: var(--ds-touch); height: var(--ds-touch); display: grid; place-items: center; border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; touch-action: manipulation; --mdc-icon-size: 24px; }
.ib.main { background: var(--primary-color); color: var(--text-primary-color); }
.ib:focus-visible, button:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
input[type=range] { flex: 1; min-width: 120px; min-height: var(--ds-touch); accent-color: var(--primary-color); }
select, input[type=search] { min-height: var(--ds-touch); box-sizing: border-box; padding: 0 var(--ds-space-3); border-radius: 999px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); font: var(--ds-body); max-width: 100%; }
input[type=search] { width: 100%; }
.apps, .chips, .tabs { display: flex; flex-wrap: wrap; gap: var(--ds-space-2); }
.app, button.chip, button.tab { min-height: var(--ds-touch); box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: var(--ds-space-2); padding: 0 var(--ds-space-3); border: 0; border-radius: 999px; cursor: pointer; touch-action: manipulation;
  background: color-mix(in srgb, var(--secondary-text-color) 12%, var(--card-background-color)); color: var(--primary-text-color); font: var(--ds-label); --mdc-icon-size: 20px; }
.app { min-width: var(--ds-touch); padding: 0; } .app img { width: 28px; height: 28px; border-radius: 50%; object-fit: cover; }
.app.on, button.tab.on, button.chip.on { background: color-mix(in srgb, var(--primary-color) 22%, var(--card-background-color)); color: var(--primary-text-color); }
.cmp { display: flex; align-items: center; gap: var(--ds-space-3); width: 100%; min-height: var(--ds-touch); padding: var(--ds-space-1) 0; border: 0; background: none; color: inherit; font: var(--ds-body); text-align: left; cursor: pointer; touch-action: manipulation; }
.cmp + .cmp { border-top: 1px solid var(--divider-color); }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--ds-space-2); flex-wrap: wrap; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 104px), 1fr)); gap: var(--ds-space-3); }
button.t { display: flex; flex-direction: column; gap: var(--ds-space-1); min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: var(--ds-label); text-align: left; cursor: pointer; touch-action: manipulation; }
button.t .art { width: 100%; height: auto; aspect-ratio: 1; }
button.t span:last-child { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.sec { margin: var(--ds-space-2) 0 var(--ds-space-2); }
.note { color: var(--secondary-text-color); }
.posters { color: var(--primary-text-color); display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 96px), 1fr)); gap: var(--ds-space-3); }
button.p { display: flex; flex-direction: column; gap: var(--ds-space-1); min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: var(--ds-label); text-align: left; cursor: pointer; touch-action: manipulation; }
button.p .art { width: 100%; height: auto; aspect-ratio: 2 / 3; }
button.p .bar { margin-top: var(--ds-space-1); }
button.p b, button.p small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; } button.p small { font-weight: 400; color: var(--secondary-text-color); }
.ev { display: flex; gap: var(--ds-space-3); align-items: baseline; min-height: var(--ds-touch); padding: var(--ds-space-2) 0; border-top: 1px solid var(--divider-color); }
.ev:first-of-type { border-top: 0; }
.ev .when { flex: none; width: 96px; color: var(--secondary-text-color); } .ev .what { min-width: 0; overflow-wrap: anywhere; }
`);

const ICON = { radio: "mdi:radio", playlist: "mdi:playlist-music", audiobook: "mdi:book-music", podcast: "mdi:podcast" };
const TABS = [["radio", "Radio"], ["playlist", "Playlists"], ["audiobook", "Audiobooks"], ["podcast", "Podcasts"], ["recent", "Recent"]];
const TTL = 5 * 60 * 1000;
const live = (s) => s?.state === "playing" || s?.state === "paused";

const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = (name, cls = "") => { const i = document.createElement("ha-icon"); i.setAttribute("icon", name); if (cls) i.className = cls; i.setAttribute("aria-hidden", "true"); return i; };
const ibtn = (name, label, fn, cls = "") => { const b = h("button", `ib ${cls}`); b.type = "button"; b.setAttribute("aria-label", label); b.append(icon(name)); b.addEventListener("click", fn); return b; };

class MediaCard extends HTMLElement {
  constructor() {
    super();
    mount(this, tokens, primitives, own).innerHTML = `<div class="wrap"></div>`;
    this._cache = new Map();
    this._open = null;
  }

  setConfig(c) {
    if (!["now", "compact", "library", "upcoming", "resume"].includes(c?.mode)) throw new Error("media-card: mode must be now, compact, library, upcoming or resume");
    if (c.mode === "resume" && (!Array.isArray(c.sources) || !c.tv)) throw new Error("media-card: sources and tv are required");
    if (!["upcoming", "resume"].includes(c.mode) && !Array.isArray(c.players)) throw new Error("media-card: players is required");
    if (c.mode === "upcoming" && !Array.isArray(c.calendars)) throw new Error("media-card: calendars is required");
    this._config = c;
    this._key = null;
    this._tab = "radio";
    this._picked = null;
    this._browse = false;
    this._q = "";
    this._built = false;
  }

  getCardSize() { return 3; }
  getGridOptions() { return { columns: "full", min_columns: 3 }; }

  get _wrap() { return this.shadowRoot.querySelector(".wrap"); }
  get _players() { return this._config.players; }
  _s(e) { return this._hass.states[e]; }
  _name(e) { return this._players.find((p) => p.entity === e)?.name || this._s(e)?.attributes?.friendly_name || e; }
  _art(s) {
    const p = s?.attributes?.entity_picture;
    return p ? (/^(https?:|data:)/.test(p) ? p : this._hass.hassUrl(p)) : null;
  }
  _call(domain, service, data) { return this._hass.callService(domain, service, data); }
  async _resp(domain, service, service_data, target) {
    const r = await this._hass.connection.sendMessagePromise({ type: "call_service", domain, service, service_data, ...(target ? { target } : {}), return_response: true });
    return r?.response;
  }
  async _cached(key, fn) {
    const hit = this._cache.get(key);
    if (hit && Date.now() - hit.t < TTL) return hit.v;
    const v = await fn();
    this._cache.set(key, { t: Date.now(), v });
    return v;
  }
  _lib(data) { return this._resp("music_assistant", "get_library", { config_entry_id: this._config.ma_entry, ...data }); }

  set hass(h) {
    this._hass = h;
    const m = this._config.mode;
    if (m === "library") return this._libHass();
    if (m === "resume") return this._renderResume();
    if (m === "upcoming") { if (!this._built) { this._built = true; this._renderUpcoming(); } return; }
    const key = JSON.stringify([this._players.map((p) => [h.states[p.entity], p.receiver && h.states[p.receiver]]), this._open]);
    if (key === this._key) return;
    this._key = key;
    if (m === "compact") this._renderCompact(); else this._renderNow();
  }

  _renderCompact() {
    const act = orderPlayers(this._players, this._hass.states).filter((p) => live(this._s(p.entity)));
    this.hidden = !act.length;
    this._wrap.replaceChildren(...(act.length ? [this._compactTile(act)] : []));
  }

  _compactTile(act) {
    const t = h("div", "tile");
    for (const p of act) {
      const s = this._s(p.entity);
      const row = h("div", "cmp");
      const art = this._art(s);
      const a = h("div", "art sm");
      if (art) { const i = h("img"); i.src = art; i.alt = ""; i.style.cssText = "width:100%;height:100%;object-fit:cover"; a.append(i); } else a.append(icon(p.icon || "mdi:speaker"));
      const m = h("div", "meta");
      m.append(h("div", "tile__title", s.attributes.media_title || p.name), h("div", "tile__sub", [p.name, s.attributes.media_artist].filter(Boolean).join(" · ")));
      const open = h("button", "cmp"); open.style.cssText = "flex:1;min-width:0;border:0;padding:0";
      open.setAttribute("aria-label", `${p.name}: open Media`);
      open.append(a, m);
      open.addEventListener("click", () => drillOr(this, this._config.detail || { view: "media" }, p.entity));
      row.append(open, ibtn(s.state === "playing" ? "mdi:pause" : "mdi:play", `${s.state === "playing" ? "Pause" : "Play"} ${p.name}`, () => this._call("media_player", "media_play_pause", { entity_id: p.entity }), "main"));
      t.append(row);
    }
    return t;
  }

  _renderNow() {
    const st = this._hass.states;
    const ordered = orderPlayers(this._players, st);
    const act = ordered.filter((p) => live(st[p.entity]) || p.entity === this._open);
    const idle = ordered.filter((p) => !act.includes(p));
    const out = [];
    if (act.length) { const g = h("div", "np"); g.append(...act.map((p) => this._card(p))); out.push(g); }
    if (idle.length) {
      const c = h("div", "chips");
      for (const p of idle) {
        const b = h("button", "chip"); b.type = "button";
        b.append(icon(p.icon || "mdi:speaker"), document.createTextNode(p.name));
        b.setAttribute("aria-label", `${p.name}, ${st[p.entity]?.state || "unavailable"}`);
        b.addEventListener("click", () => { this._open = p.entity; this.hass = this._hass; });
        c.append(b);
      }
      out.push(c);
    }
    this._wrap.replaceChildren(...out);
  }

  _card(p) {
    const s = this._s(p.entity);
    const a = s?.attributes || {};
    const t = h("div", "tile");
    const top = h("div", "top");
    const art = this._art(s);
    const ar = h("div", "art");
    if (art) { const i = h("img"); i.src = art; i.alt = ""; i.style.cssText = "width:100%;height:100%;object-fit:cover"; ar.append(i); } else ar.append(icon(p.icon || "mdi:speaker"));
    const m = h("div", "meta");
    m.append(h("div", "tile__label", p.name), h("div", "tile__title", a.media_title || (live(s) ? "Playing" : s?.state || "unavailable")), h("div", "tile__sub", a.media_artist || a.app_name || a.source || ""));
    top.append(ar, m);
    t.append(top);
    if (a.media_duration && a.media_position != null) {
      const upd = a.media_position_updated_at ? Date.parse(a.media_position_updated_at) : Date.now();
      const pos = Math.min(a.media_duration, a.media_position + (s.state === "playing" ? (Date.now() - upd) / 1000 : 0));
      const bar = h("div", "bar"); bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", "Progress");
      const f = h("i"); f.style.width = `${(100 * pos) / a.media_duration}%`; bar.append(f); t.append(bar);
    }
    const ctl = h("div", "ctl");
    ctl.append(
      ibtn("mdi:skip-previous", "Previous", () => this._call("media_player", "media_previous_track", { entity_id: p.entity })),
      ibtn(s?.state === "playing" ? "mdi:pause" : "mdi:play", s?.state === "playing" ? "Pause" : "Play", () => this._call("media_player", "media_play_pause", { entity_id: p.entity }), "main"),
      ibtn("mdi:skip-next", "Next", () => this._call("media_player", "media_next_track", { entity_id: p.entity })),
    );
    if (a.volume_level != null) {
      const v = h("input"); v.type = "range"; v.min = 0; v.max = 100; v.value = Math.round(a.volume_level * 100); v.setAttribute("aria-label", `${p.name} volume`);
      v.addEventListener("change", () => this._call("media_player", "volume_set", { entity_id: p.entity, volume_level: v.value / 100 }));
      ctl.append(v);
    }
    t.append(ctl);
    if (p.apps) t.append(this._apps(p, a));
    if (p.receiver && this._s(p.receiver)?.state === "on") t.append(this._receiver(p.receiver));
    if (p.ma) t.append(this._moveGroup(p, a));
    return t;
  }

  _apps(p, a) {
    const box = h("div", "apps");
    for (const app of p.apps) {
      const b = h("button", `app${a.source === app.source ? " on" : ""}`); b.type = "button"; b.setAttribute("aria-label", app.source);
      if (app.image) { const i = h("img"); i.src = app.image; i.alt = ""; b.append(i); } else b.append(icon(app.icon || "mdi:application"));
      b.addEventListener("click", () => this._call("media_player", "select_source", { entity_id: p.entity, source: app.source }));
      box.append(b);
    }
    return box;
  }

  _select(label, options, value, fn) {
    const s = h("select"); s.setAttribute("aria-label", label);
    const ph = h("option", "", label); ph.value = ""; s.append(ph);
    for (const [v, n] of options) { const o = h("option", "", n); o.value = v; s.append(o); }
    s.value = value && options.some(([v]) => v === value) ? value : "";
    s.addEventListener("change", () => s.value && fn(s.value));
    return s;
  }

  _receiver(r) {
    const a = this._s(r).attributes;
    const box = h("div", "ctl");
    const call = (service, data) => this._call("media_player", service, { entity_id: r, ...data });
    if (a.source_list?.length) box.append(this._select("Input", a.source_list.map((x) => [x, x]), a.source, (v) => call("select_source", { source: v })));
    if (a.sound_mode_list?.length) box.append(this._select("Sound mode", a.sound_mode_list.map((x) => [x, x]), a.sound_mode, (v) => call("select_sound_mode", { sound_mode: v })));
    return box;
  }

  _moveGroup(p, a) {
    const box = h("div", "ctl");
    const others = this._players.filter((x) => x.ma && x.entity !== p.entity);
    box.append(this._select("Move to", others.map((x) => [x.entity, x.name]), "", (v) => this._call("music_assistant", "transfer_queue", { entity_id: v, source_player: p.entity })));
    const members = a.group_members || [];
    box.append(this._select("Group with", others.filter((x) => !members.includes(x.entity)).map((x) => [x.entity, x.name]), "", (v) => this._call("media_player", "join", { entity_id: p.entity, group_members: [v] })));
    if (members.length > 1) {
      const b = h("button", "chip", "Ungroup"); b.type = "button";
      b.addEventListener("click", () => this._call("media_player", "unjoin", { entity_id: p.entity }));
      box.append(b);
    }
    return box;
  }

  _libHass() {
    if (!this._built) { this._built = true; this._buildLib(); }
    const d = defaultTarget(this._players.filter((p) => p.ma), this._hass.states);
    if (!this._picked && this._sel && this._sel.value !== d) this._sel.value = d;
  }

  get _target() { return this._sel?.value || this._picked; }

  _buildLib() {
    const head = h("div", "head");
    head.append(h("div", "tile__title", "Play something"));
    const ma = this._players.filter((p) => p.ma);
    this._sel = h("select"); this._sel.setAttribute("aria-label", "Play in");
    for (const p of ma) { const o = h("option", "", p.name); o.value = p.entity; this._sel.append(o); }
    this._sel.value = defaultTarget(ma, this._hass.states);
    this._sel.addEventListener("change", () => { this._picked = this._sel.value; });
    head.append(this._sel);
    const tabs = h("div", "tabs"); tabs.setAttribute("role", "tablist");
    for (const [id, label] of TABS) {
      const b = h("button", "tab", label); b.type = "button"; b.dataset.id = id; b.setAttribute("role", "tab");
      b.addEventListener("click", () => { this._tab = id; this._browse = false; this._q = ""; this._fillLib(); });
      tabs.append(b);
    }
    this._tabs = tabs;
    this._body = h("div");
    this._status = h("div", "note"); this._status.setAttribute("role", "status");
    const t = h("div", "tile"); t.append(head, tabs, this._body, this._status);
    this._wrap.replaceChildren(t);
    this._fillLib();
  }

  async _fillLib() {
    for (const b of this._tabs.children) { const on = b.dataset.id === this._tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); }
    const tab = this._tab, token = (this._tok = {});
    const stale = () => token !== this._tok;
    this._body.replaceChildren(h("div", "note", "Loading"));
    try {
      const types = tab === "recent" ? Object.keys(ICON) : [tab];
      const fetch = (k, f) => this._cached(`${k}`, async () => (await this._lib(f))?.items || []);
      const sections = [];
      if (tab === "recent") {
        const lists = await Promise.all(types.map((t) => fetch(`recent:${t}`, { media_type: t, order_by: "last_played_desc", limit: 10 })));
        if (stale()) return;
        sections.push([null, mergeRecent(lists.map((l, i) => l.map((x) => ({ ...x, media_type: x.media_type || types[i] }))))]);
      } else {
        const [fav, rec] = await Promise.all([
          fetch(`fav:${tab}`, { media_type: tab, favorite: true, order_by: "name", limit: 20 }),
          fetch(`rec:${tab}`, { media_type: tab, favorite: false, order_by: "last_played_desc", limit: 10 }),
        ]);
        if (stale()) return;
        sections.push(["Favourites", fav], ["Recently played", rec]);
      }
      const nodes = [];
      for (const [label, items] of sections) if (items.length) { if (label) nodes.push(h("div", "tile__label sec", label)); nodes.push(this._tiles(items, tab)); }
      if (!nodes.length) nodes.push(h("div", "note", "Nothing here yet"));
      if (tab !== "recent") nodes.push(this._browseBlock(tab));
      this._body.replaceChildren(...nodes);
    } catch (e) {
      if (!stale()) this._body.replaceChildren(h("div", "note", `Could not load: ${e?.message || e}`));
    }
  }

  _browseBlock(tab) {
    const box = h("div");
    const b = h("button", "chip", "Browse all"); b.type = "button"; b.style.marginTop = "var(--ds-space-3)";
    const res = h("div");
    const q = h("input"); q.type = "search"; q.placeholder = "Search"; q.setAttribute("aria-label", "Search");
    const run = async () => {
      try {
        const items = (await this._cached(`all:${tab}:${q.value}`, async () => (await this._lib({ media_type: tab, search: q.value || undefined, order_by: "name", limit: 60 }))?.items || []));
        res.replaceChildren(items.length ? this._tiles(items, tab) : h("div", "note", "No matches"));
      } catch (e) { res.replaceChildren(h("div", "note", `Could not load: ${e?.message || e}`)); }
    };
    let timer;
    q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 300); });
    b.addEventListener("click", () => { b.remove(); q.style.marginTop = "var(--ds-space-3)"; box.prepend(q); run(); });
    box.append(b, res);
    return box;
  }

  _tiles(items, tab) {
    const g = h("div", "grid");
    for (const it of items) {
      const b = h("button", "t"); b.type = "button";
      const a = h("div", "art");
      if (it.image) { const i = h("img"); i.src = /^(https?:|data:)/.test(it.image) ? it.image : this._hass.hassUrl(it.image); i.alt = ""; i.loading = "lazy"; i.style.cssText = "width:100%;height:100%;object-fit:cover"; a.append(i); } else a.append(icon(ICON[it.media_type || tab] || "mdi:music"));
      b.append(a, h("span", "", it.name));
      b.setAttribute("aria-label", `Play ${it.name}`);
      b.addEventListener("click", async () => {
        const target = this._target;
        this._status.textContent = `Starting ${it.name} in ${this._name(target)}`;
        try { await this._call("music_assistant", "play_media", { entity_id: target, media_id: it.uri, media_type: it.media_type || tab }); this._status.textContent = `Playing ${it.name} in ${this._name(target)}`; }
        catch (e) { this._status.textContent = `Could not play: ${e?.message || e}`; }
      });
      g.append(b);
    }
    return g;
  }

  _renderResume() {
    const items = mergeResume(this._config.sources.map((e) => this._hass.states[e]?.attributes?.items || []));
    const key = JSON.stringify(items);
    if (key === this._key) return;
    this._key = key;
    if (!items.length) { this._wrap.replaceChildren(h("div", "note", "Nothing in progress")); return; }
    const g = h("div", "posters");
    for (const it of items) {
      const b = h("button", "p"); b.type = "button";
      const a = h("div", "art");
      const i = h("img"); i.src = it.image; i.alt = ""; i.loading = "lazy"; i.style.cssText = "width:100%;height:100%;object-fit:cover";
      i.addEventListener("error", () => a.replaceChildren(icon("mdi:movie")));
      a.append(i);
      const bar = h("div", "bar"); const f = h("i"); f.style.width = `${it.pct || 0}%`; bar.append(f);
      b.append(a, bar, h("b", "", it.series || it.name), h("small", "", it.episode ? `${it.episode} · ${it.name}` : ""));
      b.setAttribute("aria-label", `Resume ${it.series || it.name} ${it.episode || ""}, ${it.pct || 0}%`);
      b.addEventListener("click", async () => {
        const tv = this._config.tv;
        if (this._hass.states[tv]?.state === "off") await this._call("media_player", "turn_on", { entity_id: tv });
        this._call("media_player", "select_source", { entity_id: tv, source: this._config.app || "Litefin" });
      });
      g.append(b);
    }
    this._wrap.replaceChildren(g);
  }

  async _renderUpcoming() {
    const t = h("div", "tile");
    t.append(h("div", "tile__title", "Upcoming"), h("div", "note", "Loading"));
    this._wrap.replaceChildren(t);
    try {
      const day = new Date(); day.setHours(0, 0, 0, 0);
      const end = new Date(day.getTime() + 14 * 864e5);
      const r = await this._cached("upcoming", () => this._resp("calendar", "get_events", { start_date_time: day.toISOString(), end_date_time: end.toISOString() }, { entity_id: this._config.calendars }));
      const ev = mergeEvents(r);
      t.replaceChildren(h("div", "tile__title", "Upcoming"), ...(ev.length ? ev.map((e) => this._event(e)) : [h("div", "note", "Nothing in the next 14 days")]));
    } catch (e) { t.replaceChildren(h("div", "tile__title", "Upcoming"), h("div", "note", `Could not load: ${e?.message || e}`)); }
  }

  _event(e) {
    const d = new Date(e.start), allDay = !e.start.includes("T");
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - today) / 864e5);
    const label = diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
    const row = h("div", "ev");
    row.append(h("span", "when", allDay ? label : `${label} ${d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`), h("span", "what", `${e.summary} · ${e.calendar.split(".")[1]}`));
    return row;
  }
}

if (!customElements.get("media-card")) {
  customElements.define("media-card", MediaCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "media-card", name: "Media", description: "Now playing, library, and upcoming releases." });
}
