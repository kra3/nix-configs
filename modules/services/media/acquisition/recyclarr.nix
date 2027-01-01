{
  flake.nixosModules.services-media-acquisition-recyclarr =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.recyclarr = {
        containerConfig = {
          image = "ghcr.io/recyclarr/recyclarr:9.4.0@sha256:0e9c10b044b092ec5e00bd0fc6b0a31e7b9db6c3d107865cb11cd4564d9a8b6d";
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
