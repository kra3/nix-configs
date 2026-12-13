{
  flake.nixosModules.services-home-automation-wyoming-whisper =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.wyoming-whisper = {
        containerConfig = {
          image = "docker.io/rhasspy/wyoming-whisper:3.12.0@sha256:02221f39679d361139c410a092641e0eade7e1f8692925825ffda2053b5453f3";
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
