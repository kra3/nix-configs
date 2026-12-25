{
  flake.nixosModules.services-media-acquisition-recyclarr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.recyclarr = {
        containerConfig = {
          image = "ghcr.io/recyclarr/recyclarr:9.2.0@sha256:943f593c32a28ef808a29e376adee475ec3fd17bfa85289285e3c5c18a4a1d9b";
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
