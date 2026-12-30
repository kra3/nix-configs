{
  flake.homeManagerModules.home-pi =
    {
      config,
      inputs,
      lib,
      pkgs,
      ...
    }:
    let
      llm = inputs.llm-agents.packages.${pkgs.stdenv.hostPlatform.system};
      yaml = pkgs.formats.yaml { };

      rules = yaml.generate "pi-governance-rules.yaml" {
        roles.project_lead = {
          allowed_tools = [ "all" ];
          blocked_tools = [ ];
          allowed_paths = [ "**" ];
          blocked_paths = [ ];
          execution_mode = "supervised";
          human_approval.required_for = [
            "bash"
            "write"
          ];
          token_budget_daily = -1;
        };
      };
      governance = yaml.generate "pi-governance.yaml" {
        policy = {
          engine = "yaml";
          yaml.rules_file = "${rules}";
        };
        audit.sinks = [
          {
            type = "jsonl";
            path = "${config.home.homeDirectory}/.pi/agent/audit.jsonl";
          }
        ];
      };

      # --set: a repo's config or an unknown role would turn governance off.
      pi = pkgs.symlinkJoin {
        name = "pi-governed";
        paths = [ llm.pi ];
        nativeBuildInputs = [ pkgs.makeWrapper ];
        postBuild = ''
          wrapProgram $out/bin/pi \
            --suffix PATH : ${lib.makeBinPath [ pkgs.nodejs ]} \
            --set PI_GOV_GOVERNANCE_CONFIG ${governance} \
            --set PI_GOV_ROLE project_lead \
            --set PI_GOV_USER ${config.home.username} \
            --set-default PI_FFF_MULTIGREP 1 \
            --set-default PI_WEB_ACCESS_RETRIEVAL_ONLY 1
        '';
      };

      # Pinned exactly; pi installs them on first start.
      packages = map (p: "npm:${p}") [
        "@grwnd/pi-governance@3.1.1"
        "pi-herdr-subagents-lite@0.17.0"
        "pi-intercom@0.19.0"
        "pi-observational-memory@3.1.4"
        "pi-condense@2.19.1"
        "@ff-labs/pi-fff@0.12.1"
        "pi-hashline-edit@0.9.0"
        "pi-background-bash@1.1.0"
        "pi-web-access@0.49.0"
        "pi-hunk@2.5.0"
        "@wierdbytes/pi-autoname@0.1.2"
        "@lwlee2608/pi-output-style@0.1.1"
      ];

      # pi rewrites these files, so set our keys on switch; `packages` is ours entirely.
      merge = file: patch: ''
        f="${config.home.homeDirectory}/.pi/${file}"
        run mkdir -p "$(dirname "$f")"
        [ -s "$f" ] || run install -m 600 ${pkgs.writeText "empty.json" "{}"} "$f"
        if [ -z "''${DRY_RUN:-}" ] && merged=$(${lib.getExe pkgs.jq} --slurpfile p ${pkgs.writeText "pi-patch.json" (builtins.toJSON patch)} '. + $p[0]' "$f"); then
          (umask 077; printf '%s\n' "$merged" > "$f.tmp") && mv "$f.tmp" "$f"
        fi
      '';
    in
    {
      home.packages = [
        pi
        llm.hunk # pi-hunk
      ];

      home.activation.piSettings = lib.hm.dag.entryAfter [ "writeBoundary" ] (
        merge "agent/settings.json" { inherit packages; }
        + merge "web-search.json" { allowBrowserCookies = false; }
      );
    };
}
