{
  flake.nixosModules.containers-media-mgmt-aurral =
    {
      config,
      flakeLib,
      flakeModules,
      ...
    }:
    let
      network = config.virtualisation.quadlet.networks.media-mgmt;
      ip = config.vars.network.podmanAddresses.aurral;
    in
    {
      imports = [ flakeModules.nixos.services-media-acquisition-aurral ];

      virtualisation.quadlet.containers.aurral = {
        containerConfig = {
          networks = [ "${network.ref}:ip=${ip}" ];
          volumes = [
            "/srv/appdata/media-mgmt/aurral:/config"
            "/srv/media/library/music:/data/library/music:ro"
            "/srv/media/library/aurral:/data/library/aurral"
            "/srv/media/downloads/slskd/complete:/data/downloads/slskd/complete"
            "/srv/media/downloads/usenet/complete/aurral:/data/downloads/usenet/complete/aurral"
          ];
          environments = {
            LIBRARY_FOLDER = "/data/library/aurral";
            FILE_BROWSE_ROOTS = "/data";
          };
          memory = "1g";
          podmanArgs = [ "--cpus=1" ];
        };
      }
      // flakeLib.quadlet.mkNetworkDeps { networkServices = [ "media-mgmt-network.service" ]; };

      systemd.tmpfiles.rules = [
        "d /srv/appdata/media-mgmt/aurral 2770 root media - -"
        "d /srv/media/library/aurral 2775 root media - -"
        "d /srv/media/downloads/usenet/complete/aurral 2775 root media - -"
      ];

      services.nginx.virtualHosts."aurral.${config.vars.acme.domain}" = flakeLib.nginx.mkProxyVhost {
        domain = config.vars.acme.domain;
        cidrs = config.vars.network.nginxAllowCidrs;
        upstream = "http://${ip}:3001";
      };
    };
}
