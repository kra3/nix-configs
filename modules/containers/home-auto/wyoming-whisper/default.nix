{
  flake.nixosModules.containers-home-auto-wyoming-whisper-default =
    {
      config,
      flakeLib,
      flakeModules,
      ...
    }:
    let
      network = config.virtualisation.quadlet.networks.home-auto;
    in
    {
      imports = [ flakeModules.nixos.services-home-automation-wyoming-whisper ];

      virtualisation.quadlet.containers.wyoming-whisper = {
        containerConfig = {
          dns = [ "10.3.2.1" ];
          networks = [ "${network.ref}:ip=10.3.2.14" ];
          volumes = [
            "/var/cache/wyoming-whisper:/data"
          ];
          # base-int8 peaks ~470MB; 4 CPUs keeps replies near 1-2s.
          memory = "1g";
          podmanArgs = [ "--cpus=4" ];
        };
      }
      // flakeLib.quadlet.mkNetworkDeps {
        networkServices = [ "home-auto-network.service" ];
      };

      systemd.tmpfiles.rules = [
        "d /var/cache/wyoming-whisper 0770 root media - -"
        "Z /var/cache/wyoming-whisper 0770 root media - -"
      ];
    };
}
