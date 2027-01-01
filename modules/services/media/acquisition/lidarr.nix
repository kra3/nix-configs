{
  flake.nixosModules.services-media-acquisition-lidarr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.lidarr = {
        containerConfig = {
          image = "lscr.io/linuxserver/lidarr:nightly-4.0.0.5402-ls239@sha256:e3cdb92e11b7467dcd0f13e24e542f1fa84209aaf8012ae7451b4bcf988e62f2";
          # No publishPorts: see services/media/acquisition/radarr.nix — nginx
          # routes to a pinned bridge IP instead (set at the call site).
          logDriver = "journald";
          environments = {
            PUID = "1000";
            PGID = "2000";
            TZ = "UTC";
          };
          environmentFiles = [ config.sops.templates."media.lidarr.env".path ];
        }
        // flakeLib.quadlet.mkHealthCheck { port = 8686; };
      };

      environment.etc."alloy/lidarr.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "lidarr";
        hostName = config.networking.hostName;
      };
    };
}
