{
  flake.nixosModules.profiles-media-music-server =
    { flakeModules, ... }:
    {
      imports = [
        flakeModules.nixos.containers-media-play # Navidrome lives inside it
        flakeModules.nixos.containers-home-auto-music-assistant-default
        flakeModules.nixos.services-media-streaming-radio
      ];
    };
}
