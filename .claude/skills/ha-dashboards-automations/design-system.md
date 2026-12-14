# Dashboard design system

Paths are under `modules/services/home-automation/home-assistant/ha-config/`. Specs with the reasoning: `~/.claude/specs/nix-configs/*ha-bento*`, `*living-home*`, `*media*`.

## Intent
- For the household (two adults plus guests) on phones (Companion app) and desktop browsers. No wall tablet, kiosk or TV mode, no web fonts.
- A glance answers what matters now; a tap drills into detail without losing context. Start from the person (who, where, what do they want to know or do), never from an integration's capability list.
- **Home is the only situation-driven view**: floor plan under the real sky, one generated headline sentence of facts, and cards chosen by situation (time of day × who is home × who is looking). Other tabs are fixed deep dives.
- Nothing is dropped silently: a redesign maps every existing item to its new place or asks.

## Views
All views are `custom:command-centre` (rail + main + detail pane; ≥ 1280 px pane beside, 820–1279 overlay sheet, < 820 bottom sheet). Any card drills with `tap_action: fire-dom-event` + `cc_detail`; Esc, back, outside tap and close dismiss; focus moves in and back.

| View | Job |
|---|---|
| `home` | situation headline, floor plan, action row, situation cards, room tiles (phone) |
| `media` | Watch (TV, Continue watching) \| Listen (speakers, Play something) |
| `dash-energy` | price now, cost today/month, devices as one sorted dense list |
| `health-arun` / `health-anjali` | per-person, visible to that HA user only |
| `dash-lights` (subview) | mode switch, lights plan, room tiles with sliders, scenes |
| `dash-security` | status, cameras, locks, activity rows; no floor plan |
| `dash-climate` (subview) | hero, comfort floor plan (`layer: comfort`), comfort-glow rooms, house/outdoor, forecast |
| `dash-laundry` | hero, machines (living drum), care, recent runs |

Home situations, first match wins: guest, away-empty, away-occupied, arriving, leaving, night-waiting, waiting, home-morning/day/evening/night (`www/ds/situation.js`). The action row shows only actions that would do something now; anything bedtime-related follows `binary_sensor.bedtime_window` (30 min before the sleep schedule until it ends).

## Colour
Theme `themes/bento.yaml` (light + dark, both required). Use variables, never hex (except text over images):

| Meaning | Variable |
|---|---|
| action, selected, info | `--primary-color`, `--info-color` |
| good, armed | `--success-color` |
| needs attention | `--warning-color` |
| problem, not reporting | `--error-color` |
| on (lights) | `--state-light-active-color` |
| off, idle, unknown | `--state-inactive-color`, `--secondary-text-color` |

- Severity order: attention (amber) before problem (red). Same state, same colour on every tab; off is grey.
- Tints are computed: `color-mix(in srgb, var(--x) 14%, var(--card-background-color))`. On a tinted tile only the title takes the state colour; secondary text stays `--secondary-text-color` (contrast).
- Comfort: Cool/Cold info, Warm/Humid/Dry warning, Hot error, Comfortable no colour.
- Dataviz palette rules do not apply to these cards.

## Type, shape, motion
- System font stack. Scale (`--ds-*` in `www/ds/tokens.js`): label 12/600 uppercase, body 14, title 16/600, value 22/700 tabular, hero 32/700.
- Tiles radius 20, padding 16, gap 12 (8 below 820 px); chips are full pills; touch targets ≥ 44 px. Light mode soft shadow, dark mode 1 px divider border.
- Motion 150 ms state, 220 ms sheet, none under `prefers-reduced-motion`.
- Bento, not glass: varied tile sizes on a neutral page, one accent for what is live.
- Prefix custom CSS class names with the card name (`tv-hero-glow`, not `glow`); generic names clash across cards.

## Words
- Sentence case. Name a control by what it does and say its effect ("Lights follow the time of day"), state-specific when the state changes the meaning. Never a bare number: `Lights 15%`, `423 GB 16 %`, `+12 / 7d`, units on every value.
- Headline and hints are facts with a source entity, never invented.
- Errors say what failed in a sentence ("The TV did not open YouTube"); unknown/unavailable is shown as such; rough sensors say "approx.".

