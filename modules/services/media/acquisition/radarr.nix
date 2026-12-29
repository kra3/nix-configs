{
  flake.nixosModules.services-media-acquisition-radarr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.radarr = {
        containerConfig = {
          image = "lscr.io/linuxserver/radarr:7.1.2.11103-ls333@sha256:19c62708aa10459ab1a71261e0b3d4827f619a08a6b0d9b10deea854b587f25a";
          # No publishPorts: nginx runs on the host and already routes to the
          # br-media-mgmt subnet directly (a static IP, set at the call site),
          # so a host-loopback port isn't needed and would let any host-local
          # process bypass Authelia's forward-auth by hitting it directly.
          logDriver = "journald";
          environments = {
            PUID = "1000";
            PGID = "2000";
            TZ = "UTC";
          };
          environmentFiles = [ config.sops.templates."media.radarr.env".path ];
        }
        // flakeLib.quadlet.mkHealthCheck { port = 7878; };
      };

      environment.etc."alloy/radarr.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "radarr";
        hostName = config.networking.hostName;
      };
    };
}
