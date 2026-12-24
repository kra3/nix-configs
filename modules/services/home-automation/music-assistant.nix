{
  flake.nixosModules.services-home-automation-music-assistant =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.music-assistant = {
        containerConfig = {
          image = "ghcr.io/music-assistant/server:2.11.2@sha256:07fb767987d2589d797416bd5616b72c6f7833776becfeb35bff03117c2effdb";
          publishPorts = [
            "127.0.0.1:8095:8095"
          ];
          logDriver = "journald";
          environments = {
            TZ = "UTC";
          };
        };
      };

      environment.etc."alloy/music-assistant.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "music-assistant";
        id = "music_assistant";
        hostName = config.networking.hostName;
      };
    };
}
