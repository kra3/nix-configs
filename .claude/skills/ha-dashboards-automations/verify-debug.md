# Verify and debug

## Before a PR
1. `nix fmt`; `nix build .#checks.x86_64-linux.ha-lint --no-link`; `node --test <ha-config>/www/ds/*.test.mjs`.
2. CLAUDE.md's `check_config` recipe plus read-only mounts for `custom_templates`, `scripts.yaml`, `lovelace.yaml`, `dashboards`, and its `nix eval` line for pinned `custom_components`. Expected noise: the TV automations' unknown device id. Anything else is a real bug.
3. Dashboards and service names are not validated by `check_config`: load old (`git show origin/main:...`) and new YAML with `yaml.safe_load` in the HA container's Python (replace `!include_dir_named` first) and prove untouched views are unchanged.
4. Jinja: post the template, macros inline, to `POST /api/template` against live states; cross-check the maths by hand.
5. Custom cards: headless Chromium (`--allow-file-access-from-files`, injected `hass.states` + `callService`, `--screenshot`) at 390, 820 and 1280 px, including pending and unavailable states.
6. Automations: trigger for real or read `last_triggered`, or say it was not verified.

## After deploy
- `systemctl show home-assistant.service -p ActiveEnterTimestamp`, the entity in `/api/states`, `last_triggered` after a real trigger. Restart HA when a package, secret or template file changed; hard-refresh and reset the Companion cache after card or dashboard changes.
- Live render in Chrome: the window can't go below ~550 px, so load the view in a 390 × 844 iframe on the HA origin (`document.body.innerHTML = '<iframe src="/dashboard-home/<view>" style="width:390px;height:844px">'`), measure with `getBoundingClientRect` through shadow roots, screenshot. Phone-only cards (room tiles) are visible only this way. Check `lovelace.config.streamline_templates` and the served `/local/...?v=N` to confirm what is deployed before judging a render.
- Report what was seen live and what was not.

## Debugging playbook
1. `/api/states` (with `jq`); for an automation also `last_triggered`.
2. History with an explicit window and the Authorization header (no header → `401`, default window 1 day). Check `recorder:` excludes first: no history does not mean unchanged.
3. Loki around the timestamp: HA `{systemd_unit="home-assistant.service"}`; Z2M and Frigate by text match on `{job=~".+"}` (`MQTT publish: topic 'zigbee2mqtt/<name>'` shows what a device last reported).
4. "Automation did nothing": check every condition against live state.
5. Separate layers: card, entity, integration, device. A sensor that never reported is a device or radio problem.
6. Confirm the fix is deployed (`origin/main`, service start time, entity set) before blaming a new cause.
7. Restart state: the container stop timeout is 60 s so restore state is written on shutdown; HA otherwise saves it every 15 min; alarm changes also call `homeassistant.save_persistent_states`.
