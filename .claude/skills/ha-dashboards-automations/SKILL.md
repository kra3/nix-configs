---
name: ha-dashboards-automations
description: Use when building or changing Home Assistant dashboards, cards, room tiles, automations, blueprints, packages or template sensors on sutala, or debugging HA, Frigate, Alarmo, Zigbee or Music Assistant behaviour.
---

# Home Assistant on sutala

HA config is declarative in this repo (rules for worktrees, PRs, commits and secrets are in CLAUDE.md). Every change is verified before and after deploy, and every dashboard answers a question a person actually has.

Where home-assistant-best-practices says to use the UI, config flows, the API or a reload, this skill wins: config lives as YAML in this repo, deployed by Nix.

## Read before working

| Task | Read |
|---|---|
| Any dashboard, card, tile, colour, layout or wording | [design-system.md](design-system.md) |
| Automations, blueprints, packages, helpers, lighting | [automations.md](automations.md) |
| Validating a change, checking it live, debugging | [verify-debug.md](verify-debug.md) |
| Frigate, Alarmo, sensors, cameras, Music Assistant, TV | [domain-facts.md](domain-facts.md) |

## Where things are
- Config: `modules/services/home-automation/home-assistant/ha-config/` (`configuration.yaml`, `lovelace.yaml`, `dashboards/`, `automations/`, `packages/`, `blueprints/automation/local/`, `custom_templates/`, `www/`, `www/ds/`). Container: `modules/containers/home-auto/home-assistant/container.nix`. Z2M devices, Alarmo and the entity registry exist only in HA state.
- From sutala: HA :8123, Prometheus :9090, Loki :3100 (addresses in `docs/INVENTORY.md`, `modules/vars.nix`). API token: sops key `homeassistant.token`, read inside a scratchpad script; never print tokens or keys.
- Shell: zsh `noclobber` (`>|`), `cat` is `bat`, no local `python3`/`yq` (use the HA container's Python); put quote-heavy or compound git commands in a script file or run them from the worktree.

## How to work
- Show a short design (ASCII grid for layouts) and wait for a yes; then build without re-asking. Never merge or drop cards unless asked.
- Find the cause and the real goal behind a request; name second-order effects (a fallback fighting the primary, a reset wiping a mood); check what a device control really does before exposing it; offer 2–3 options with a recommendation only when a real choice exists.
- Reuse before building; apply an improvement to sibling tabs too.
- Evidence over assertion: cite states, history and logs; say what is not verified live. Report adjacent breakage separately.
- Bundle follow-ups into the open PR; check it is not merged before pushing.
- After a deploy, tell the user: restart HA if a package, secret or template changed; hard-refresh and reset the Companion cache after card or dashboard changes.
