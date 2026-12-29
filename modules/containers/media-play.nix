{
  flake.nixosModules.containers-media-play =
    {
      config,
      inputs,
      pkgs,
      lib,
      flakeModules,
      flakeLib,
      ...
    }:
    let
      # Set by profiles-media-video-server; presence of the profile enables Jellyfin.
      jellyfin = config.containers.media-play.config.services.declarative-jellyfin.enable or false;
      jellyfinSsoAuthXmlContent = ''
        <?xml version="1.0" encoding="utf-8"?>
        <PluginConfiguration xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
          <SamlConfigs />
          <OidConfigs>
            <item>
              <key>
                <string>authelia</string>
              </key>
              <value>
                <PluginConfiguration>
                  <OidEndpoint>https://auth.${config.vars.acme.domain}</OidEndpoint>
                  <OidClientId>jellyfin</OidClientId>
                  <OidSecret>${config.sops.placeholder."media.jellyfin.oidc_client_secret"}</OidSecret>
                  <Enabled>true</Enabled>
                  <EnableAuthorization>true</EnableAuthorization>
                  <EnableAllFolders>true</EnableAllFolders>
                  <EnabledFolders />
                  <AdminRoles>
                    <string>admin</string>
                  </AdminRoles>
                  <Roles>
                    <string>admin</string>
                  </Roles>
                  <EnableFolderRoles>false</EnableFolderRoles>
                  <EnableLiveTvRoles>false</EnableLiveTvRoles>
                  <EnableLiveTv>false</EnableLiveTv>
                  <EnableLiveTvManagement>false</EnableLiveTvManagement>
                  <LiveTvRoles />
                  <LiveTvManagementRoles />
                  <FolderRoleMappings />
                  <RoleClaim>groups</RoleClaim>
                  <OidScopes>
                    <string>groups</string>
                  </OidScopes>
                  <CanonicalLinks></CanonicalLinks>
                  <DisableHttps>false</DisableHttps>
                  <DisablePushedAuthorization>true</DisablePushedAuthorization>
                  <DoNotValidateEndpoints>false</DoNotValidateEndpoints>
                  <DoNotValidateIssuerName>false</DoNotValidateIssuerName>
                  <SchemeOverride>https</SchemeOverride>
                </PluginConfiguration>
              </value>
            </item>
          </OidConfigs>
        </PluginConfiguration>
      '';
      # No secret values embedded (placeholders are stable tokens) — see
      # authelia.nix's configHash.
      jellyfinSsoAuthXmlHash = builtins.hashString "sha256" jellyfinSsoAuthXmlContent;
    in
    {
      key = "containers-media-play";

      # Host group for media files
      users.groups.media = {
        gid = 2000;
      };

      # Host storage for media-play container
      systemd.tmpfiles.rules = lib.mkMerge [
        [
          "d /srv/appdata/media-play 2770 root media - -"
        ]
        (lib.mkIf (config.containers.media-play.config.services.declarative-jellyfin.enable or false) [
          "d /srv/appdata/media-play/jellyfin 2770 root media - -"
        ])
        (lib.mkIf (config.containers.media-play.config.services.navidrome.enable or false) [
          "d /srv/appdata/media-play/navidrome 2770 root media - -"
        ])
      ];

      # Host nginx reverse proxies for media-play container
      services.nginx.virtualHosts."jellyfin.${config.vars.acme.domain}" =
        lib.mkIf (config.containers.media-play.config.services.declarative-jellyfin.enable or false)
          (
            lib.recursiveUpdate (flakeLib.nginx.mkProxyVhost {
              domain = config.vars.acme.domain;
              cidrs = config.vars.network.nginxAllowCidrs;
              upstream = "http://${config.vars.network.containers.mediaPlay.localAddress}:8096";
            }) { locations."~* ^/metrics".return = "404"; }
          );

      services.nginx.virtualHosts."navidrome.${config.vars.acme.domain}" =
        lib.mkIf (config.containers.media-play.config.services.navidrome.enable or false)
          (
            flakeLib.nginx.mkProxyVhost {
              domain = config.vars.acme.domain;
              cidrs = config.vars.network.nginxAllowCidrs;
              upstream = "http://${config.vars.network.containers.mediaPlay.localAddress}:4533";
            }
          );

      # Host firewall for media-play container
      networking.firewall = {
        interfaces = {
          ve-media-play = {
            allowedTCPPorts = [
              53 # DNS (if a resolver is enabled in the container)
              4533 # Navidrome
              9100 # node-exporter
            ]
            ++ lib.optionals jellyfin [
              443 # Jellyfin's SSO plugin calls auth.${domain} directly
              8096 # Jellyfin
            ];
            allowedUDPPorts = [
              53 # DNS (if a resolver is enabled in the container)
            ]
            ++ lib.optionals jellyfin [
              7359 # Jellyfin client discovery
            ];
          };
        };
      };

      containers.media-play = (
        {
          autoStart = true;
          specialArgs = {
            inherit inputs flakeModules;
            domain = config.vars.acme.domain;
            monitoringLocalAddress = config.vars.network.containers.monitoring.localAddress;
          };
        }
        // flakeLib.container-definition.mkContainerNetwork {
          hostAddress = config.vars.network.containers.mediaPlay.hostAddress;
          localAddress = config.vars.network.containers.mediaPlay.localAddress;
        }
        // {
          config = {
            imports = [
              flakeModules.nixos.services-system-nix-defaults-nixos
              flakeModules.nixos.containers-common
              inputs.declarative-jellyfin.nixosModules.default
              flakeModules.nixos.services-media-servers-default
            ];

            nixpkgs.overlays = [
              inputs.self.overlays.default
              (final: _: {
                inherit
                  (inputs.declarative-jellyfin.inputs.nixpkgs.legacyPackages.${final.stdenv.hostPlatform.system})
                  jellyfin
                  jellyfin-web
                  jellyfin-ffmpeg
                  ;
              })
            ];

            # Containers re-evaluate their own nixpkgs.config and don't inherit the
            # host's (only nixpkgs.hostPlatform is inherited) -- this must be
            # restated here, not just in modules/hardware/intel-igpu.nix, or
            # hardware.graphics.extraPackages below fails to evaluate.
            nixpkgs.config.permittedInsecurePackages = [
              "intel-media-sdk-23.2.2"
            ];

            networking = {
              hostName = "media-play";
              defaultGateway = config.vars.network.containers.mediaPlay.hostAddress;
              nameservers = [ config.vars.network.lanIp ];
              # Routes OIDC calls to auth.${domain} via the veth gateway — see
              # life/ghostfolio.nix's addHosts for why.
              extraHosts = ''
                ${config.vars.network.containers.mediaPlay.hostAddress} auth.${config.vars.acme.domain}
              '';
              firewall.allowedTCPPorts = [
                4533 # Navidrome
                9100 # node-exporter
              ]
              ++ lib.optionals jellyfin [
                8096 # Jellyfin
              ];
              firewall.allowedUDPPorts = lib.optionals jellyfin [
                7359 # Jellyfin client discovery
              ];
            };

            services.declarative-jellyfin.backups = false;

            services.declarative-jellyfin.livetv.tunerHosts = [
              {
                id = "7f3c1b0a5d2e4c8f9a6b1d0e2c4f8a35";
                type = "m3u";
                friendlyName = "Live News";
                url = "http://${config.vars.network.containers.mediaPlay.hostAddress}:8099/news.m3u";
              }
            ];

            services.declarative-jellyfin.livetv.listingProviders = [
              {
                id = "3b8e5d1c7a904f26b0c1d9e8f2a64d17";
                type = "xmltv";
                path = "http://${config.vars.network.containers.mediaPlay.hostAddress}:8099/epg.xml";
              }
            ];

            hardware.graphics = {
              enable = true;
              extraPackages = with pkgs; [
                intel-compute-runtime-legacy1
                intel-media-driver
                # intel-vaapi-driver
                level-zero
                intel-media-sdk
              ];
            };
            systemd.tmpfiles.rules = lib.optionals jellyfin [
              "Z /var/log/jellyfin/*.log 0640 jellyfin jellyfin - -"
              "Z /var/log/jellyfin/*.txt 0640 jellyfin jellyfin - -"
            ];

            # Pinned to match the host's jellyfin group (gid 999), so host-side group-only sops
            # secrets/templates (password, SSO-Auth.xml) stay readable here regardless of allocation order.
            users.groups.jellyfin.gid = 999;

            # Jellyfin only reads SSO-Auth.xml at startup; nothing else here
            # would trigger a restart on content-only changes.
            systemd.services.jellyfin = lib.mkIf jellyfin {
              restartTriggers = [ jellyfinSsoAuthXmlHash ];

              # Headroom for ffmpeg probing remote Gelato streams; 1 GiB OOM-killed it on playback start.
              serviceConfig = {
                MemoryMax = "2048M";
                CPUQuota = "150%";
                # Dashboard "Restart" exits 0 and relies on the service manager to bring it back.
                Restart = lib.mkForce "always";
                # Replaces declarative-jellyfin's own ExecStartPre, which chmod/chowns the whole dataDir and always errors on SSO-Auth.xml (bind-mounted read-only here).
                ExecStartPre = lib.mkForce (
                  "+"
                  + pkgs.writeShellScript "jellyfin-perm-fix" ''
                    find "${config.services.jellyfin.dataDir}" -path "${config.services.jellyfin.dataDir}/plugins/configurations/SSO-Auth.xml" -prune -o -exec chown ${config.services.jellyfin.user}:${config.services.jellyfin.group} {} +
                    find "${config.services.jellyfin.dataDir}" -path "${config.services.jellyfin.dataDir}/plugins/configurations/SSO-Auth.xml" -prune -o -exec chmod 750 {} +
                    chown -R ${config.services.jellyfin.user}:${config.services.jellyfin.group} ${config.services.jellyfin.cacheDir}
                    chmod -R 750 ${config.services.jellyfin.cacheDir}
                  ''
                );
              };
            };
            # Plugin runs spike Go heap; without a soft limit GOGC=100 lets it double past MemoryMax.
            systemd.services.navidrome.environment.GOMEMLIMIT = "640MiB";
            systemd.services.navidrome.serviceConfig = {
              MemoryMax = "768M";
              CPUQuota = "100%";
              Restart = "on-failure";
            };
            systemd.services.alloy.serviceConfig = {
              MemoryMax = "512M";
              CPUQuota = "100%";
            };
          };
          bindMounts = {
            "/etc/localtime" = {
              hostPath = "/etc/localtime";
              isReadOnly = true;
            };
            "/dev/dri" = {
              hostPath = "/dev/dri";
              isReadOnly = false;
            };
            "/data" = {
              hostPath = "/srv/media";
              isReadOnly = false;
            };
            "/var/lib/navidrome" = {
              hostPath = "/srv/appdata/media-play/navidrome";
              isReadOnly = false;
            };
            "/data/library/music/playlists" = {
              hostPath = "${flakeLib.navidrome-playlists.mkPlaylistsDir pkgs}";
              isReadOnly = true;
            };

          }
          // lib.optionalAttrs (config.virtualisation.quadlet.containers ? aurral) {
            # The whole folder: Aurral can delete and recreate _flows, which would orphan a narrower mount.
            "/data/library/music/_aurral" = {
              hostPath = "/srv/media/library/aurral";
              isReadOnly = true;
            };
          }
          // lib.optionalAttrs jellyfin {
            "/var/lib/jellyfin" = {
              hostPath = "/srv/appdata/media-play/jellyfin";
              isReadOnly = false;
            };
            "/run/secrets/media.jellyfin.users.kra3.password" = {
              hostPath = "/run/secrets/media.jellyfin.users.kra3.password";
              isReadOnly = true;
            };
            "/run/secrets/media.jellyfin.users.home.password" = {
              hostPath = "/run/secrets/media.jellyfin.users.home.password";
              isReadOnly = true;
            };
            "/run/secrets/media.jellyfin.apikeys.seerr" = {
              hostPath = "/run/secrets/media.jellyfin.apikeys.seerr";
              isReadOnly = true;
            };
            "/var/lib/jellyfin/plugins/configurations/SSO-Auth.xml" = {
              hostPath = config.sops.templates."media-play/jellyfin-sso-auth.xml".path;
              isReadOnly = true;
            };
          };
          allowedDevices = [
            {
              node = "/dev/dri/card1";
              modifier = "rw";
            }
            {
              node = "/dev/dri/renderD128";
              modifier = "rw";
            }
          ];
        }
      );

      systemd.services."container@media-play" = flakeLib.container-definition.mkContainerSystemdDeps [ ];

      # Ungated: monitoring.nix's grafana secrets also use gid 999.
      users.groups.jellyfin.gid = 999;

      sops.secrets."media.jellyfin.users.kra3.password" =
        lib.mkIf (config.containers.media-play.config.services.declarative-jellyfin.enable or false)
          {
            mode = "0440";
            group = "jellyfin";
          };
      sops.secrets."media.jellyfin.users.home.password" =
        lib.mkIf (config.containers.media-play.config.services.declarative-jellyfin.enable or false)
          {
            mode = "0440";
            group = "jellyfin";
          };
      sops.secrets."media.jellyfin.apikeys.seerr" =
        lib.mkIf (config.containers.media-play.config.services.declarative-jellyfin.enable or false)
          {
            mode = "0440";
            group = "jellyfin";
          };

      sops.secrets."media.jellyfin.oidc_client_secret" =
        lib.mkIf (config.containers.media-play.config.services.declarative-jellyfin.enable or false)
          { };

      # Plugin install itself is still manual (Dashboard -> Plugins ->
      # Catalog); its provider config is pre-seeded here so nothing else is.
      sops.templates."media-play/jellyfin-sso-auth.xml" =
        lib.mkIf (config.containers.media-play.config.services.declarative-jellyfin.enable or false)
          {
            owner = "root";
            # Host gid 999 == the container's pinned jellyfin gid.
            group = "jellyfin";
            mode = "0440";
            content = jellyfinSsoAuthXmlContent;
          };
    };
}
