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
      domain = config.vars.acme.domain;
    in
    {
      imports = [ flakeModules.nixos.services-media-acquisition-aurral ];

      sops.secrets."media.aurral.api_key" = { };
      sops.secrets."media.aurral.oidc_client_secret" = { };

      sops.templates."media.aurral.env" = {
        restartUnits = [ "aurral.service" ];
        content = ''
          AURRAL_API_KEY=${config.sops.placeholder."media.aurral.api_key"}
          OIDC_CLIENT_SECRET=${config.sops.placeholder."media.aurral.oidc_client_secret"}
        '';
      };

      virtualisation.quadlet.containers.aurral = {
        containerConfig = {
          networks = [ "${network.ref}:ip=${ip}" ];
          addHosts = [ "auth.${domain}:10.3.1.1" ];
          environmentFiles = [ config.sops.templates."media.aurral.env".path ];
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
            AURRAL_PUBLIC_URL = "https://aurral.${domain}";
            OIDC_ENABLED = "true";
            OIDC_ISSUER = "https://auth.${domain}";
            OIDC_CLIENT_ID = "aurral";
            OIDC_REDIRECT_URI = "https://aurral.${domain}/sso/callback";
            OIDC_SCOPES = "openid profile email groups";
            OIDC_GROUPS_CLAIM = "groups";
            OIDC_ADMIN_GROUPS = "admin";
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

      services.nginx.virtualHosts."aurral.${domain}" = flakeLib.nginx.mkProxyVhost {
        inherit domain;
        cidrs = config.vars.network.nginxAllowCidrs;
        upstream = "http://${ip}:3001";
      };
    };
}
