{
  flake.homeManagerModules.home-profiles-ai = { flakeModules, ... }: {
    imports = [
      flakeModules.homeManager.home-claude-code
      flakeModules.homeManager.home-omp
      flakeModules.homeManager.home-mcp-nixos
      flakeModules.homeManager.home-rtk
      flakeModules.homeManager.home-herdr
      flakeModules.homeManager.home-tsk
      flakeModules.homeManager.home-pi
    ];
  };
}
