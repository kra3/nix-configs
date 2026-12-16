{
  flake.nixosModules.profiles-media-music-acquire =
    { flakeModules, ... }:
    {
      imports = [
        flakeModules.nixos.profiles-media-shared
        flakeModules.nixos.containers-media-mgmt-slskd

        # Enable either the Aurral or the Lidarr block, not both.
        flakeModules.nixos.containers-media-mgmt-aurral
        flakeModules.nixos.services-media-aurral-beets-import

        # flakeModules.nixos.containers-media-mgmt-lidarr
        # flakeModules.nixos.services-media-lidarr-beets-webhook
        # flakeModules.nixos.services-media-lidarr-failed-import-recovery
      ];
    };
}
