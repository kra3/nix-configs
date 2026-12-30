{
  flake.homeManagerModules.home-omp =
    { inputs, pkgs, ... }:
    let
      omp = inputs.llm-agents.packages.${pkgs.stdenv.hostPlatform.system}.omp;
    in
    {
      # omp defaults to yolo (no prompts); a launch flag, unlike config.yml, also beats project config and profiles.
      home.packages = [
        (pkgs.symlinkJoin {
          name = "omp-always-ask";
          paths = [ omp ];
          nativeBuildInputs = [ pkgs.makeWrapper ];
          postBuild = "wrapProgram $out/bin/omp --add-flags --approval-mode=always-ask";
        })
      ];
    };
}
