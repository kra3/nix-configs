{
  flake.nixosModules.services-media-acquisition-prowlarr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.prowlarr = {
        containerConfig = {
          image = "lscr.io/linuxserver/prowlarr:3.1.0.5799-ls171@sha256:5411875d60114c4cedeb0a681b531da790b22e1901d7b15563a742dccea6e628";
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
