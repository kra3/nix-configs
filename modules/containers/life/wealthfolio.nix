{
  flake.nixosModules.containers-life-wealthfolio =
    {
      config,
      flakeLib,
      flakeModules,
      ...
    }:
    let
      network = config.virtualisation.quadlet.networks.life;
      ip = config.vars.network.podmanAddresses.wealthfolio;
      url = "https://wealthfolio.${config.vars.acme.domain}";
    in
    {
      imports = [ flakeModules.nixos.services-finance-wealthfolio ];

      # Also derives the database key: losing or changing it makes the data unreadable.
      sops.secrets."life.wealthfolio.secret_key" = { };
      sops.secrets."life.wealthfolio.oidc_client_secret" = { };
      # Read-only MCP key for kra3's Claude Code; issued by the app, expires 2027-12-27.
      sops.secrets."life.wealthfolio.agent_key" = {
        owner = "kra3";
        mode = "0400";
      };

      sops.templates."life.wealthfolio.env" = {
        owner = "root";
        group = "life";
        mode = "0440";
        # RESTART_TRIGGER_CONFIG_HASH only sees placeholders, so a rotated secret needs this.
        restartUnits = [ "wealthfolio.service" ];
        content = ''
          WF_SECRET_KEY=${config.sops.placeholder."life.wealthfolio.secret_key"}
          WF_CORS_ALLOW_ORIGINS=${url}
          WF_OIDC_ISSUER_URL=https://auth.${config.vars.acme.domain}
          WF_OIDC_CLIENT_ID=wealthfolio
          WF_OIDC_CLIENT_SECRET=${config.sops.placeholder."life.wealthfolio.oidc_client_secret"}
          WF_OIDC_REDIRECT_URL=${url}/api/v1/auth/oidc/callback
          # Authelia's admin_only policy decides who gets in.
          WF_OIDC_ALLOW_ANY=true
          # AI agents: /mcp needs a scoped key from the app's AI Agent Access settings.
          WF_MCP_ENABLED=true
          WF_MCP_ALLOWED_HOSTS=wealthfolio.${config.vars.acme.domain}
        '';
      };

      virtualisation.quadlet.containers.wealthfolio = {
        containerConfig = {
          # Pinned IP centralized in vars.nix (podmanAddresses.wealthfolio) —
          # see media-mgmt/radarr.nix for why.
          networks = [ "${network.ref}:ip=${ip}" ];
          # OIDC login calls auth.${domain} directly; route via the bridge
          # gateway since the LAN/public IP doesn't route back in from here.
          addHosts = [
            "auth.${config.vars.acme.domain}:10.3.0.1"
          ];
          volumes = [
            "/srv/appdata/life/wealthfolio:/data"
          ];
          environments = {
            # Forces a restart on env content changes — see authelia.nix's
            # RESTART_TRIGGER_CONFIG_HASH for why this is needed.
            RESTART_TRIGGER_CONFIG_HASH =
              builtins.hashString "sha256"
                config.sops.templates."life.wealthfolio.env".content;
          };
          environmentFiles = [ config.sops.templates."life.wealthfolio.env".path ];
          memory = "512m";
          podmanArgs = [ "--cpus=1" ];
        };
      }
      // flakeLib.quadlet.mkNetworkDeps { networkServices = [ "life-network.service" ]; };

      # No forwardAuth: authenticates natively via its own OIDC login.
      services.nginx.virtualHosts."wealthfolio.${config.vars.acme.domain}" = flakeLib.nginx.mkProxyVhost {
        domain = config.vars.acme.domain;
        cidrs = config.vars.network.nginxAllowCidrs;
        upstream = "http://${ip}:8088";
        # Activity imports and backup uploads. The second CSP narrows the app's own, so the
        # browser can't reach the vendor either; the other headers repeat proxy/nginx.nix.
        vhostExtraConfig = ''
          client_max_body_size 128m;
          add_header Content-Security-Policy "connect-src 'self'; img-src 'self' data: blob:" always;
          add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
          add_header X-Content-Type-Options "nosniff" always;
          add_header Referrer-Policy "strict-origin-when-cross-origin" always;
          add_header X-Frame-Options "SAMEORIGIN" always;
        '';
        # Live events and long recalculations.
        locationExtraConfig = ''
          proxy_buffering off;
          proxy_read_timeout 330s;
          proxy_send_timeout 330s;
        '';
      };
    };
}
