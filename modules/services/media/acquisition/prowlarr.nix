{
  flake.nixosModules.services-media-acquisition-prowlarr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.prowlarr = {
        containerConfig = {
          image = "lscr.io/linuxserver/prowlarr:3.1.0.5799-ls173@sha256:1aa1afd6c10534389d0659d61108d9a5a983dff0e7e03e39c93b53a64c2df0e0";
          # No publishPorts: see services/media/acquisition/radarr.nix — nginx
          # routes to a pinned bridge IP instead (set at the call site).
          logDriver = "journald";
          environments = {
            PUID = "1000";
            PGID = "2000";
            TZ = "UTC";
          };
          environmentFiles = [ config.sops.templates."media.prowlarr.env".path ];
        }
        // flakeLib.quadlet.mkHealthCheck { port = 9696; };
      };

      environment.etc."alloy/prowlarr.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "prowlarr";
        hostName = config.networking.hostName;
      };
    };
}
