{
  flake.nixosModules.profiles-observability-selfheal =
    { config, flakeModules, ... }:
    {
      imports = [
        flakeModules.nixos.services-selfheal
        flakeModules.nixos.users-selfheal
      ];

      services.selfheal.enable = true;

      assertions = [
        {
          assertion = config.containers ? monitoring;
          message = "profiles-observability-selfheal queries Loki and Prometheus in the monitoring container: import profiles-observability-server.";
        }
      ];
    };
}
