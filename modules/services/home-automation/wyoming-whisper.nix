{
  flake.nixosModules.services-home-automation-wyoming-whisper =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.wyoming-whisper = {
        containerConfig = {
          image = "docker.io/rhasspy/wyoming-whisper:3.13.0@sha256:7f7a34703ccf5ba6bb9343be6c9194caa9422ef2be0cdadb2ea577f092b3dfdd";
          user = "1000:2000";
          dropCapabilities = [ "ALL" ];
          exec = "--model base-int8 --language en --uri tcp://0.0.0.0:10300 --data-dir /data --download-dir /data";
          logDriver = "journald";
          environments = {
            TZ = "UTC";
          };
        };
      };

      environment.etc."alloy/wyoming-whisper.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "wyoming-whisper";
        id = "wyoming_whisper";
        hostName = config.networking.hostName;
      };
    };
}
