{
  flake.nixosModules.services-media-acquisition-recyclarr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.recyclarr = {
        containerConfig = {
          image = "ghcr.io/recyclarr/recyclarr:9.3.0@sha256:a6fc5ce8b9597e05d525520812dfc9fad6e589929fc63de714ed3336894601eb";
          logDriver = "journald";
          # Image ignores PUID/PGID and defaults to 1000:1000, which can't write /config (2770 root:media).
          user = "1000:2000";
          environments = {
            TZ = "UTC";
          };
        };
      };

      environment.etc."alloy/recyclarr.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "recyclarr";
        hostName = config.networking.hostName;
      };
    };
}
