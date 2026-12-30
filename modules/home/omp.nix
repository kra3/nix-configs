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
    in
    {
      home.packages = [ omp ];

      # omp defaults to yolo (no prompts) and rewrites config.yml itself, so set the one key on switch.
      home.activation.ompApprovalMode = lib.hm.dag.entryAfter [ "writeBoundary" ] ''
        run ${lib.getExe omp} config set tools.approvalMode always-ask >/dev/null
      '';
    };
}
