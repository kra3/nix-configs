# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Before debugging anything on a host**, read [`docs/INVENTORY.md`](docs/INVENTORY.md) — per-host role/hardware/network/services with which nix file defines each, plus the logs/metrics-to-Grafana pipeline. For network topology, ports, and firewall rules specifically, see [`docs/network-diagram.md`](docs/network-diagram.md).

## Workflow Rules

- **Never commit directly to `main`.** Always work in a git worktree + branch, open a PR, wait for green CI, then merge — see "Commits & PRs" below for why.
- **Fixes belong in the declarative config, not on the live host.** Every change ships as a Nix (or repo config file) edit — never a manual command run against a host's live state. If a manual step genuinely seems necessary, stop and ask instead of doing it.
- **Verify empirically before asserting.** Re-query Loki/Prometheus/systemd or the live host and cite the actual output. Never say something is "verified," "fixed," or "deployed" without pasting the evidence. A fix PR states the Loki/Prometheus/HA-history query that shows it worked (and one that would show a regression), and you run it once the change is deployed (nightly upgrade) and report the result.

## Common Commands

Enter the devShell first for access to `age`, `just`, `nixos-rebuild`, `sops`, `ssh-to-age`:
```sh
nix develop
```

All task commands use `just`:
```sh
just fmt                              # Format all Nix files (treefmt / nix fmt)
just check                            # Validate flake (nix flake check)
just update                           # Update flake.lock inputs
just build [host]                     # Build host config (default: sutala)
just switch [host]                    # Apply config here; a host other than this machine goes via switch-remote (built here, SSH alias = host name)
just switch-remote [host] [target]    # Apply via SSH with sudo
just sops-edit [file]                 # Edit an encrypted secrets file
```

Run `nix flake check` as the primary validation before committing.