## Controls
- One control per decision. Hide an action that would do nothing now. Highlight the active choice; a visible "Auto"/"Hand back" returns control to automations.
- Anything that can cut power or lock someone out is read-only. Confirm only what is hard to undo (arm, disarm, bedtime, pausing automations), never routine toggles.
- A long catalogue is a searchable picker behind one button; everyday choices stay one tap away.
- Thresholds are editable helpers with a week of real readings behind the default. Prefer physically meaningful metrics (dew point, absolute humidity); drop numbers that tell nobody anything.
- Ask what a plug or switch powers when the repo does not say; never guess a name.

## Layout
- Design for 390, 820 and 1280 px; the PR states what each shows. Sections stack in file order, so file order is phone order: status, primary controls, large visuals, secondary content. Desktop placement comes from spans.
- `max_columns` is a ceiling; pick spans that tile with no holes at every column count. Inside a section, `grid_options.columns` counts out of 12; set `columns: full` on nested grids, chips, conditionals and tiles.
- Phone budget: a tab's primary blocks fit 390 × 844. No horizontal scroll. Long lists become a **teaser** on phone (one row + header button with `aria-expanded`, expand and collapse, remembered per card) based on card width < 600 px, not viewport (`isCompact`, `teaserOpen` in `www/ds/media.js`).
- Custom cards reflow with `repeat(auto-fit, minmax(min(100%, Npx), 1fr))`; no hover-only controls.

## Components (reuse first)
1. Built-in, mushroom and installed HACS cards via **streamline templates** (`dashboards/streamline_templates/`), blueprints, Jinja macros, YAML anchors. Parameterise instead of copying; extract on the second copy.
2. Existing custom cards, extended with backward-compatible options: `www/ds/*-card.js` (media, action-row, living-plan, situation-stack, area-room, glance-strip, attention-pills, cost-list, room-rows, tab-hero: one fact sentence + glow per tab, one `kind` per tab) and `www/*.js` (health-metric, status-row, download-control, security-status, home-hero, popup-tile, scene-picker, light-logic, laundry-machine). Read the source for options.
3. A new card only when nothing gives the UX (pending state, active highlight, read-only row, teaser, sheet):
   - `www/ds/<name>-card.js`, `mount(this, tokens, primitives, own)` from `tokens.js` / `primitives.js` / `dom.js` (`.tile`, `.tile__label|title|value|sub`, `.chip`, `.chip--tint`, `.row`, `.btn`; `formatValue`, `drillOr`, `rowButton`).
   - Logic in `www/ds/<name>.js` with `<name>.test.mjs` (node:test), like `media.js`.
   - A `lovelace.yaml` resource. `www/ds` is mounted as a directory; a root-level `www/*.js` file also needs a mount in `container.nix`.
   - Every `www` JS change bumps the one shared `?v=N` everywhere (`git grep -l '?v=OLD' | xargs sed -i 's/?v=OLD/?v=NEW/g'`); ha-lint fails on mixed versions.

## Patterns
- **Pending** (effect reports after ~1 s): tapped control gets `.pend` (pulsing 2 px `--primary-color` ring, static under reduced motion) and `aria-busy`; the words go in one place (the card's status line, else the `role=status` toast); ends on the target state or a timeout with an error sentence; one flow at a time ("Still opening X…"). Reference: `media-card.js` `_busy`, `_openApp`.
- **Sheets**: `role=dialog`, `aria-modal`, Esc and outside tap close.
- **localStorage** only for per-viewer conveniences, behind try/catch.

## Room tiles (Home and Lights)
```
(icon) Room name                               👤
       Lights 15%            (or "Lights off")
22.8° · 37% · 27 lx · Cool              [💡 TV Backlight]
```
- One template, `room_tile.yaml`; the Lights tab sets `slider: true`. `home_room_sensor.yaml` covers rooms without lights.
- One climate chip: temperature, humidity, lux, then `· Comfort` only when not Comfortable; chip colour from comfort.
- Top right: occupancy only. Extra lights: pills right-aligned, amber when on, tap toggles; also toggle tiles in `room_detail.yaml`.
- Mushroom per-chip styling uses `--chip-background|padding|border-radius`; `--mush-chip-*` only works at the chips-card host. A chips card fills a flex row only with `flex: 1 1 auto; min-width: 0`.
