{
  flake.nixosModules.services-finance-actualbudget =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.actualbudget = {
        containerConfig = {
          image = "docker.io/actualbudget/actual-server:26.12.0@sha256:8d54b6672b0f006b24280899baa16feb84f68b4e79b14040aaaed4227ebe3316";
          user = "2402:2402";
          dropCapabilities = [ "ALL" ];
          # No publishPorts: see services/media/acquisition/radarr.nix — nginx
          # routes to a pinned bridge IP instead (set at the call site).
          logDriver = "journald";
          environments = {
            TZ = "UTC";
            ACTUAL_HOSTNAME = "0.0.0.0";
          };
        };
      };

      environment.etc."alloy/actualbudget.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "actualbudget";
        hostName = config.networking.hostName;
      };
    };
}
