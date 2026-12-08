{
  flake.nixosModules.services-home-automation-wyoming-piper =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.wyoming-piper = {
        containerConfig = {
          image = "docker.io/rhasspy/wyoming-piper:2.5.5@sha256:9b15f47149d15cca372ab198bd7968b48489fde40e5908c906236f748f969839";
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
