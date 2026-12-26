import { sheet, tokens } from "./tokens.js?v=@localVersion@";
import { primitives } from "./primitives.js?v=@localVersion@";
import { mount } from "./dom.js?v=@localVersion@";
import { clock, dayIn } from "./time.js?v=@localVersion@";
import { orderPlayers, defaultTarget, mergeEvents, mergeRecent, mergeResume, resumeSource, pickSession, pickTvSession, brandColor, isId, ymdIn, startMs, stepVolume, volFromY, swipeDir, supports, letterIndex, extraPlayers, FILTERS, searchTypes, parseSearch, unwrap, parseTracks, parseAlbums, DETAIL, detailArgs, upNextItems, isCompact, teaserOpen, pushRecent, favOnly, pickLast, itemSub, groupPlayers, SEARCH_TABS, ALBUM_TYPES, sortsFor, libQuery, nowPlaying, progress, sessionNowPlaying } from "./media.js?v=@localVersion@";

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
.ib.pw.on { color: var(--primary-color); }
.ib.main { background: var(--primary-color); color: var(--text-primary-color); }
.ib:focus-visible, button:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
input[type=range] { flex: 1; min-width: 120px; min-height: var(--ds-touch); accent-color: var(--primary-color); }
select, input[type=search] { min-height: var(--ds-touch); box-sizing: border-box; padding: 0 var(--ds-space-3); border-radius: 999px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); font: var(--ds-body); max-width: 100%; }
input[type=search] { width: 100%; }
[hidden] { display: none !important; }
.apps, .chips, .tabs { display: flex; flex-wrap: wrap; gap: var(--ds-space-2); }
.app, button.chip, button.tab { min-height: var(--ds-touch); box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: var(--ds-space-2); padding: 0 var(--ds-space-3); border: 0; border-radius: 999px; cursor: pointer; touch-action: manipulation;
  background: color-mix(in srgb, var(--secondary-text-color) 12%, var(--card-background-color)); color: var(--primary-text-color); font: var(--ds-label); --mdc-icon-size: 20px; }
.app { min-width: var(--ds-touch); padding: 0; } .app img { width: 28px; height: 28px; border-radius: 50%; object-fit: cover; }
.app.pend, button.p.pend, button.rp.pend { animation: pend 1.2s ease-in-out infinite; box-shadow: 0 0 0 2px var(--primary-color); }
@keyframes pend { 50% { box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-color) 25%, transparent); } }
@media (prefers-reduced-motion: reduce) { .app.pend, button.p.pend, button.rp.pend { animation: none; } }
.app.on, button.tab.on, button.chip.on { background: color-mix(in srgb, var(--primary-color) 22%, var(--card-background-color)); color: var(--primary-text-color); }
.apps { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 64px); justify-content: space-between; gap: var(--ds-space-1); }
.apps .app { min-width: 0; border-radius: 14px; }
.apps .app.on { background: color-mix(in srgb, var(--brand) 28%, var(--card-background-color)); box-shadow: inset 0 0 0 2px var(--brand); }
.cmp { display: flex; align-items: center; gap: var(--ds-space-3); width: 100%; min-height: var(--ds-touch); padding: var(--ds-space-1) 0; border: 0; background: none; color: inherit; font: var(--ds-body); text-align: left; cursor: pointer; touch-action: manipulation; }
.cmp + .cmp { border-top: 1px solid var(--divider-color); }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--ds-space-2); flex-wrap: wrap; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 96px), 1fr)); gap: var(--ds-space-3); }
button.t { width: 100%; display: flex; flex-direction: column; gap: var(--ds-space-1); min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: var(--ds-label); text-align: left; cursor: pointer; touch-action: manipulation; }
button.t .art { width: 100%; height: auto; aspect-ratio: 1; }
button.t span:last-child { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.stack { display: flex; flex-direction: column; gap: var(--ds-space-3); min-width: 0; }
.sec { margin: var(--ds-space-2) 0 var(--ds-space-2); }
.note { color: var(--secondary-text-color); }
.posters { color: var(--primary-text-color); display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 96px), 1fr)); gap: var(--ds-space-3); }
button.p { display: flex; flex-direction: column; gap: var(--ds-space-1); min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: var(--ds-label); text-align: left; cursor: pointer; touch-action: manipulation; }
button.p .art { width: 100%; height: auto; aspect-ratio: 2 / 3; }
button.p .bar { margin-top: var(--ds-space-1); }
button.p b, button.p small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; } button.p small { font-weight: 400; color: var(--secondary-text-color); }
.tile { position: relative; }
.chip .n { color: var(--secondary-text-color); font-weight: 400; }
.step { min-width: 4ch; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }
.art[data-swipe] { touch-action: pan-y; }
.vol { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--ds-space-2); min-height: 220px; border-radius: inherit; touch-action: none; user-select: none;
  background: color-mix(in srgb, var(--card-background-color) 94%, var(--primary-text-color)); }
.vtrack { position: relative; width: 64px; flex: 1; min-height: 120px; border-radius: 32px; overflow: hidden; background: color-mix(in srgb, var(--secondary-text-color) 22%, transparent); }
.vtrack > i { position: absolute; inset: auto 0 0 0; background: var(--primary-color); }
.sheet-bg { position: fixed; inset: 0; z-index: 10; display: flex; align-items: flex-end; justify-content: center; background: color-mix(in srgb, var(--card-background-color) 55%, transparent); }
.sheet { position: relative; display: flex; flex-direction: column; width: 100%; max-width: 480px; max-height: 70vh; background: var(--card-background-color); color: var(--primary-text-color); font: var(--ds-body);
  border-radius: var(--ds-radius-sheet) var(--ds-radius-sheet) 0 0; box-shadow: 0 -4px 24px color-mix(in srgb, var(--primary-text-color) 25%, transparent); }
.sheet .sh { display: flex; align-items: center; justify-content: space-between; padding: var(--ds-space-2) var(--ds-space-2) var(--ds-space-2) var(--ds-space-4); }
.sl { overflow-y: auto; padding: 0 var(--ds-space-4) var(--ds-space-4); }
.sl.az { padding-right: 36px; }
button.si { display: flex; align-items: center; width: 100%; min-height: var(--ds-touch); padding: 0 var(--ds-space-3); border: 0; border-radius: var(--ds-space-3); background: none; color: inherit; font: var(--ds-body); text-align: left; cursor: pointer; touch-action: manipulation; }
button.si.on { background: color-mix(in srgb, var(--primary-color) 22%, var(--card-background-color)); font-weight: 600; }
.azs { position: absolute; right: 0; top: 56px; bottom: var(--ds-space-4); width: 32px; display: flex; flex-direction: column; justify-content: space-around; align-items: center; touch-action: none; font: var(--ds-label); color: var(--secondary-text-color); user-select: none; }
.tw { position: relative; min-width: 0; }
.mb { position: absolute; top: 4px; right: 4px; width: 40px; height: 40px; display: grid; place-items: center; border: 0; border-radius: 50%; cursor: pointer; touch-action: manipulation; color: var(--primary-text-color);
  background: color-mix(in srgb, var(--card-background-color) 75%, transparent); --mdc-icon-size: 20px; }
.tr { display: flex; align-items: center; gap: var(--ds-space-3); position: relative; border-top: 1px solid var(--divider-color); padding: var(--ds-space-1) 0; }
button.rp { flex: 1; min-width: 0; min-height: var(--ds-touch); display: flex; align-items: center; gap: var(--ds-space-3); padding: 0; border: 0; background: none; color: inherit; font: var(--ds-body); text-align: left; cursor: pointer; touch-action: manipulation; }
button.rp .meta b, button.un .meta b { display: block; font-weight: 600; } button.rp .meta small, button.un .meta small { display: block; color: var(--secondary-text-color); font-weight: 400; }
.upn { display: flex; flex-direction: column; gap: var(--ds-space-1); }
button.un { width: 100%; min-height: var(--ds-touch); display: flex; align-items: center; gap: var(--ds-space-2); padding: var(--ds-space-1); border: 0; border-radius: var(--ds-space-3); cursor: pointer; touch-action: manipulation; text-align: left;
  background: color-mix(in srgb, var(--secondary-text-color) 12%, var(--card-background-color)); color: inherit; font: var(--ds-label); }
button.un .meta { min-width: 0; }
.menu { position: absolute; top: 46px; right: 4px; z-index: 3; min-width: 160px; padding: var(--ds-space-1); border-radius: var(--ds-space-3); background: var(--card-background-color);
  box-shadow: 0 4px 16px color-mix(in srgb, var(--primary-text-color) 30%, transparent); border: 1px solid var(--divider-color); }
