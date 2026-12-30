{
  flake.homeManagerModules.home-omp =
    {
      inputs,
      lib,
      pkgs,
      ...
    }:
    let
      omp = inputs.llm-agents.packages.${pkgs.stdenv.hostPlatform.system}.omp;
      # A leading flag turns subcommands omp matches on argv[0] into prompts, so only sessions get it.
      wrapper = pkgs.writeShellScript "omp" ''
        case "''${1-}" in
          help|list|uninstall|marketplace|--license|agents|anonymize|auth|auth-broker|auth-gateway|bash|bench|browser-relay|cleanse|clip|collab|commit|completions|compress|config|debug|dry-balance|find|gallery|gc|git|grep|grievances|if-bench|images|install|join|login|models|mv|play|plugin|predict|ps|read|render|render-system|say|search|secrets|session|setup|sh|share|shell|size-bench|skill|spot|ssh|stats|stream|tiny-models|token|toks|ttsr|update|usage|wm-bench|worktree|zsh)
            exec ${lib.getExe omp} "$@" ;;
        esac
        exec ${lib.getExe omp} --approval-mode=always-ask "$@"
      '';
    in
    {
      # omp defaults to yolo. The flag beats configured modes, not per-tool `tools.approval` entries or subagents.
      home.packages = [
        (pkgs.symlinkJoin {
          name = "omp-always-ask";
          paths = [ omp ];
          postBuild = "ln -sf ${wrapper} $out/bin/omp";
        })
      ];
    };
}
