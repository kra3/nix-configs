# Automations, blueprints, packages

## Ownership
- One owner per state or device; other files only react. Alarm state: `automations/alarm.yaml` (`alarm_` ids, kept running by manual mode's `keep_running`). Party/manual/nap modes: `modes.yaml`. TV and home-theater power: `tv.yaml`. Phone notifications: only `script.notify` (`to: all|home|[person ids]`, `critical`, `escalated`). Each outdoor switch: one automation with a restored timer. Scripts are tools that owners and dashboards call.
- Owners talk through events: `everyone_left` (after the 5-min departure confirm), `automations_resumed` (room lighting re-derives), `modes_ended` (catch-up for skipped bedtime steps). Never read another automation's internals (`automation.*` attributes); expose a helper or timer, as `hold_entity` does for darkness detection.
- `lint.py` (flake check `ha-lint`) enforces the mechanical part; run it before `check_config`.

## Shape
- An on/off pair for one thing is one automation with trigger ids and a `choose`. With id branches, `mode: restart` cancels a pending wait whenever another id fires: use `mode: parallel` when the other branches act instantly, or a timer.
- A wait over a minute is a `restore: true` timer plus a `timer.finished` trigger, never `delay`/`wait_template`; keep what the end step needs in a restored helper.
- A state trigger's `for:` does not fire retroactively after a restart: add a startup branch when state must be reconciled.
- A fallback acts only if the primary result is absent.
- A temporary override (alarm lights, manual mode) ends by handing back: fire `automations_resumed` so room lighting re-derives, revert only lights no automation manages. Never snapshot-restore or duplicate occupancy/sleep logic.
- Prefer a template sensor to an `input_boolean` plus hysteresis automation: templates recompute on startup.

## Gotchas
- Renaming an automation id: check `keep_running`, grep dashboards, `www` and packages for `automation.<old id>`; the old entity lingers as unavailable.
- Blueprint `trigger_variables` are invisible to actions: declare inputs used in actions or conditions under `variables` too.
- Template sensor entity ids derive from `name`, not `unique_id`. `input_number` with `initial` resets on every restart (seed once behind a marker helper); `input_boolean` and `input_select` restore.
- Trigger-template `this` is undefined in action `variables`; put stateful logic in a macro.

## Lighting stack
- `darkness-detection` follows `binary_sensor.gloomy_outside` (`packages/daylight.yaml`: windowed-room median lux against its 24 h peak, gloomy < 0.15, clear > 0.22, always gloomy after sunset); a room sensor adds only a per-room floor. `room-presence-lighting` turns lights on from the person sensor only; motion just holds them on.
- Adaptive Lighting overwrites colours within a minute unless `adaptive_lighting.set_manual_control` is set, and adapts an off→on to its own brightness even with `brightness_pct`: set manual first for a fixed level. Hand back by clearing it and `adaptive_lighting.apply` with `turn_on_lights: false`.
- Scene Presets: `scene_presets.apply_preset` with `preset_id` (UUID), `targets: {entity_id: [...]}`, `transition`; target bulbs, not a Hue group; images at `/assets/scene_presets/<id>.jpeg`.

## Household defaults
- New convenience features (e.g. Follow me) apply to both people and any client or app, and default to on.
- Never change existing playlists or other user data without asking.
