{
  flake.nixosModules.services-media-acquisition-maintainerr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.maintainerr = {
        containerConfig = {
          image = "ghcr.io/maintainerr/maintainerr:3.35.0@sha256:3be85bcfa3512249f4f461f23d7650315a62f846ef5d3ed356b2aaeefc84460e";
          # No publishPorts: see services/media/acquisition/radarr.nix — nginx
          # routes to a pinned bridge IP instead (set at the call site).
          logDriver = "journald";
          user = "1000:2000";
          environments = {
            PUID = "1000";
            PGID = "2000";
            TZ = "UTC";
          };
        }
        // flakeLib.quadlet.mkHealthCheck {
          port = 6246;
          path = "healthcheck";
          startPeriod = "60s";
        };
      };

      environment.etc."alloy/maintainerr.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "maintainerr";
        hostName = config.networking.hostName;
      };
    };
}
