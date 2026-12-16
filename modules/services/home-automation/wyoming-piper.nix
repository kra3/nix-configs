{
  flake.nixosModules.services-home-automation-wyoming-piper =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.wyoming-piper = {
        containerConfig = {
          image = "docker.io/rhasspy/wyoming-piper:2.5.6@sha256:a86442a16da39a9d791953905ca15957a577fcb5fb3b3fcf61bdb2a3ef8e790f";
          user = "1000:2000";
          dropCapabilities = [ "ALL" ];
          exec = "--voice en_US-lessac-medium --length-scale 1.25 --sentence-silence 0.5 --uri tcp://0.0.0.0:10200 --data-dir /data --download-dir /data";
          logDriver = "journald";
          environments = {
            TZ = "UTC";
          };
        };
      };

      environment.etc."alloy/wyoming-piper.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "wyoming-piper";
        id = "wyoming_piper";
        hostName = config.networking.hostName;
      };
    };
}