**Home Assistant config changes** (`modules/containers/home-auto/home-assistant/ha-config/`): `just build sutala` only validates that the files wire into the Nix/podman config correctly — it does NOT know Home Assistant's own YAML schemas (e.g. service/action `data` vs `target` fields). A schema-invalid automation builds and deploys fine, then gets silently auto-disabled at HA startup. Validate against HA's real schema before opening a PR, using a throwaway container against the live data dir (read-only, doesn't touch the running service):
```sh
podman run --rm \
  -v /srv/appdata/home-auto/home-assistant/data:/config:ro \
  -v <repo>/.../ha-config/configuration.yaml:/config/configuration.yaml:ro \
  -v <repo>/.../ha-config/automations:/config/automations:ro \
  # ...same read-only mounts as container.nix for lovelace/dashboards/packages/blueprints/scripts/scenes...
  -v /run/secrets/rendered/home-assistant/secrets.yaml:/config/secrets.yaml:ro \
  $(nix eval --json <repo>#nixosConfigurations.sutala.config.virtualisation.quadlet.containers.home-assistant.containerConfig.volumes \
    | jq -r '.[] | select(test("^/nix/store/.*:/config/custom_components/")) | "-v \(.)"') \
  --entrypoint python3 ghcr.io/home-assistant/home-assistant:<tag matching container.nix> \
  -m homeassistant --script check_config --config /config
```
The `nix eval` line mounts the Nix-pinned HACS integrations (`custom_components`), which the data dir doesn't hold; without it every package using one fails with "Integration '<name>' not found". A "could not be validated and has been disabled", "Failed config" or "Incorrect config" line means a real bug; clean output means it's safe to deploy.

## Architecture

### Hosts
- **`hosts/sutala/`** — NixOS x86_64-linux home server (192.168.1.10, LAN if `enp2s0`). Media, home-automation, DNS, monitoring, surveillance. Disk layout via `disko.nix`; deployed via `just switch sutala` (or `switch-remote` from elsewhere).
- **`hosts/mac-work/`** — nix-darwin aarch64-darwin laptop, single `default.nix` (no separate `darwin-configuration.nix`). Home Manager user `akarunagath`, imports `modules/home/work.nix`.
- **`hosts/surasa/`** — NixOS aarch64-linux Raspberry Pi 3B+, wifi-only, secondary DNS resolver (AdGuard Home + Unbound) + Sendspin player. Cross-built from sutala via `boot.binfmt.emulatedSystems`, not natively; deployed via `just switch-remote surasa <target>` (its weak CPU can't reliably build its own closure — always build on sutala).
  Journald is volatile on purpose (SD-card wear) — never make it persistent. Host-wide changes (DNS allowlists etc.) usually apply to both sutala and surasa.

### Module Layout
This repo follows the **dendritic pattern**: every `.nix` file under `modules/` is itself a flake-parts module that self-registers into a flat registry — `flake.nixosModules.<name>` / `flake.darwinModules.<name>` / `flake.homeManagerModules.<name>` / `flake.lib.<name>` / `flake.overlays.<name>` — rather than being pulled in via a hand-maintained `imports` list. `flake.nix` walks the whole tree with a single `(inputs.import-tree ./modules).imports` call; nothing under `modules/` is referenced from `flake.nix` by literal path. **Exception:** `modules/flake-lib.nix`, `modules/flake-darwin-modules.nix`, and `modules/flake-home-manager-modules.nix` declare the `flake.lib` / `flake.darwinModules` / `flake.homeManagerModules` registries themselves (the latter two also carry the `apply` wrapper that stamps `_class`/`_file`) — they don't register as entries in one. (`flake.nixosModules` is flake-parts' own built-in registry, not something this repo declares.)

**Naming rule (load-bearing — follow exactly when adding a file):** a module's registered name is flat — its path relative to `modules/`, with `/` replaced by `-` and `.nix` stripped, no special-casing of `default.nix`. E.g. `modules/services/system/nix-allow-unfree.nix` → `flake.nixosModules.services-system-nix-allow-unfree`; `modules/home/git/delta.nix` → `flake.homeManagerModules.home-git-delta`. **Exception:** `flake.lib` and `flake.overlays` name relative to their *own* directory instead (to avoid stuttering, since the registry name already equals the directory name) — `modules/lib/container/definition.nix` → `flake.lib.container-definition`, not `flake.lib.lib-container-definition`.

Hosts, containers, and home-manager configs consume registered modules **by name only**, never by literal path — `flakeModules.nixos.<name>` / `flakeModules.darwin.<name>` / `flakeModules.homeManager.<name>` (and `flakeLib.<name>` for lib helpers), threaded in via `specialArgs` (top-level host), `containers.<name>.specialArgs` (podman/nspawn containers — never inherited automatically from the host, must be explicitly re-threaded), or `home-manager.extraSpecialArgs`.

- **`modules/home/`** — Home Manager dotfiles shared across hosts (git, vim, tmux, fzf, zoxide, sesh, gh, claude-code, mcp-nixos, etc.), as flat leaf modules. `modules/home/profiles/` aggregates these into purpose-based bundles registered as `flake.homeManagerModules.home-profiles-<name>`: `core`, `ai`, `dev`, `shell`, `browsers`, `terminal`, and `wm/default.nix` (which itself aggregates `wm/niri.nix` + `wm/desktop-session.nix`); hosts/users now import profiles instead of (only) individual leaves. Each host also sets Catppuccin/`home.stateVersion` itself (`hosts/sutala/home.nix`, `hosts/mac-work/default.nix`). `work.nix` (git `~/.gitconfig.work` include, ripgrep credential-file exclusions) is opt-in per host.
- **`modules/profiles/`** — Purpose-based bundles of NixOS modules, registered `flake.nixosModules.profiles-<path>` (e.g. `profiles-media-video-server`); hosts import profiles rather than individual service/container modules. Roles in the path: `server` (runs it), `acquire` (feeds a server), `player`, `agent`, `primary`/`secondary`, `shared` (a stack's network/storage), plus capability names (`voice`, `notify`, `extras`, `hub`). A profile may carry config that belongs to it (its postgres db, firewall forward rules, NAT port forwards); host-specific values stay in the host. **Dedup `key` rule:** a module imported by more than one profile must return `key = "<registered name>";` (see `profiles/media/shared.nix`), because registry modules are otherwise merged twice. **Presence-check rule:** there is no `vars.localMedia`; importing the profile is the switch, and consumers test presence (`config.virtualisation.quadlet.containers ? radarr`; for container-internal reads `config.containers.media-play.config.services.declarative-jellyfin.enable or false` — the `or false` keeps hosts without that container evaluating). Profile table and known limitations: [`modules/profiles/README.md`](modules/profiles/README.md).
- **`modules/services/`** — NixOS system services, one subdir per concern: `proxy/` (nginx), `dns/` (AdGuard Home + Unbound), `monitoring/` (Prometheus/Grafana/Loki), `infrastructure/` (ACME, OpenSSH, sops), `media/` (`servers/` = Jellyfin + Navidrome, formerly `players/`; plus acquisition, sendspin, pi-audio, ...), `discovery/` (Avahi), `surveillance/` (NVR + proxy), `virtualisation/` (Podman), `system/` (nix.conf, sysadmin, vim), plus `tailscale.nix`, `postgres.nix`, `redis.nix`, `mosquitto.nix`, `zigbee2mqtt.nix`, `niri/`.
- **`modules/hardware/`** — host-specific hardware support, registered flat, e.g. `modules/hardware/intel-igpu.nix` → `flake.nixosModules.hardware-intel-igpu`, consumed by `hosts/sutala/configuration.nix`.
- **`modules/containers/`** — Podman quadlet stacks, each with its own subnet in `vars.nix`: `life/` (actualbudget, ghostfolio, vaultwarden, wealthfolio), `media-mgmt/` (arr-stack: radarr/sonarr/lidarr/bazarr/prowlarr/sabnzbd/etc.), `home-auto/` (home-assistant, matter-server, music-assistant, otbr), plus `monitoring.nix` and `media-play.nix`. `life/` and `media-mgmt/` have no `default.nix` aggregator: each app file is imported by its profile (`profiles/finance/*`, `profiles/media/*`), with `network`/`storage` pulled in via `profiles-life-shared`/`profiles-media-shared`. Shared helpers in `common.nix`.
- **`modules/fail2ban.nix`** — intrusion prevention, registered flat as `flake.nixosModules.fail2ban` (no directory prefix, same shape as `vars`).
- **`modules/users/`** — User accounts (`kra3.nix` primary user, `root.nix`). Each user module embeds its own Home Manager config.
- **`modules/vars.nix`** — Single source of truth (deliberately kept at module root, not nested, since it's cross-cut by hosts/containers/services/infrastructure): LAN interface/CIDR, per-container-stack Podman subnets and host/local veth addresses, ACME email/domain. (No media feature flags: `vars.localMedia` was removed in favour of profile presence.)
- **`modules/overlays/`** — Custom nixpkgs patches (intel-media-sdk C++17 fix for iGPU), wired in via `flake.self.overlays.default`.
- **`modules/lib/`** — Helper functions: `container/` (quadlet definition), `deployment/` (hardening).

**Not every registered module is host-agnostic.** The registry's flatness doesn't imply interchangeability — some entries are written for one specific host or container's own evaluation and would misbehave if imported elsewhere. E.g. `containers-common` sets container-specific defaults (`mkForce`, a pinned `stateVersion`); `users-kra3` embeds a sutala-specific path (`hosts/sutala/home.nix`). Check what a module actually assumes before reusing it on a different host.

**A shared name prefix does not imply an import relationship.** Flat names can look like a parent/children hierarchy that doesn't exist — e.g. `containers-home-auto` and `containers-home-auto-home-assistant-default` share a prefix but are independent siblings in `hosts/sutala/configuration.nix`'s own import list; the former's container config does not import the latter. Treat a shared prefix as naming convention only, never as evidence of an import relationship.

### Key Patterns
- **flake-parts:** `flake.nix` uses flake-parts for output composition. New outputs go under the `flake` section; system-specific config under `perSystem`.
- **Dendritic self-registration:** every `modules/**/*.nix` file registers itself into a flat flake-parts registry (see Module Layout above) instead of being named in a host's `imports` list by literal path — adding a new module is "create the file," not "create the file and also wire it in three places."
- **User-land vs system:** User packages and dotfiles live in `modules/home/` (imported per-user via `modules/users/*.nix`); system packages go in `environment.systemPackages` in host or service modules.
- **Secrets:** sops-nix with age encryption. Host SSH keys are the recipients (see `.sops.yaml`). Use nested keys (e.g. `users.kra3.password`, `cloudflare.acme.token`). Edit with `just sops-edit <file>`.
- **Containers:** Podman + quadlet-nix. Each stack has its own veth bridge subnet defined in `modules/vars.nix`.
- **Stable + unstable:** Both `nixpkgs` (`nixos-26.05`) and `nixpkgs-unstable` are inputs; unstable packages are accessible via the overlay or `pkgs.unstable`.
- **Theming:** Catppuccin Mocha applied via the home-manager catppuccin module, set per-host (`hosts/sutala/home.nix`, `hosts/mac-work/default.nix`).

## Coding Style
- 2-space indentation, trailing commas in multi-line lists/attrsets, one attribute per line for large sets.
- Lowercase names with hyphens or underscores (e.g. `hardware-configuration.nix`).
- Run `just fmt` before committing.

## Commits & PRs
- Short imperative commit messages scoped to one host or module (e.g. `Add laptop NixOS profile`).
- PRs: describe what changed, list commands run (e.g. `nix flake check`), call out affected hosts.
- `main` is protected (PRs + required checks) and is what `sutala`'s nightly auto-upgrade tracks directly — see the branch/PR rule under "Workflow Rules" above. Make the change in a git worktree so the primary checkout (which may be mid-use in another terminal, especially on `sutala`) is left untouched.
