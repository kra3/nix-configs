{
  # Standalone secondary DNS resolver for hosts/surasa -- AdGuard Home + Unbound, DoH served by AdGuard itself on 443 (no nginx; host must import services-infrastructure-acme). Filter lists shared via flakeLib.adguard-filters.
  flake.nixosModules.services-dns-rpi-secondary =
    {
      config,
      lib,
      pkgs,
      flakeLib,
      ...
    }:
    let
      net = config.vars.network;
      domain = config.vars.acme.domain;
      # Sutala's LAN IP, not a shared var; same literal used by services-monitoring-sutala-watchdog.
      sutalaIp = "192.168.1.10";
    in
    {
      services.unbound = {
        enable = true;
        settings = {
          server = {
            interface = [ "127.0.0.1" ];
            access-control = [ "127.0.0.0/8 allow" ];
            port = 5335;
            do-daemonize = false;
            prefetch = "yes";
            edns-buffer-size = 1232;
            harden-glue = "yes";
            harden-dnssec-stripped = "yes";
            use-caps-for-id = "yes";
            hide-identity = "yes";
            hide-version = "yes";
            minimal-responses = "yes";
            deny-any = "yes";
            harden-referral-path = "yes";
            harden-algo-downgrade = "yes";
            do-not-query-localhost = "yes";
          };
          remote-control.control-enable = true;
          forward-zone =
            map (name: {
              inherit name;
              forward-tls-upstream = true;
              forward-addr = [
                "1.1.1.1@853#cloudflare-dns.com"
                "9.9.9.11@853#dns11.quad9.net"
              ];
            }) flakeLib.dns-allowlist.familyBypass
            ++ [
              {
                name = ".";
                forward-tls-upstream = true;
                forward-addr = [
                  "1.1.1.1@853#family.cloudflare-dns.com"
                  "9.9.9.11@853#dns11.quad9.net"
                ];
              }
            ];
        };
      };

      users.groups.adguardhome = { };
      users.users.adguardhome = {
        isSystemUser = true;
        group = "adguardhome";
        home = "/var/lib/AdGuardHome";
        createHome = false;
      };

      systemd.tmpfiles.rules = [
        "d /var/lib/AdGuardHome 0750 adguardhome adguardhome - -"
      ];

      systemd.services.adguardhome.serviceConfig = {
        DynamicUser = lib.mkForce false;
        User = "adguardhome";
        Group = "adguardhome";
        SupplementaryGroups = [ "acme" ];
        LoadCredential = [
          "password:${config.sops.secrets."dns.adguard.password".path}"
          "username:${config.sops.secrets."dns.adguard.username".path}"
        ];
      };

      # Reuses sutala's exact dns.adguard.username/password sops keys -- same admin login on both instances.
      sops.secrets."dns.adguard.password" = {
        owner = "adguardhome";
        group = "adguardhome";
        mode = "0440";
      };
      sops.secrets."dns.adguard.username" = {
        owner = "adguardhome";
        group = "adguardhome";
        mode = "0440";
      };

      systemd.services.adguardhome.preStart =
        let
          setupScript = pkgs.writeShellScript "adguard-setup" ''
            set -euo pipefail

            if [ -f "$STATE_DIRECTORY/AdGuardHome.yaml" ]; then
              # Read credentials from systemd credential directory (secure, not visible in ps)
              PASSWORD=$(${pkgs.coreutils}/bin/cat "''${CREDENTIALS_DIRECTORY}/password" | ${pkgs.coreutils}/bin/tr -d '\n')
              USERNAME=$(${pkgs.coreutils}/bin/cat "''${CREDENTIALS_DIRECTORY}/username" | ${pkgs.coreutils}/bin/tr -d '\n')

              # Create temporary sed script to avoid password in command line
              SCRIPT=$(${pkgs.coreutils}/bin/mktemp)
              trap "${pkgs.coreutils}/bin/rm -f $SCRIPT" EXIT

              # Write sed commands to temp file (not visible in ps)
              cat > "$SCRIPT" <<EOF
            s|__SOPS_DNS_ADGUARD_PASSWORD__|$PASSWORD|
            s|__SOPS_DNS_ADGUARD_USERNAME__|$USERNAME|
            EOF

              # sed -i's internal fchown is blocked by this service's SystemCallFilter=~@privileged
              # on aarch64 (real hardware, not the QEMU emulation used to build/test this); write to
              # a temp file and move it instead of relying on in-place editing.
              ${pkgs.gnused}/bin/sed -f "$SCRIPT" "$STATE_DIRECTORY/AdGuardHome.yaml" > "$STATE_DIRECTORY/AdGuardHome.yaml.tmp"
              ${pkgs.coreutils}/bin/mv "$STATE_DIRECTORY/AdGuardHome.yaml.tmp" "$STATE_DIRECTORY/AdGuardHome.yaml"
            fi
          '';
        in
        lib.mkAfter (toString setupScript);

      services.adguardhome = {
        enable = true;
        mutableSettings = false;
        allowDHCP = false;
        host = net.lanIp;
        port = 3000;
        openFirewall = false;

        settings = {
          schema_version = config.services.adguardhome.package.schema_version;
          auth_attempts = 3;
          block_auth_min = 15;

          dns = {
            bind_hosts = [
              "127.0.0.1"
              net.lanIp
            ];
            port = 53;
            upstream_dns = [ "127.0.0.1:5335" ];
            upstream_mode = "load_balance";
            bootstrap_dns = [
              "9.9.9.10"
              "149.112.112.10"
            ];
            cache_size = 4194304;
            enable_dnssec = true;
            handle_ddr = false;
          };

          tls = {
            enabled = true;
            allow_unencrypted_doh = false;
            server_name = "dns.${domain}";
            force_https = false;
            port_https = 443;
            port_dns_over_tls = 0;
            port_dns_over_quic = 0;
            port_dnscrypt = 0;
            certificate_path = "${config.security.acme.certs.${domain}.directory}/fullchain.pem";
            private_key_path = "${config.security.acme.certs.${domain}.directory}/key.pem";
            strict_sni_check = false;
          };

          filtering = {
            filtering_enabled = true;
            protection_enabled = true;
            # Mirrors sutala's own rewrite -- surasa's resolver otherwise can't resolve *.${domain} at all.
            rewrites = [
              {
                domain = "*.${domain}";
                answer = sutalaIp;
                enabled = true;
              }
              {
                domain = "sutala";
                answer = sutalaIp;
                enabled = true;
              }
              {
                domain = "surasa";
                answer = "192.168.1.39";
                enabled = true;
              }
            ];
          };

          # Drop the 3 largest lists (HaGeZi Threat Intel Feeds: 2.17M rules, HaGeZi Gambling: 461K,
          # Steven Black's registry copy: redundant with Dan Pollock's/AdGuard DNS filter already in
          # this set) -- combined they're ~70% of sutala's full list's volume and OOM this board's 1GB
          # RAM. Everything else (ads/trackers/phishing/malware/scam/stalkerware) stays intact.
          filters = lib.filter (
            f:
            !(builtins.elem f.id [
              1767444741
              1767444746
              1767444756
            ])
          ) flakeLib.adguard-filters;

          user_rules =
            flakeLib.dns-blocklist.rules ++ map (d: "@@||${d}^$important") flakeLib.dns-allowlist.domains;

          # Placeholders -- substituted from sops at runtime by the preStart script above.
          users = [
            {
              name = "__SOPS_DNS_ADGUARD_USERNAME__";
              password = "__SOPS_DNS_ADGUARD_PASSWORD__";
            }
          ];
        };
      };

      networking.firewall.interfaces.${net.lanIf} = {
        allowedTCPPorts = [
          53
          443
        ];
        allowedUDPPorts = [ 53 ];
      };
    };
}
