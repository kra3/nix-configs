{
  flake.nixosModules.services-media-acquisition-sabnzbd =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.sabnzbd = {
        containerConfig = {
          image = "lscr.io/linuxserver/sabnzbd:5.2.1-ls290@sha256:4d4ed164011a0f0ba287604e01cd0fb17115060b0c29824c025bcdac0292a11c";
          # No publishPorts: see services/media/acquisition/radarr.nix — nginx
          # routes to a pinned bridge IP instead (set at the call site).
          logDriver = "journald";
          environments = {
            PUID = "1000";
            PGID = "2000";
            TZ = "UTC";
            HAS_IPV6 = "false";
          };
          environmentFiles = [ config.sops.templates."media.sabnzbd.env".path ];
        }
        // flakeLib.quadlet.mkHealthCheck {
          port = 8080;
          path = "api?mode=version";
          startPeriod = "60s";
        };
      };

      environment.etc."alloy/sabnzbd.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "sabnzbd";
        hostName = config.networking.hostName;
      };
    };
}
