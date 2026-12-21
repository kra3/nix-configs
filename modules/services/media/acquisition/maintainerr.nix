{
  flake.nixosModules.services-media-acquisition-maintainerr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.maintainerr = {
        containerConfig = {
          image = "ghcr.io/maintainerr/maintainerr:3.34.0@sha256:89dc965ed21a531b30580219ba3b9903bcc201427f8abf2efc5ff2b2ffec4e2f";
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
