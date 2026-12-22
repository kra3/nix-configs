{
  flake.nixosModules.services-home-automation-wyoming-piper =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.wyoming-piper = {
        containerConfig = {
          image = "docker.io/rhasspy/wyoming-piper:2.5.7@sha256:c20e2b4db66e4deafab706bc9200243f6848e87d42e17aa9c7c22b7f8b9d7020";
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