.hdr { display: flex; align-items: center; justify-content: space-between; gap: var(--ds-space-2); width: 100%; min-height: var(--ds-touch); padding: 0; border: 0; background: none; color: inherit; font: var(--ds-body); text-align: left; cursor: pointer; touch-action: manipulation; --mdc-icon-size: 24px; }
.hdr > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sbar { display: flex; align-items: center; gap: var(--ds-space-2); width: 100%; min-height: var(--ds-touch); box-sizing: border-box; padding: 0 var(--ds-space-3); border-radius: 999px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--secondary-text-color); font: var(--ds-body); text-align: left; cursor: pointer; touch-action: manipulation; --mdc-icon-size: 20px; }
.art.md { width: 48px; height: 48px; border-radius: var(--ds-space-2); --mdc-icon-size: 24px; }
.art.po { width: 32px; height: 48px; border-radius: var(--ds-space-1); --mdc-icon-size: 18px; }
.sheet.full { max-width: 640px; height: 100dvh; max-height: 100dvh; border-radius: 0; box-sizing: border-box; padding: env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px); }
.sheet.full .sl { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: var(--ds-space-2); overflow: hidden; padding-top: var(--ds-space-1); }
.sheet.full .res { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.sheet.full .res > .chips { padding: var(--ds-space-1) 0; }
.sorts { display: flex; gap: var(--ds-space-2); }
.sorts select { flex: 1 1 0; min-width: 0; }
.acts { display: flex; flex: none; }
.tr button.rp .meta b { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.tr button.rp .meta small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tr button.rp .meta { min-width: 0; }
.srow { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: var(--ds-space-1) var(--ds-space-2); padding: var(--ds-space-1) 0; border-top: 1px solid var(--divider-color); }
.srow > b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.srow .vs { grid-column: 1 / -1; padding-left: var(--ds-space-4); }
.npl { display: flex; flex-direction: column; gap: var(--ds-gap); }
.npt { position: relative; overflow: hidden; isolation: isolate; border-radius: var(--ds-radius-tile, 20px); background: var(--card-background-color); }
.npt .bd { position: absolute; inset: 0; z-index: -2; background: center / cover; filter: blur(28px) saturate(1.4); transform: scale(1.3); }
.npt::before { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(color-mix(in srgb, var(--card-background-color) 55%, transparent), color-mix(in srgb, var(--card-background-color) 78%, transparent)); }
.npt.brand-glow::before { background: radial-gradient(circle at 0% 50%, color-mix(in srgb, var(--brand) 32%, transparent), transparent 70%); }
.npt .r { display: flex; align-items: center; gap: 14px; padding: 14px; }
.npt .open { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; padding: 0; border: 0; background: none; color: inherit; font: var(--ds-body); text-align: left; cursor: pointer; touch-action: manipulation; min-height: 64px; }
.npt .pic { flex: none; width: 64px; height: 64px; border-radius: 12px; overflow: hidden; display: grid; place-items: center; background: color-mix(in srgb, var(--secondary-text-color) 14%, var(--card-background-color)); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3); --mdc-icon-size: 32px; }
.npt .pic.ap { background: var(--brand); color: #fff; }
.npt .pic img { width: 100%; height: 100%; object-fit: cover; }
.npt .tx { min-width: 0; flex: 1; }
.npt .tx > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.npt .l1 { font: var(--ds-title); }
.npt .l2 { color: var(--secondary-text-color); margin-top: 1px; }
.npt .l3 { display: flex; align-items: center; gap: 7px; margin-top: 5px; font: 400 12px/1.3 var(--ds-font); color: var(--secondary-text-color); }
.npt .l3 .eq { height: 11px; flex: none; }
.npt .tx > .l3, .npt .l3 > span:last-child { min-width: 0; white-space: normal; overflow-wrap: anywhere; }
.npt.paused .eq i { animation: none; transform: scaleY(0.35); }
.npt .ib.main { width: 52px; height: 52px; }
.npt .pg { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--primary-color); }
@media (prefers-reduced-motion: reduce) { .npt .eq i { transform: scaleY(0.6); } }
.tile.cpt { padding: var(--ds-space-1) var(--ds-space-3); gap: var(--ds-space-1); }
.cpt .top .art { width: 56px; height: 56px; --mdc-icon-size: 28px; }
.cpt .ctl, .cpt .apps { flex-wrap: nowrap; gap: var(--ds-space-1); }
.cpt .tr { padding: 0; }
.ctl.rcv { padding: var(--ds-space-1); border-radius: 999px; background: color-mix(in srgb, var(--secondary-text-color) 10%, transparent); }
.top > .ib { align-self: flex-start; }
.rcv .chip { flex: 1 1 0; min-width: 0; }
.rcv .chip > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chip.f { min-height: 36px; position: relative; }
.chip.f::after { content: ""; position: absolute; inset: -4px 0; }
.srch { display: flex; align-items: center; gap: var(--ds-space-1); }
.note:empty { display: none; }
.tile.hero { overflow: hidden; isolation: isolate; }
.tile.hero.cpt { padding: var(--ds-space-3); }
.hero .bd { position: absolute; inset: 0; z-index: -2; background: center / cover; filter: blur(28px) saturate(1.6); transform: scale(1.3); }
.hero.tint::before { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(color-mix(in srgb, var(--card-background-color) 50%, transparent), color-mix(in srgb, var(--card-background-color) 80%, transparent)); }
.tile.hero .top { flex-direction: column; text-align: center; }
.tile.hero .top .art { width: min(100%, 264px); height: auto; aspect-ratio: 1; border-radius: var(--ds-radius-tile, 20px); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35); --mdc-icon-size: 96px; }
.hero .top .meta { flex: none; width: 100%; }
.hero .top > .ib { position: absolute; top: var(--ds-space-2); right: var(--ds-space-2); background: color-mix(in srgb, var(--card-background-color) 75%, transparent); }
.hero .ctl { justify-content: center; }
.hero.cpt .ctl { flex-wrap: wrap; }
.hero.brand-glow::before { content: ""; position: absolute; inset: 0; z-index: -1; background: radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--brand) 32%, transparent), transparent 70%); }
.tile.hero.tv .top .art { width: auto; height: 160px; align-self: center; }
.tile.hero.tv.poster .top .art { width: min(100%, 220px); height: auto; aspect-ratio: 2 / 3; }
.tile.hero.tv .ctl:not(.rcv) { justify-content: flex-start; }
.tile.hero.tv .ctl:not(.rcv) > :nth-child(4) { margin-left: auto; }
@container (min-width: 600px) {
  .tile.hero { display: grid; grid-template-columns: 240px minmax(0, 1fr); grid-auto-rows: min-content; column-gap: var(--ds-space-4); align-content: start; }
  .tile.hero .top { display: contents; }
  .tile.hero .top .art { grid-column: 1; grid-row: 1 / span 4; width: 240px; }
  .tile.hero.tv .top .art { grid-row: 1 / span 5; }
  .tile.hero.tv .top .meta { padding-right: var(--ds-touch); box-sizing: border-box; }
  .tile.hero.tv .top .art { width: 240px; height: auto; align-self: start; }
  .tile.hero.tv.poster .top .art { width: 200px; justify-self: center; }
  .tile.hero > :not(.top, .bd, .vol), .tile.hero .top .meta { grid-column: 2; }
  .tile.hero .top .meta { text-align: left; }
  .tile.hero .ctl { justify-content: flex-start; }
}
.eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; }
.eq i { width: 3px; height: 100%; border-radius: 1px; background: var(--primary-color); transform-origin: bottom; animation: eq 900ms ease-in-out infinite alternate; }
.eq i:nth-child(2) { animation-delay: -300ms; } .eq i:nth-child(3) { animation-delay: -600ms; }
@keyframes eq { from { transform: scaleY(0.25); } to { transform: scaleY(1); } }
@media (prefers-reduced-motion: reduce) { .eq i { animation: none; } }
.ev { display: flex; gap: var(--ds-space-3); align-items: baseline; min-height: var(--ds-touch); padding: var(--ds-space-2) 0; border-top: 1px solid var(--divider-color); }
.ev:first-of-type { border-top: 0; }
.ev .what ha-icon { --mdc-icon-size: 18px; vertical-align: -3px; margin-right: var(--ds-space-2); color: var(--secondary-text-color); }
.ev .when { flex: none; width: 96px; color: var(--secondary-text-color); } .ev .what { min-width: 0; overflow-wrap: anywhere; }
`);

const ICON = { radio: "mdi:radio", playlist: "mdi:playlist-music", audiobook: "mdi:book-music", podcast: "mdi:podcast" };
const TABS = [["recent", "Recent"], ["fav", "Favourites"], ["radio", "Radio"], ["playlist", "Playlists"], ["audiobook", "Audiobooks"], ["podcast", "Podcasts"]];
const TEASER = 4;
const TTL = 5 * 60 * 1000;
const searchTypesAll = FILTERS.slice(1).map((f) => f[2]);
const VIEW = ["media_title", "media_artist", "app_name", "source", "volume_level", "is_volume_muted", "group_members", "entity_picture", "sound_mode", "media_series_title", "media_season", "media_episode", "media_duration", "supported_features"];
const view = (s) => s && [s.state, ...VIEW.map((k) => s.attributes?.[k])];
const CAL_ICON = { radarr: "mdi:movie-open", sonarr: "mdi:television-classic" };
const cap = (x) => (x ? x[0].toUpperCase() + x.slice(1) : "");
const listsKey = (e) => `media-card:lists:${e}`;
const live = (s) => s?.state === "playing" || s?.state === "paused";
const shown = (p, s) => live(s) || (!!p.apps && !!s && !["off", "standby", "unavailable", "unknown"].includes(s.state));
const TARGET = "media-card:target";
const SEARCHES = "media-card:searches";
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } } };

const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = (name, cls = "") => { const i = document.createElement("ha-icon"); i.setAttribute("icon", name); if (cls) i.className = cls; i.setAttribute("aria-hidden", "true"); return i; };
const ibtn = (name, label, fn, cls = "") => { const b = h("button", `ib ${cls}`); b.type = "button"; b.setAttribute("aria-label", label); b.append(icon(name)); b.addEventListener("click", fn); return b; };

class MediaCard extends HTMLElement {
  constructor() {
    super();
    const r = mount(this, tokens, primitives, own);
    r.innerHTML = `<div class="wrap"></div><div class="note" role="status" hidden></div>`;
    r.addEventListener("focusout", () => setTimeout(() => this._pending && !this._focused() && this._flush()));
    this._cache = new Map();
    this._grp = null;
  }

  connectedCallback() {
    this._onTarget = (e) => { if (e.detail !== this._picked) { this._picked = e.detail; this._targetChanged(); } };
    window.addEventListener("media-target", this._onTarget);
    this._ro = new ResizeObserver(() => this._measure());
    this._ro.observe(this);
    this._measure();
    this._bt = setInterval(() => { if (["compact", "now"].includes(this._config?.mode) && this._hass) this._tickBars(); }, 5000);
  }

  disconnectedCallback() {
    window.removeEventListener("media-target", this._onTarget);
    this._ro?.disconnect();
    clearInterval(this._bt);
  }

  _sesPoll() {
    const c = this._config, p = c.players[0], s = p && this._s(p.entity);
    const src = s?.attributes?.source, sm = c.session_match, m = sm?.apps.find((x) => x.source === src);
    if (!m || !["playing", "paused"].includes(s.state)) {
      if (this._ses) { this._ses = null; this._sesKey = null; this._flush(); }
      return;
    }
    if (this._sesKey !== src) this._ses = null;
    if (!this.isConnected || document.hidden || this._sesBusy) return;
    if (this._sesKey === src && Date.now() - this._sesAt < 15000) return;
    this._sesKey = src; this._sesAt = Date.now(); this._sesBusy = true;
    Promise.all(sm.servers.map((v) => this._resp("rest_command", `${v.server}_sessions`, {}).then(unwrap).catch(() => null).then((sessions) => ({ ...v, sessions })))).then((lists) => {
      const hit = pickTvSession(lists, m.client, m.device, this._s(p.entity)?.state === "paused");
      const n = sessionNowPlaying(hit?.session);
      this._sesBusy = false;
      if (this._s(p.entity)?.attributes?.source !== src) return;
      const was = this._ses?.itemId;
      this._ses = n && { ...n, at: Date.now(), image: hit.image };
      if (was !== this._ses?.itemId || n) this._flush();
    });
  }

  _sesProgress() {
    const e = this._ses;
    if (!e?.durationSec || e.positionSec == null) return null;
    return Math.min(1, Math.max(0, (e.positionSec + (e.paused ? 0 : (Date.now() - e.at) / 1000)) / e.durationSec));
  }

  _measure() {
    const c = isCompact(this.getBoundingClientRect().width);
    if (c === this._compact) return;
    this._compact = c;
    if (this._hass) this._relayout();
  }

  _relayout() {
    const m = this._config.mode;
    if (m === "library") this._applyLib();
    else if (m === "resume") { this._key = null; this._renderResume(); }
    else if (m === "speakers" || m === "now") this._flush();
  }

  _targetChanged() {
    if (!this._hass) return;
    if (this._config.mode === "speakers") this._flush();
    else if (this._config.mode === "library") { this._paintLast(); this._searchUpdate?.(); }
  }

  _pick(e) {
    this._picked = e;
    store.set(TARGET, e);
    window.dispatchEvent(new CustomEvent("media-target", { detail: e }));
    this._targetChanged();
  }

  _tgt() {
    const pool = this._players.filter((p) => this._config.mode === "speakers" || p.ma);
    return pool.some((p) => p.entity === this._picked) ? this._picked : defaultTarget(pool.filter((p) => p.ma), this._hass.states);
  }

  setConfig(c) {
    if (!["now", "speakers", "compact", "library", "upcoming", "resume"].includes(c?.mode)) throw new Error("media-card: mode must be now, speakers, compact, library, upcoming or resume");
    if (c.mode === "resume" && (!Array.isArray(c.sources) || !c.tv || !c.device)) throw new Error("media-card: sources, tv and device are required");
    if (!["upcoming", "resume"].includes(c.mode) && !Array.isArray(c.players)) throw new Error("media-card: players is required");
    if (c.mode === "upcoming" && !Array.isArray(c.calendars)) throw new Error("media-card: calendars is required");
    this._config = c;
    this._key = null;
    this._tab = "recent";
    this._picked = store.get(TARGET);
    this._last = undefined;
    this._built = this._drilled = false;
    this._upAt = 0;
    this._off = false;
  }

  getCardSize() { return 3; }
  getGridOptions() { return { columns: "full", min_columns: 3 }; }

  get _wrap() { return this.shadowRoot.querySelector(".wrap"); }
  get _players() { const c = this._config.players; return this._config.mode === "speakers" && this._hass ? [...c, ...extraPlayers(this._hass.states, c)] : c; }
  _s(e) { return this._hass.states[e]; }
  _name(e) { return this._players.find((p) => p.entity === e)?.name || this._s(e)?.attributes?.friendly_name || e; }
  _art(s) {
    const p = s?.attributes?.entity_picture;
    return p ? (/^(https?:|data:)/.test(p) ? p : this._hass.hassUrl(p)) : null;
  }
  _focused() { if (this._vol || this._sheetOpen) return true; const a = this.shadowRoot.activeElement; return !!a && ["SELECT", "INPUT"].includes(a.tagName); }
  _flush() { this._pending = false; this._key = null; this.hass = this._hass; }
  _toast(t) {
    const n = this.shadowRoot.querySelector("[role=status]");
    n.textContent = t; n.hidden = !t;
    clearTimeout(this._tt);
    if (t) this._tt = setTimeout(() => this._toast(""), 6000);
  }
  _call(domain, service, data) { return this._hass.callService(domain, service, data).catch((e) => { this._toast(`${domain}.${service} failed: ${e?.message || e}`); throw e; }); }
  _go(path) { history.pushState(null, "", path); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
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
    if (m === "upcoming") return this._upcomingTick();
    if ((m === "compact" || m === "now") && this._config.session_match) this._sesPoll();
    this._sheetRefresh?.();
    if (this._grp && !this._players.some((p) => p.entity === this._grp)) this._grp = null;
    const key = JSON.stringify([this._players.flatMap((p) => [p.entity, p.receiver].filter(Boolean)).map((e) => view(h.states[e])), this._grp, m === "speakers" ? this._tgt() : null, this._compact, this._players.length, this._pend, this._ses?.itemId, this._ses?.paused, h.states[this._config.follow]?.state]);
    if (key === this._key) return;
    if (this._focused()) { this._pending = true; return; }
    this._key = key;
    if (m === "compact") this._renderCompact(); else if (m === "speakers") this._renderSpeakers(); else this._renderNow();
  }

  _renderCompact() {
    const act = orderPlayers(this._players, this._hass.states).filter((p) => shown(p, this._s(p.entity)));
    this.hidden = !act.length;
    this._wrap.replaceChildren(...(act.length ? [this._compactTile(act)] : []));
  }

  _compactTile(act) {
    const box = h("div", "npl");
    for (const { player: p, members } of groupPlayers(act, this._players, this._hass.states)) {
      const s = this._s(p.entity);
      const np = nowPlaying(p, s);
      let art = this._art(s);
      const ses = p === this._players[0] ? this._ses : null;
      if (ses) {
        const x = this._sesView(ses);
        np.title = x.title || np.title;
        np.sub = x.sub;
        np.progress = this._sesProgress();
        art = x.art || art;
      }
      const ap = (p.apps || []).find((x) => x.source === np.app);
      const t = h("div", `npt${art ? "" : " brand-glow"}${s.state !== "playing" ? " paused" : ""}`);
      t.style.setProperty("--brand", np.brand);
      if (art) { const bd = h("div", "bd"); bd.style.backgroundImage = `url("${art}")`; t.append(bd); }
      const pic = h("div", `pic${art ? "" : " ap"}`);
      if (art) { const i = h("img"); i.src = art; i.alt = ""; pic.append(i); }
      else if (ap?.image) { const i = h("img"); i.src = ap.image; i.alt = ""; pic.append(i); pic.classList.remove("ap"); }
      else pic.append(icon(ap?.icon || p.icon || "mdi:speaker"));
      const eq = this._eq(); eq.style.height = "11px";
      const l3 = h("div", "l3"); l3.append(eq, h("span", "", members.length ? members.join(" · ") : np.where));
      const tx = h("div", "tx"); tx.append(h("div", "l1", np.title), h("div", "l2", np.sub), l3);
      if (!np.sub) tx.children[1].hidden = true;
      const open = h("button", "open");
      open.type = "button";
      open.setAttribute("aria-label", `${p.name}: open Media`);
      open.append(pic, tx);
      open.addEventListener("click", () => this._go(this._config.path || "/dashboard-home/media"));
      const r = h("div", "r");
      r.append(open);
      if (np.next) r.append(ibtn("mdi:skip-next", `Next track on ${p.name}`, () => this._call("media_player", "media_next_track", { entity_id: p.entity })));
      r.append(ibtn(s.state === "playing" ? "mdi:pause" : "mdi:play", `${s.state === "playing" ? "Pause" : "Play"} ${p.name}`, () => this._call("media_player", "media_play_pause", { entity_id: p.entity }), "main"));
      t.append(r);
      if (np.progress != null) { const pg = h("div", "pg"); pg.dataset.e = p.entity; pg.style.width = `${np.progress * 100}%`; t.append(pg); }
      box.append(t);
    }
    return box;
  }

  _sesView(ses) {
    const ep = ses.season != null && ses.episode != null ? `S${ses.season}E${ses.episode}` : ses.episode != null ? `E${ses.episode}` : "";
    return {
      title: ses.series ? [ses.series, ep].filter(Boolean).join(" · ") : ses.title,
      sub: ses.series ? ses.title : "",
      art: ses.image && ses.imageId ? `${ses.image}/Items/${ses.imageId}/Images/Primary?maxHeight=480` : null,
    };
  }

  _tickBars() {
    for (const pg of this.shadowRoot.querySelectorAll(".bar > i[data-ses]")) {
      const f = this._sesProgress();
      if (f != null) pg.style.width = `${f * 100}%`;
    }
    for (const pg of this.shadowRoot.querySelectorAll(".pg[data-e]")) {
      const s = this._s(pg.dataset.e);
      const f = this._ses && pg.dataset.e === this._config.players[0].entity ? this._sesProgress() : s && progress(s.attributes, s.state);
      if (f != null) pg.style.width = `${f * 100}%`;
    }
  }

  _hold(el, onHold, ms = 500) {
    let t, x, y;
    el.addEventListener("pointerdown", (e) => { el._held = false; x = e.clientX; y = e.clientY; clearTimeout(t); t = setTimeout(() => { el._held = true; onHold(e); }, ms); });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, () => clearTimeout(t));
    el.addEventListener("pointermove", (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) clearTimeout(t); });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  _chip(p, cls, label, onClick) {
    const b = h("button", cls); b.type = "button";
    b.append(icon(p.icon || "mdi:speaker"), document.createTextNode(p.name));
    b.setAttribute("aria-label", label);
    b.addEventListener("click", () => { if (b._held) { b._held = false; return; } onClick(); });
    return b;
  }

  _renderNow() {
    const g = h("div", "np");
    g.append(...this._players.map((p) => this._card(p)));
    this._wrap.replaceChildren(g);
  }

  _eq() {
    const e = h("span", "eq"); e.setAttribute("aria-hidden", "true");
    e.append(h("i"), h("i"), h("i"));
    return e;
  }

  _renderSpeakers() {
    const st = this._hass.states;
    const ps = this._players;
    const cur = ps.find((p) => p.entity === this._tgt());
    const row = h("div", "chips"); row.setAttribute("role", "group"); row.setAttribute("aria-label", "Speakers");
    if (this._grp) {
      const lead = ps.find((p) => p.entity === this._grp);
      const members = st[lead.entity]?.attributes?.group_members || [];
      row.append(this._chip(lead, "chip on", `${lead.name}, group leader`, () => {}));
      for (const p of ps.filter((x) => x.ma && x.entity !== lead.entity)) {
        const m = members.includes(p.entity);
        const b = this._chip({ ...p, icon: m ? "mdi:check" : p.icon }, `chip${m ? " on" : ""}`, `${p.name}, ${m ? "in group, tap to remove" : "tap to add"}`,
          () => (m ? this._call("media_player", "unjoin", { entity_id: p.entity }) : this._call("media_player", "join", { entity_id: lead.entity, group_members: [p.entity] })));
        b.setAttribute("aria-pressed", m);
        row.append(b);
      }
      const done = h("button", "chip", "Done"); done.type = "button";
      done.addEventListener("click", () => { this._grp = null; this._flush(); });
      row.append(done);
    } else {
      for (const p of ps) {
        const n = (st[p.entity]?.attributes?.group_members?.length || 0) - 1;
        const on = p.entity === cur?.entity;
        const b = this._chip(p, `chip${on ? " on" : ""}`, `${p.name}, ${st[p.entity]?.state || "unavailable"}${p.ma ? ", hold to group" : ""}`, () => this._pick(p.entity));
        b.setAttribute("aria-pressed", on);
        if (st[p.entity]?.state === "playing") b.append(this._eq());
        if (n > 0) b.append(h("span", "n", `+${n}`));
        if (p.ma) this._hold(b, () => { this._grp = p.entity; this._flush(); });
        row.append(b);
      }
      const stopped = st[this._config.follow]?.state === "on";
      if (stopped || (st[this._config.follow]?.state === "off" && ps.some((p) => p.ma && st[p.entity]?.state === "playing"))) {
        row.append(this._chip(stopped ? { name: "Follow me", icon: "mdi:motion-play" } : { name: "Stop following", icon: "mdi:motion-pause" }, "chip",
          stopped ? "Follow me, music joins rooms as you enter" : "Stop following, music stays in the rooms it is in",
          () => this._call("input_boolean", stopped ? "turn_off" : "turn_on", { entity_id: this._config.follow })));
      }
    }
    this._wrap.replaceChildren(row, ...(cur ? [this._card(cur, true)] : []));
  }

  _card(p, spk) {
    const s = this._s(p.entity);
    const a = s?.attributes || {};
    const off = s?.state === "off";
    const app = p.apps?.find((x) => x.source === a.source);
    const tv = !!p.apps && !!s && !off && s.state !== "unavailable";
    const ses = tv && this._ses && p === this._players[0] ? this._sesView(this._ses) : null;
    const art = ses?.art || (tv && app?.image) || this._art(s);
    const cover = spk ? !!art : !!ses?.art;
    const t = h("div", `tile${this._compact ? " cpt" : ""}${spk || tv ? " hero" : ""}${tv ? ` tv${cover ? " poster" : ""}` : ""}`);
    const top = h("div", "top");
    if (cover) { const bd = h("div", "bd"); bd.style.backgroundImage = `url("${art}")`; t.classList.add("tint"); t.append(bd); }
    else if (tv) { t.classList.add("brand-glow"); t.style.setProperty("--brand", nowPlaying(p, s).brand); }
    const ar = h("div", "art");
    if (art) { const i = h("img"); i.src = art; i.alt = ""; i.style.cssText = "width:100%;height:100%;object-fit:cover"; ar.append(i); } else ar.append(icon(app?.icon || p.icon || "mdi:speaker"));
    const m = h("div", "meta");
    const title = ses?.title || a.media_title || a.app_name || a.source || cap(s?.state || "unavailable");
    const sub = ses ? [ses.sub, a.source].filter(Boolean).join(" · ") : a.media_artist || (a.media_title ? a.app_name || a.source : "") || "";
    m.append(h("div", "tile__label", p.name), h("div", off ? "tile__sub" : "tile__title", off ? "Off" : title), h("div", "tile__sub", this._pend?.e === p.entity ? this._pend.text : off ? (p.apps ? "Pick an app to turn it on" : "") : sub));
    if (!off && (supports(a, 16) || supports(a, 32))) {
      ar.dataset.swipe = "";
      let x0, y0;
      ar.addEventListener("pointerdown", (e) => { x0 = e.clientX; y0 = e.clientY; });
      ar.addEventListener("pointerup", (e) => {
        const d = x0 == null ? null : swipeDir(e.clientX - x0, e.clientY - y0);
        x0 = null;
        if (d === "next" && supports(a, 32)) this._call("media_player", "media_next_track", { entity_id: p.entity });
        if (d === "prev" && supports(a, 16)) this._call("media_player", "media_previous_track", { entity_id: p.entity });
      });
    }
    top.append(ar, m);
    if (spk && this._compact && p.ma && !off && this._players.some((x) => x.ma && x.entity !== p.entity)) {
      const sb = ibtn("mdi:speaker-multiple", "Speakers", () => this._speakersSheet(p, sb)); sb.setAttribute("aria-haspopup", "dialog");
      top.append(sb);
    }
    t.append(top);
    const done = (ses ? this._sesProgress() : null) ?? progress(a, s?.state);
    if (done != null) {
      const bar = h("div", "bar"); bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", "Progress");
      const f = h("i"); f.style.width = `${done * 100}%`; if (ses) f.dataset.ses = ""; bar.append(f); t.append(bar);
    }
    const ctl = h("div", "ctl");
    if (!off) ctl.append(
      ibtn("mdi:skip-previous", "Previous", () => this._call("media_player", "media_previous_track", { entity_id: p.entity })),
      ibtn(s?.state === "playing" ? "mdi:pause" : "mdi:play", s?.state === "playing" ? "Pause" : "Play", () => this._call("media_player", "media_play_pause", { entity_id: p.entity }), "main"),
      ibtn("mdi:skip-next", "Next", () => this._call("media_player", "media_next_track", { entity_id: p.entity })),
    );
    if (!off && a.volume_level != null) ctl.append(...this._stepper(p, a, t));
    if (p.apps) top.append(this._power(p.entity, p.name, p.apps));
    if (spk && !this._compact && p.ma && !off && this._players.some((x) => x.ma && x.entity !== p.entity)) {
      const b = h("button", "chip", "Speakers ▾"); b.type = "button"; b.setAttribute("aria-haspopup", "dialog");
      b.addEventListener("click", () => this._speakersSheet(p, b));
      ctl.append(b);
    }
    t.append(ctl);
    if (p.apps) t.append(this._apps(p, a));
    if (p.receiver) t.append(this._receiver(p.receiver));
    if (spk && p.ma && !off && live(s) && this._api()) t.append(this._upNext(p, a));
    return t;
  }

  _level(p, a) { const v = this._vp?.[p.entity]; return v && Date.now() - v.t < 1500 ? v.v : a.volume_level; }

  _stepper(p, a, tile) {
    const can = supports(a, 4);
    const pct = h("span", "step", `${Math.round(a.volume_level * 100)}%`);
    pct.setAttribute("aria-live", "polite");
    const btn = (dir, name) => {
      const b = ibtn(dir > 0 ? "mdi:plus" : "mdi:minus", `${p.name} volume ${dir > 0 ? "up" : "down"}`, () => {
        if (b._held) { b._held = false; return; }
        if (!can) return this._call("media_player", dir > 0 ? "volume_up" : "volume_down", { entity_id: p.entity });
        const v = stepVolume(this._level(p, a), dir);
        (this._vp ||= {})[p.entity] = { v, t: Date.now() };
        pct.textContent = `${Math.round(v * 100)}%`;
        this._call("media_player", "volume_set", { entity_id: p.entity, volume_level: v });
      });
      if (can && tile) this._hold(b, (e) => this._volOverlay(p, a, tile, e.pointerId), 400);
      return b;
    };
    return [btn(-1), pct, btn(1)];
  }

  _volOverlay(p, a, tile, pid) {
    if (this._vol) return;
    let level = this._level(p, a), drag = true, moved = false, last = 0, timer;
    const fill = h("i"), track = h("div", "vtrack"), lab = h("b", "", "");
    track.append(fill);
    const ov = h("div", "vol"); ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", `${p.name} volume`);
    ov.append(h("span", "tile__label", p.name), track, lab);
    const show = () => { fill.style.height = `${level * 100}%`; lab.textContent = `${Math.round(level * 100)}%`; };
    const send = () => { last = Date.now(); this._call("media_player", "volume_set", { entity_id: p.entity, volume_level: level }); };
    const set = (e) => {
      const r = track.getBoundingClientRect();
      level = volFromY(e.clientY, r.top, r.height); show();
      clearTimeout(timer);
      if (Date.now() - last > 120) send(); else timer = setTimeout(send, 120);
    };
    const close = () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", key);
      ov.remove(); this._vol = null;
      if (this._pending) this._flush();
    };
    const out = (e) => { if (!e.composedPath().includes(ov)) close(); };
    const key = (e) => { if (e.key === "Escape") close(); };
    ov.addEventListener("pointerdown", (e) => { drag = true; moved = true; ov.setPointerCapture(e.pointerId); set(e); });
    ov.addEventListener("pointermove", (e) => { if (drag) { moved = true; set(e); } });
    ov.addEventListener("pointerup", () => { if (!drag) return; drag = false; if (moved) { send(); close(); } });
    ov.addEventListener("pointercancel", close);
    this._vol = ov;
    tile.append(ov);
    show();
    try { ov.setPointerCapture(pid); } catch (e) { drag = false; }
    document.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", key);
    ov.tabIndex = -1;
  }

  _apps(p, a) {
    const box = h("div", "apps");
    for (const app of p.apps) {
      const pend = this._pend?.e === p.entity && this._pend.source === app.source;
      const b = h("button", `app${a.source === app.source ? " on" : ""}${pend ? " pend" : ""}`); b.type = "button"; b.setAttribute("aria-label", app.source);
      if (pend) b.setAttribute("aria-busy", "true");
      b.style.setProperty("--brand", brandColor(app.source));
      if (app.image) { const i = h("img"); i.src = app.image; i.alt = ""; b.append(i); } else b.append(icon(app.icon || "mdi:application"));
      b.addEventListener("click", () => this._busy({ e: p.entity, source: app.source }, (say) => this._openApp(p.entity, app.source, say)));
      box.append(b);
    }
    return box;
  }

  _setPend(v) { this._pend = v; this._key = null; this.hass = this._hass; }

  async _busy(pend, fn) {
    if (this._pend) return this._toast(`Still opening ${this._pend.source}…`);
    const say = (text) => { this._setPend({ ...pend, text }); this._toast(this._config.mode === "resume" ? text : ""); clearTimeout(this._tt); };
    say("");
    let msg = "";
    try { msg = await fn(say); } catch (x) { msg = x?.message || String(x); }
    this._setPend(null);
    this._toast(msg || "");
  }

  async _openApp(e, src, say) {
    const st = () => this._hass.states[e];
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const call = (service, data) => this._hass.callService("media_player", service, { entity_id: e, ...data });
    if (["off", "unavailable"].includes(st()?.state)) {
      say("Turning on TV…");
      await call("turn_on");
      for (const t0 = Date.now(); st()?.state !== "on"; await sleep(500)) if (Date.now() - t0 > 20000) throw new Error("The TV did not turn on");
    }
    const source = typeof src === "function" ? src(st().attributes.source) : src;
    if (!source) return;
    say(`Opening ${source}…`);
    if (st().attributes.source === source) return;
    try { await call("select_source", { source }); } catch (x) { await sleep(2000); await call("select_source", { source }); }
    for (const t0 = Date.now(); st()?.attributes.source !== source; await sleep(500)) if (Date.now() - t0 > 10000) throw new Error(`The TV did not open ${source}`);
  }

  async _whenOn(e, ms, fn) {
    try {
      if (this._hass.states[e]?.state === "off") {
        await this._call("media_player", "turn_on", { entity_id: e });
        for (const t0 = Date.now(); this._hass.states[e]?.state !== "on"; await new Promise((r) => setTimeout(r, 500))) if (Date.now() - t0 > ms) throw new Error("did not turn on");
      }
      await fn();
    } catch (x) { this._toast(`Could not do that: ${x?.message || x}`); }
  }

  _power(e, name, apps, glyph = "mdi:power") {
    const on = this._s(e)?.state !== "off";
    const def = apps?.length && (apps.find((x) => x.default) || apps[0]).source;
    const wake = () => this._busy({ e, source: def }, (say) => this._openApp(e, (s) => (apps.some((x) => x.source === s && !x.console) ? null : def), say));
    return ibtn(glyph, `${name} power ${on ? "off" : "on"}`, () => (on || !apps?.length ? this._call("media_player", on ? "turn_off" : "turn_on", { entity_id: e }) : wake()), on ? "pw on" : "pw");
  }

  _lists(r, a) {
    const k = listsKey(r);
    try {
      if (a.source_list?.length || a.sound_mode_list?.length) localStorage.setItem(k, JSON.stringify({ source_list: a.source_list, sound_mode_list: a.sound_mode_list }));
      else return JSON.parse(localStorage.getItem(k)) || {};
    } catch (e) { /* storage unavailable */ }
    return a;
  }

  _receiver(r) {
    const s = this._s(r);
    const a = s?.attributes || {};
    const l = this._lists(r, a);
    const on = s?.state === "on";
    const box = h("div", "ctl rcv");
    box.append(this._power(r, "Receiver", undefined, "mdi:audio-video"));
    const call = (service, data) => this._whenOn(r, 15000, () => this._call("media_player", service, { entity_id: r, ...data }));
    if (l.source_list?.length) box.append(this._picker("Input", l.source_list, on ? a.source : "", (v) => call("select_source", { source: v })));
    if (l.sound_mode_list?.length) box.append(this._picker("Sound", l.sound_mode_list, on ? a.sound_mode : "", (v) => call("select_sound_mode", { sound_mode: v })));
    return box;
  }

  _picker(label, list, value, fn) {
    const b = h("button", "chip"); b.type = "button"; b.append(h("span", "", `${label} · ${value || "Off"} ▾`));
    b.setAttribute("aria-haspopup", "dialog");
    b.addEventListener("click", () => this._openSheet(label, list, value, fn, b));
    return b;
  }

  _shell(title, opener, cls = "") {
    if (this._sheetOpen) return null;
    this._sheetOpen = true;
    const bg = h("div", "sheet-bg"), panel = h("div", `sheet ${cls}`), sl = h("div", "sl"), sh = h("div", "sh");
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-label", typeof title === "string" ? title : "Search");
    sh.append(typeof title === "string" ? h("span", "tile__title", title) : title, ibtn("mdi:close", "Close", () => close()));
    panel.append(sh, sl);
    bg.append(panel);
    const key = (e) => { if (e.key === "Escape") close(); };
    const close = () => {
      window.removeEventListener("keydown", key);
      bg.remove(); this._sheetOpen = false; this._sheetNote = null; this._sheetRefresh = null; this._onPlayed = null; this._searchUpdate = null;
      if (this._pending) this._flush();
      opener?.isConnected && opener.focus();
    };
    bg.addEventListener("pointerdown", (e) => { if (e.target === bg) close(); });
    window.addEventListener("keydown", key);
    this.shadowRoot.append(bg);
    return { panel, sl, close };
  }

  _openSheet(title, list, value, fn, opener) {
    const sh = this._shell(title, opener);
    if (!sh) return;
    const { panel, sl, close } = sh;
    const items = list.map((x) => { const b = h("button", `si${x === value ? " on" : ""}`, x); b.type = "button"; if (x === value) b.setAttribute("aria-current", "true"); b.addEventListener("click", () => { close(); fn(x); }); return b; });
    sl.append(...items);
    if (list.length > 12) {
      sl.classList.add("az");
      const idx = letterIndex(list), letters = Object.keys(idx).sort(), az = h("div", "azs");
      az.setAttribute("aria-hidden", "true");
      az.append(...letters.map((c) => h("span", "", c)));
      const go = (e) => {
        const r = az.getBoundingClientRect();
        const c = letters[Math.min(letters.length - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * letters.length)))];
        sl.scrollTop = items[idx[c]].offsetTop - sl.offsetTop;
      };
      az.addEventListener("pointerdown", (e) => { az.setPointerCapture(e.pointerId); go(e); });
      az.addEventListener("pointermove", (e) => { if (az.hasPointerCapture(e.pointerId)) go(e); });
      panel.append(az);
    }
    (items.find((b) => b.classList.contains("on")) || items[0])?.focus();
  }

  _speakersSheet(p, opener) {
    const sh = this._shell("Speakers", opener);
    if (!sh) return;
    let last;
    const paint = () => {
      const members = this._s(p.entity)?.attributes?.group_members || [];
      const others = this._players.filter((x) => x.ma && x.entity !== p.entity);
      const key = JSON.stringify([members, others.map((x) => view(this._s(x.entity)))]);
      if (key === last) return;
      last = key;
      sh.sl.replaceChildren(...others.map((x) => {
        const xa = this._s(x.entity)?.attributes || {};
        const inG = members.includes(x.entity);
        const r = h("div", "srow");
        const g = h("button", `chip${inG ? " on" : ""}`, inG ? "Grouped" : "Group"); g.type = "button"; g.setAttribute("aria-pressed", inG); g.setAttribute("aria-label", `${x.name}, ${inG ? "in group, tap to remove" : "tap to add"}`);
        g.addEventListener("click", () => (inG ? this._call("media_player", "unjoin", { entity_id: x.entity }) : this._call("media_player", "join", { entity_id: p.entity, group_members: [x.entity] })));
        const mv = h("button", "chip", "Move here"); mv.type = "button"; mv.setAttribute("aria-label", `Move queue to ${x.name}`);
        mv.addEventListener("click", () => { sh.close(); this._call("music_assistant", "transfer_queue", { entity_id: x.entity, source_player: p.entity }); });
        r.append(h("b", "", x.name), g, mv);
        if (inG && xa.volume_level != null) { const vs = h("div", "ctl vs"); vs.append(...this._stepper(x, xa, null)); r.append(vs); }
        return r;
      }));
    };
    this._sheetRefresh = paint;
    paint();
    sh.sl.querySelector("button")?.focus();
  }

  _libHass() {
    if (!this._built) { this._built = true; this._buildLib(); }
    const t = this._tgt();
    if (t !== this._lastT) { this._lastT = t; this._paintLast(); this._searchUpdate?.(); }
  }

  _hdr(title, open, toggle) {
    const b = h("button", "hdr"); b.type = "button"; b.setAttribute("aria-expanded", open);
    b.append(h("span", "tile__title", title), icon(open ? "mdi:chevron-up" : "mdi:chevron-down"));
    b.addEventListener("click", toggle);
    return b;
  }

  _openPref() { return `media-card:open:${this._config.mode}`; }

  _buildLib() {
    this._hd = h("div");
    const bar = h("button", "sbar"); bar.type = "button"; bar.setAttribute("aria-haspopup", "dialog");
    bar.append(icon("mdi:magnify"), h("span", "", "Search music, radio, podcasts"));
    bar.addEventListener("click", () => this._openSearch(bar));
    this._lastRow = h("div");
    const tabs = h("div", "tabs"); tabs.setAttribute("role", "tablist");
    for (const [id, label] of TABS) {
      const b = h("button", "tab", label); b.type = "button"; b.dataset.id = id; b.setAttribute("role", "tab");
      b.addEventListener("click", () => { this._tab = id; this._showAll = false; this._fillLib(); });
      tabs.append(b);
    }
    this._tabs = tabs;
    this._body = h("div");
    this._full = h("div", "stack"); this._full.append(tabs, this._body);
    this._status = h("div", "note"); this._status.setAttribute("role", "status");
    const t = this._lt = h("div", "tile"); t.append(this._hd, bar, this._lastRow, this._full, this._status);
    this._wrap.replaceChildren(t);
    this._applyLib();
  }

  _applyLib() {
    const c = this._compact, open = teaserOpen(store.get(this._openPref()), c);
    this._lt.classList.toggle("cpt", !!c);
    this._hd.replaceChildren(c ? this._hdr("Play something", open, () => { store.set(this._openPref(), open ? "0" : "1"); this._applyLib(); }) : h("div", "tile__title", "Play something"));
    this._lastRow.hidden = !(c && !open);
    this._full.hidden = !open;
    if (open && !this._drilled) this._fillLib();
    if (c && !open) this._loadLast();
  }

  async _loadLast() {
    if (this._last === undefined) {
      try {
        const lists = await Promise.all(Object.keys(ICON).map(async (t) => (await this._cached(`recent:${t}`, async () => (await this._lib({ media_type: t, order_by: "last_played_desc", limit: 10 }))?.items || [])).map((x) => ({ ...x, media_type: x.media_type || t }))));
        this._last = pickLast(lists);
      } catch (e) { return; }
    }
    this._paintLast();
  }

  _paintLast() {
    const it = this._last;
    if (!this._lastRow) return;
    if (!it) return this._lastRow.replaceChildren();
    const sp = this._name(this._tgt()), mt = it.media_type, label = `Play ${it.name} on ${sp}`;
    const r = h("div", "tr"); r.style.borderTop = "0";
    const b = h("button", "rp"); b.type = "button"; b.setAttribute("aria-label", label);
    const m = h("div", "meta"); m.append(h("b", "", it.name), h("small", "", `Last played · ${sp}`));
    b.append(this._thumb(it, mt, "art sm"), m);
    b.addEventListener("click", () => this._playItem(it, mt));
    r.append(b, ibtn("mdi:play", label, () => this._playItem(it, mt)));
    this._lastRow.replaceChildren(r);
  }

  _libList(type, favorite, limit) {
    return this._cached(`lib:${type}:${favorite}:${limit}`, async () => ((await this._lib({ media_type: type, ...(favorite ? { favorite, order_by: "name" } : { order_by: "last_played_desc" }), limit }))?.items || []).map((x) => ({ ...x, media_type: x.media_type || type, ...(favorite ? { favorite } : {}) })));
  }

  async _merged(types, favorite, each, total) { return mergeRecent(await Promise.all(types.map((t) => this._libList(t, favorite, each))), total); }

  async _fillLib() {
    this._drilled = false;
    for (const b of this._tabs.children) { const on = b.dataset.id === this._tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); }
    const tab = this._tab, token = (this._tok = {});
    const stale = () => token !== this._tok;
    this._body.replaceChildren(h("div", "note", "Loading"));
    try {
      let sections;
      if (tab === "recent") sections = [[null, await this._merged(Object.keys(ICON), false, 10, 20)]];
      else if (tab === "fav") sections = [[null, await this._merged(searchTypesAll, true, 20, 40)]];
      else {
        const [fav, rec] = await Promise.all([this._libList(tab, true, 20), this._libList(tab, false, 20)]);
        sections = [["Favourites", fav], ["Recently played", rec.filter((x) => !fav.some((f) => f.uri === x.uri))]];
      }
      if (stale()) return;
      const total = sections.reduce((n, [, items]) => n + items.length, 0);
      let room = this._compact && !this._showAll ? TEASER : Infinity;
      const nodes = [];
      for (const [label, all] of sections) {
        const items = all.slice(0, room);
        room -= items.length;
        if (items.length) { if (label) nodes.push(h("div", "tile__label sec", label)); nodes.push(...(this._compact ? items.map((x) => this._row(x)) : [this._tiles(items, tab)])); }
      }
      if (!nodes.length) nodes.push(h("div", "note", "Nothing here yet"));
      if (this._compact && total > TEASER) {
        const more = h("button", "chip", this._showAll ? "Show fewer" : `Show all ${total}`); more.type = "button"; more.setAttribute("aria-expanded", !!this._showAll);
        more.addEventListener("click", () => { this._showAll = !this._showAll; this._fillLib(); });
        nodes.push(more);
      }
      this._body.replaceChildren(...nodes);
    } catch (e) {
      if (!stale()) this._body.replaceChildren(h("div", "note", `Could not load: ${e?.message || e}`));
    }
  }

  _api() { return !!this._hass.services?.rest_command?.ma_api; }
  async _ma(command, args) { return unwrap(await this._resp("rest_command", "ma_api", { command, args })); }
  _qid(e) { return this._cached(`qid:${e}`, async () => (await this._resp("music_assistant", "get_queue", {}, { entity_id: [e] }))?.[e]?.queue_id); }

  _closeMenu() { this._menuClose?.(); }

  async _playItem(it, mt, enqueue = "replace") {
    const target = this._tgt();
    const verb = { replace: "Playing", next: "Playing next", add: "Added to queue" }[enqueue];
    try {
      await this._hass.callService("music_assistant", "play_media", { entity_id: target, media_id: it.uri, media_type: mt, ...(enqueue === "replace" ? {} : { enqueue }) });
      for (const k of this._cache.keys()) if (k.startsWith("upnext:")) this._cache.delete(k);
      this._say(`${verb}: ${it.name} · ${this._name(target)}`);
      if (enqueue === "replace") this._onPlayed?.();
    } catch (e) { this._say(`Could not play: ${e?.message || e}`); }
  }

  _say(text) { this._status.textContent = text; if (this._sheetNote) this._sheetNote.textContent = text; }

  _openMenu(host, it, mt) {
    this._closeMenu();
    const m = h("div", "menu"); m.setAttribute("role", "menu");
    for (const [label, enq] of [["Play now", "replace"], ["Play next", "next"], ["Add to queue", "add"]]) {
      const b = h("button", "si", label); b.type = "button"; b.setAttribute("role", "menuitem");
      b.addEventListener("click", () => { this._closeMenu(); this._playItem(it, mt, enq); });
      m.append(b);
    }
    const out = (e) => { if (!e.composedPath().includes(m)) this._closeMenu(); };
    const key = (e) => { if (e.key === "Escape") this._closeMenu(); };
    this._menuClose = () => { document.removeEventListener("pointerdown", out, true); window.removeEventListener("keydown", key); m.remove(); this._menuClose = null; };
    host.append(m);
    if (m.getBoundingClientRect().left < this._wrap.getBoundingClientRect().left) { m.style.left = "4px"; m.style.right = "auto"; }
    document.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", key);
    m.firstChild.focus();
  }

  _more(host, it, mt) {
    const b = h("button", "mb"); b.type = "button"; b.setAttribute("aria-label", `More actions for ${it.name}`); b.setAttribute("aria-haspopup", "menu");
    b.append(icon("mdi:dots-vertical"));
    b.addEventListener("click", () => this._openMenu(host, it, mt));
    return b;
  }

  _img(u) { return /^(https?:|data:)/.test(u) ? u : this._hass.hassUrl(u); }

  _thumb(it, mt, cls = "art") {
    const a = h("div", cls);
    if (it.image) { const i = h("img"); i.src = this._img(it.image); i.alt = ""; i.loading = "lazy"; i.style.cssText = "width:100%;height:100%;object-fit:cover"; a.append(i); } else a.append(icon(ICON[mt] || "mdi:music"));
    return a;
  }

  _tile(it, tab, drillTo) {
    const mt = it.media_type || tab;
    const w = h("div", "tw");
    const b = h("button", "t"); b.type = "button";
    b.append(this._thumb(it, mt), h("span", "", it.name));
    const drill = this._api() && DETAIL[mt] && detailArgs(it.uri);
    b.setAttribute("aria-label", `${drill ? "Open" : "Play"} ${it.name}`);
    b.addEventListener("click", () => { if (b._held) { b._held = false; return; } if (drill) (drillTo || ((x, t) => this._detail(x, t)))(it, mt); else this._playItem(it, mt); });
    this._hold(b, () => this._openMenu(w, it, mt));
    w.append(b, this._more(w, it, mt));
    return w;
  }

  _tiles(items, tab, drillTo) {
    const g = h("div", "grid");
    g.append(...items.map((it) => this._tile(it, tab, drillTo)));
    return g;
  }

  async _detail(it, mt, body = this._body, onBack = () => this._fillLib()) {
    if (body === this._body) this._drilled = true;
    const cfg = DETAIL[mt], args = detailArgs(it.uri), base = this._config.ma_base || "", tok = (this._tok = {});
    const back = ibtn("mdi:arrow-left", "Back", () => { this._closeMenu(); onBack(); });
    const all = h("button", "chip on", "Play all"); all.type = "button";
    all.addEventListener("click", () => this._playItem(it, mt));
    const t = h("div", "tile__title", it.name); t.style.cssText = "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
    const head = h("div", "head"); head.style.flexWrap = "nowrap"; head.append(back, t, all);
    const list = h("div"); list.append(h("div", "note", "Loading"));
    body.replaceChildren(head, list);
    try {
      const [tracks, albums] = await Promise.all([
        this._cached(`d:${it.uri}`, async () => parseTracks(await this._ma(cfg.tracks[0], args), base, cfg.tracks[1])),
        cfg.albums ? this._cached(`da:${it.uri}`, async () => parseAlbums(await this._ma(cfg.albums, args), base)) : [],
      ]);
      if (tok !== this._tok) return;
      const out = [];
      if (albums.length) out.push(h("div", "tile__label sec", "Albums"), this._tiles(albums, "album", (a, t) => this._detail(a, t, body, () => this._detail(it, mt, body, onBack))));
      if (tracks.length) out.push(h("div", "tile__label sec", mt === "artist" ? "Top tracks" : mt === "podcast" ? "Episodes" : "Tracks"), ...tracks.map((x) => this._row(x)));
      list.replaceChildren(...(out.length ? out : [h("div", "note", "Nothing here")]));
    } catch (e) { if (tok === this._tok) list.replaceChildren(h("div", "note", `Could not load: ${e?.message || e}`)); }
  }

  _row(x, open = (it, mt) => this._detail(it, mt), sub) {
    const r = h("div", "tr");
    const b = h("button", "rp"); b.type = "button";
    const mt = x.media_type;
    const m = h("div", "meta"); m.append(h("b", "", x.name), h("small", "", sub || x.artist || itemSub(x, mt) || FILTERS.find((f) => f[2] === mt)?.[1] || ""));
    b.append(this._thumb(x, mt, "art sm"), m);
    const drill = this._api() && DETAIL[mt] && detailArgs(x.uri);
    b.setAttribute("aria-label", `${drill ? "Open" : "Play"} ${x.name}`);
    b.addEventListener("click", () => (drill ? open(x, mt) : this._playItem(x, mt)));
    const acts = h("div", "acts");
    for (const [name, label, enqueue] of [["mdi:play", "Play now", "replace"], ["mdi:playlist-play", "Play next", "next"], ["mdi:playlist-plus", "Add to queue", "add"]]) {
      const a = ibtn(name, `${label}: ${x.name}`, () => this._playItem(x, mt, enqueue)); a.title = label; acts.append(a);
    }
    r.append(b, acts);
    return r;
  }

  _upNext(p, a) {
    const box = h("div"); box.hidden = true;
    const base = this._config.ma_base || "";
    this._cached(`upnext:${p.entity}:${a.media_title}`, async () => {
      const qid = await this._qid(p.entity);
      const q = await this._ma("player_queues/get", { queue_id: qid });
      const items = await this._ma("player_queues/items", { queue_id: qid, limit: 200, offset: 0 });
      return { qid, list: upNextItems(items, q?.current_index ?? -1, base) };
    }).then(({ qid, list }) => {
      if (!list.length) return;
      box.hidden = false;
      const rows = h("div", "upn"); rows.setAttribute("aria-label", "Up next");
      rows.append(...list.map((x) => {
        const b = h("button", "un"); b.type = "button"; b.setAttribute("aria-label", `Play ${x.name} now`);
        const m = h("div", "meta"); m.append(h("b", "", x.name), h("small", "", x.artist));
        b.append(this._thumb(x, "track", "art sm"), m);
        b.addEventListener("click", () => this._ma("player_queues/play_index", { queue_id: qid, index: x.index }).catch((e) => this._toast(`Could not skip: ${e?.message || e}`)));
        return b;
      }));
      if (!this._compact) return box.append(rows);
      rows.hidden = !this._unOpen;
      const line = h("button", "hdr"); line.type = "button"; line.setAttribute("aria-expanded", !rows.hidden);
      const ch = icon(rows.hidden ? "mdi:chevron-right" : "mdi:chevron-down");
      line.append(h("span", "", `Up next: ${[list[0].name, list[0].artist].filter(Boolean).join(" · ")}`), ch);
      line.addEventListener("click", () => { this._unOpen = !this._unOpen; rows.hidden = !this._unOpen; line.setAttribute("aria-expanded", this._unOpen); ch.setAttribute("icon", this._unOpen ? "mdi:chevron-down" : "mdi:chevron-right"); });
      box.append(line, rows);
    }).catch(() => {});
    return box;
  }

  _openSearch(opener) {
    const who = h("button", "chip"); who.type = "button"; who.setAttribute("aria-expanded", "false");
    const sh = this._shell(who, opener, "full");
    if (!sh) return;
    this._onPlayed = sh.close;
    const spk = h("div", "chips"); spk.hidden = true;
    for (const p of this._players.filter((x) => x.ma)) {
      const c = this._chip(p, "chip", p.name, () => { this._pick(p.entity); spk.hidden = true; who.setAttribute("aria-expanded", "false"); });
      c.dataset.e = p.entity;
      spk.append(c);
    }
    const paintWho = () => {
      who.textContent = `Playing on ${this._name(this._tgt())} ▾`;
      for (const c of spk.children) { const on = c.dataset.e === this._tgt(); c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); }
    };
    who.addEventListener("click", () => { spk.hidden = !spk.hidden; who.setAttribute("aria-expanded", !spk.hidden); });
    this._searchUpdate = paintWho;
    const q = h("input"); q.type = "search"; q.placeholder = "Search music, radio, podcasts"; q.setAttribute("aria-label", "Search");
    const tabs = h("div", "tabs"); tabs.setAttribute("role", "tablist");
    const ctrls = h("div", "stack"), res = h("div", "res"), note = h("div", "note"); note.setAttribute("role", "status");
    this._sheetNote = note;
    let tab = "recent", fav = false, order = "last_played_desc", albumType = "", limit = 50, shown, seq = 0, timer, recents = [];
    try { const r = JSON.parse(store.get(SEARCHES)); if (Array.isArray(r)) recents = r; } catch (e) { /* none yet */ }
    const select = (label, onChange) => { const s = h("select"); s.setAttribute("aria-label", label); s.addEventListener("change", () => { onChange(s.value); run(); }); return s; };
    const options = (s, list, value) => { s.replaceChildren(...list.map(([v, l]) => { const o = h("option", "", l); o.value = v; return o; })); s.value = value; };
    const sort = select("Sort", (v) => (order = v)), kind = select("Album type", (v) => (albumType = v));
    const sorts = h("div", "sorts"); sorts.append(sort, kind);
    const paint = () => {
      for (const c of tabs.children) { const on = c.dataset.f === tab; c.classList.toggle("on", on); c.setAttribute("aria-selected", on); }
      fc.classList.toggle("on", fav); fc.setAttribute("aria-pressed", fav); fc.firstChild.setAttribute("icon", fav ? "mdi:star" : "mdi:star-outline");
      const list = sortsFor(tab);
      if (!list.some(([v]) => v === order)) order = "last_played_desc";
      options(sort, list, order);
      options(kind, ALBUM_TYPES, albumType);
      sorts.hidden = tab === "recent" || !!q.value.trim();
      kind.hidden = tab !== "album";
    };
    for (const [id, label] of SEARCH_TABS) {
      const c = h("button", "chip f", label); c.type = "button"; c.dataset.f = id; c.setAttribute("role", "tab");
      c.addEventListener("click", () => { tab = id; run(); });
      tabs.append(c);
    }
    const fc = ibtn("mdi:star-outline", "Favourites", () => { fav = !fav; run(); }, "pw");
    const row = (it) => this._row(it, (x, mt) => { const at = res.scrollTop; ++seq; clearTimeout(timer); ctrls.hidden = true; this._detail(x, mt, res, () => { ctrls.hidden = false; run(at); }); },
      [itemSub(it, it.media_type), tab === "recent" ? FILTERS.find((f) => f[0] === it.media_type)?.[1] : ""].filter(Boolean).join(" · "));
    const run = async (back) => {
      paint();
      const mine = ++seq, term = q.value.trim(), type = searchTypes(tab);
      const view = JSON.stringify([tab, fav, order, albumType, term]);
      const at = back ?? (view === shown ? res.scrollTop : 0);
      if (view !== shown) limit = 50;
      shown = view;
      const show = (...n) => { if (mine === seq) { res.replaceChildren(...n); res.scrollTop = at; } };
      const list = (items, empty) => (items.length ? items.map(row) : [h("div", "note", empty)]);
      if (!at) show(h("div", "note", "Loading"));
      try {
        if (term) {
          let items = parseSearch(await this._cached(`s:${tab}:${term}`, () => this._resp("music_assistant", "search", { config_entry_id: this._config.ma_entry, name: term, ...(type ? { media_type: [type] } : {}), limit: 20 })));
          if (fav) items = favOnly(items);
          if (mine !== seq) return;
          if (items.length) { recents = pushRecent(recents, term); store.set(SEARCHES, JSON.stringify(recents)); }
          return show(...list(items, "No matches"));
        }
        if (type) {
          const query = libQuery(type, { order, fav, albumType, limit });
          const load = async () => ((await this._lib(query))?.items || []).map((x) => ({ ...x, media_type: x.media_type || type, ...(fav ? { favorite: true } : {}) }));
          const items = await (query.order_by === "random" ? load() : this._cached(`q:${JSON.stringify(query)}`, load));
          const more = h("button", "chip", "Show more"); more.type = "button";
          more.addEventListener("click", () => { limit += 50; run(); });
          return show(...list(items, "Nothing here yet"), ...(items.length >= limit && query.order_by !== "random" ? [more] : []));
        }
        const nodes = [];
        if (recents.length) {
          const rc = h("div", "chips"); rc.setAttribute("aria-label", "Recent searches");
          for (const t of recents) { const b = h("button", "chip", t); b.type = "button"; b.addEventListener("click", () => { q.value = t; run(); }); rc.append(b); }
          nodes.push(h("div", "tile__label sec", "Recent searches"), rc);
        }
        const items = await this._merged(fav ? searchTypesAll : Object.keys(ICON), fav, 20, 40);
        nodes.push(h("div", "tile__label sec", fav ? "Favourites" : "Recently played"), ...list(items, "Nothing here yet"));
        show(...nodes);
      } catch (e) { show(h("div", "note", `Could not load: ${e?.message || e}`)); }
    };
    q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 300); });
    q.style.cssText = "flex:1;min-width:0;width:auto";
    const qrow = h("div", "srch"); qrow.append(q, fc);
    ctrls.append(qrow, tabs, sorts);
    sh.sl.append(spk, ctrls, note, res);
    paintWho(); run();
    q.focus();
  }

  _renderResume() {
    const items = mergeResume(this._config.sources.map(resumeSource).map((s) => ({ ...s, items: this._hass.states[s.entity]?.attributes?.items || [] })));
    const c = this._compact, open = teaserOpen(store.get(this._openPref()), c);
    const key = JSON.stringify([items, c, open, this._pend?.id]);
    if (key === this._key) return;
    this._key = key;
    const t = h("div", `tile${c ? " cpt" : ""}`);
    const title = "Continue watching";
    t.append(c ? this._hdr(`${title} · ${items.length}`, open, () => { store.set(this._openPref(), open ? "0" : "1"); this._renderResume(); }) : h("div", "tile__title", title));
    if (!items.length) { t.append(h("div", "note", "Nothing in progress")); this._wrap.replaceChildren(t); return; }
    const go = (it) => this._busy({ e: this._config.tv, source: it.app, id: it.id }, (say) => this._resume(it, say));
    const pendCls = (it) => (this._pend?.id === it.id ? " pend" : "");
    const label = (it) => `Resume ${it.series || it.name} ${it.episode || ""}, ${it.pct || 0}%`;
    const poster = (it, cls) => {
      const a = h("div", cls);
      const i = h("img"); i.src = it.image; i.alt = ""; i.loading = "lazy"; i.style.cssText = "width:100%;height:100%;object-fit:cover";
      i.addEventListener("error", () => a.replaceChildren(icon("mdi:movie")));
      a.append(i);
      return a;
    };
    const bar = (it) => { const b = h("div", "bar"); const f = h("i"); f.style.width = `${it.pct || 0}%`; b.append(f); return b; };
    if (c && !open) {
      const it = items[0];
      const r = h("div", "tr"); r.style.borderTop = "0";
      const b = h("button", `rp${pendCls(it)}`); b.type = "button"; if (pendCls(it)) b.setAttribute("aria-busy", "true"); b.setAttribute("aria-label", label(it));
      const m = h("div", "meta"); m.append(h("b", "", it.series || it.name), h("small", "", [it.episode, `${it.pct || 0}%`].filter(Boolean).join(" · ")), bar(it));
      b.append(poster(it, "art po"), m);
      b.addEventListener("click", () => go(it));
      r.append(b, ibtn("mdi:play", label(it), () => go(it)));
      t.append(r);
    } else {
      const g = h("div", "posters");
      for (const it of items) {
        const b = h("button", `p${pendCls(it)}`); b.type = "button"; if (pendCls(it)) b.setAttribute("aria-busy", "true");
        b.append(poster(it, "art"), bar(it), h("b", "", it.series || it.name), h("small", "", it.episode ? `${it.episode} · ${it.name}` : ""));
        b.setAttribute("aria-label", label(it));
        b.addEventListener("click", () => go(it));
        g.append(b);
      }
      t.append(g);
    }
    this._wrap.replaceChildren(t);
  }

  async _resume(it, say) {
    const tv = this._config.tv, dev = this._config.device;
    const rc = (svc, data) => this._resp("rest_command", `${it.server}_${svc}`, data).then(unwrap);
    const sessions = () => rc("sessions", {});
    if (!isId(it.id) || !isId(it.user)) throw new Error("Could not read the saved position");
    const warm = this._s(tv)?.state === "on" && this._s(tv).attributes.source === it.app;
    const base = warm ? 0 : Date.parse(pickSession(await sessions().catch(() => null), it.client, dev)?.LastActivityDate) || 0;
    await this._openApp(tv, it.app, say);
    let ses = null;
    for (let n = 0; n < 13 && !ses; n++) {
      if (n) await new Promise((r) => setTimeout(r, 2000));
      ses = pickSession(await sessions().catch(() => null), it.client, dev, base);
    }
    if (!ses || !isId(ses.Id)) throw new Error(`Could not reach ${it.app} on the TV`);
    const d = await rc("item", { user: it.user, item: it.id }).catch(() => null);
    const ticks = d?.UserData?.PlaybackPositionTicks;
    if (!Number.isInteger(ticks)) throw new Error("Could not read the saved position");
    try { await this._resp("rest_command", `${it.server}_play`, { session: ses.Id, item: it.id, ticks }); } catch (x) { throw new Error("The TV did not accept play"); }
    return `Resuming ${it.series || it.name} on TV`;
  }

  _upcomingTick() {
    const flag = this._config.active;
    if (flag && this._s(flag)?.state !== "on") {
      if (this._off) return;
      this._off = true;
      this._upAt = 0;
      const t = h("div", "tile");
      t.append(h("div", "tile__title", "Upcoming"), h("div", "note", "Inactive"));
      this._wrap.replaceChildren(t);
      return;
    }
    this._off = false;
    const tz = this._hass.config.time_zone, day = ymdIn(new Date(), tz);
    if (this._upDay === day && Date.now() - this._upAt < 30 * 60 * 1000) return;
    this._upDay = day;
    this._upAt = Date.now();
    this._renderUpcoming(tz, day);
  }

  async _renderUpcoming(tz, day) {
    const head = h("div", "tile__title", "Upcoming");
    const t = h("div", "tile");
    if (!this._wrap.firstChild) { t.append(head, h("div", "note", "Loading")); this._wrap.replaceChildren(t); }
    try {
      const from = startMs(day, tz);
      const r = await this._cached(`upcoming:${day}`, () => this._resp("calendar", "get_events", { start_date_time: new Date(from).toISOString(), end_date_time: new Date(from + 14 * 864e5).toISOString() }, { entity_id: this._config.calendars }));
      const ev = mergeEvents(r, 5, tz);
      t.replaceChildren(head, ...(ev.length ? ev.map((e) => this._event(e, tz, day)) : [h("div", "note", "Nothing in the next 14 days")]));
    } catch (e) { this._upAt = 0; t.replaceChildren(head, h("div", "note", `Could not load: ${e?.message || e}`)); }
    this._wrap.replaceChildren(t);
  }

  _event(e, tz, today) {
    const allDay = !e.start.includes("T"), d = new Date(e.ms);
    const ymd = allDay ? e.start : ymdIn(d, tz);
    const label = ymd === today ? "Today" : ymd === ymdIn(new Date(startMs(today, tz) + 36 * 36e5), tz) ? "Tomorrow" : dayIn(d, tz, { weekday: "short", day: "numeric", month: "short" });
    const row = h("div", "ev");
    const what = h("span", "what"); what.append(icon(CAL_ICON[e.calendar.split(".")[1]] || "mdi:calendar"), document.createTextNode(e.summary));
    row.append(h("span", "when", allDay ? label : `${label} ${clock(d, tz)}`), what);
    return row;
  }
}

if (!customElements.get("media-card")) {
  customElements.define("media-card", MediaCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "media-card", name: "Media", description: "Now playing, library, and upcoming releases." });
}
