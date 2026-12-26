{
  flake.nixosModules.services-media-acquisition-radarr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.radarr = {
        containerConfig = {
          image = "lscr.io/linuxserver/radarr:7.1.2.11103-ls332@sha256:70ac2568d013c5dbdd19c4d44096aa21bf6bd4f72df1c0acbb5a032074b3ca3d";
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
