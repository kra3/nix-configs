{
  flake.nixosModules.services-infrastructure-homepage =
    {
      config,
      lib,
      flakeLib,
      ...
    }:
    let
      domain = config.vars.acme.domain;
      net = config.vars.network;
      ip = net.podmanAddresses;
      listenPort = 8082;
      quadlet = config.virtualisation.quadlet.containers;
      jellyfin = config.containers.media-play.config.services.declarative-jellyfin.enable or false;

      envContent = ''
        ${lib.optionalString (quadlet ? radarr)
          "HOMEPAGE_VAR_RADARR_KEY=${config.sops.placeholder."media.radarr.api_key"}"
        }
        ${lib.optionalString (quadlet ? sonarr)
          "HOMEPAGE_VAR_SONARR_KEY=${config.sops.placeholder."media.sonarr.api_key"}"
        }
        ${lib.optionalString (quadlet ? aurral)
          "HOMEPAGE_VAR_AURRAL_KEY=${config.sops.placeholder."media.aurral.api_key"}"
        }
        ${lib.optionalString (quadlet ? lidarr)
          "HOMEPAGE_VAR_LIDARR_KEY=${config.sops.placeholder."media.lidarr.api_key"}"
        }
        HOMEPAGE_VAR_PROWLARR_KEY=${config.sops.placeholder."media.prowlarr.api_key"}
        ${lib.optionalString (config.virtualisation.quadlet.containers ? bazarr)
          "HOMEPAGE_VAR_BAZARR_KEY=${config.sops.placeholder."media.bazarr.api_key"}"
        }
        HOMEPAGE_VAR_SABNZBD_KEY=${config.sops.placeholder."media.sabnzbd.api_key"}
        HOMEPAGE_VAR_SLSKD_KEY=${config.sops.placeholder."media.slskd.api_key"}
        ${lib.optionalString jellyfin "HOMEPAGE_VAR_JELLYFIN_KEY=${
          config.sops.placeholder."media.jellyfin.apikeys.seerr"
        }"}
        HOMEPAGE_VAR_BOOKSHELF_KEY=${config.sops.placeholder."media.bookshelf.api_key"}
        HOMEPAGE_VAR_GRAFANA_USER=${config.sops.placeholder."monitoring.grafana.admin.user"}
        HOMEPAGE_VAR_GRAFANA_PASSWORD=${config.sops.placeholder."monitoring.grafana.admin.password"}
        ${lib.optionalString (quadlet ? seerr)
          "HOMEPAGE_VAR_SEERR_KEY=${config.sops.placeholder."media.seerr.api_key"}"
        }
        HOMEPAGE_VAR_ADGUARD_USER=${config.sops.placeholder."dns.adguard.username"}
        HOMEPAGE_VAR_ADGUARD_PASSWORD=${config.sops.placeholder."homepage.adguard_password"}
        HOMEPAGE_VAR_FRIGATE_PASSWORD=${config.sops.placeholder."homepage.frigate_password"}
        HOMEPAGE_VAR_GHOSTFOLIO_TOKEN=${config.sops.placeholder."homepage.ghostfolio_token"}
        HOMEPAGE_VAR_TAILSCALE_KEY=${config.sops.placeholder."homepage.tailscale_key"}
        HOMEPAGE_VAR_TAILSCALE_DEVICE_ID=${config.sops.placeholder."homepage.tailscale_device_id"}
        HOMEPAGE_VAR_HOMEASSISTANT_TOKEN=${config.sops.placeholder."homepage.homeassistant_token"}
        HOMEPAGE_VAR_NAVIDROME_TOKEN=${config.sops.placeholder."homepage.navidrome_token"}
        HOMEPAGE_VAR_NAVIDROME_SALT=${config.sops.placeholder."homepage.navidrome_salt"}
        HOMEPAGE_VAR_AUDIOBOOKSHELF_KEY=${config.sops.placeholder."homepage.audiobookshelf_key"}
        HOMEPAGE_VAR_FINNHUB_KEY=${config.sops.placeholder."homepage.finnhub_key"}
      '';
      haWidget = {
        type = "homeassistant";
        url = "http://127.0.0.1:8123";
        key = "{{HOMEPAGE_VAR_HOMEASSISTANT_TOKEN}}";
      };
    in
    {
      # frigate_password/ghostfolio_token/tailscale_* are homepage-only; the rest reuse secrets declared elsewhere.
      sops.secrets."homepage.frigate_password" = { };
      # Bearer token via Ghostfolio's Security Token -> POST /api/v1/auth/anonymous exchange; expires 2027-02-27.
      sops.secrets."homepage.ghostfolio_token" = { };
      sops.secrets."homepage.tailscale_key" = { };
      sops.secrets."homepage.tailscale_device_id" = { };
      sops.secrets."homepage.adguard_password" = { };
      sops.secrets."homepage.homeassistant_token" = { };
      sops.secrets."homepage.navidrome_token" = { };
      sops.secrets."homepage.navidrome_salt" = { };
      sops.secrets."homepage.audiobookshelf_key" = { };
      sops.secrets."homepage.finnhub_key" = { };

      # restartUnits: EnvironmentFile= points at a stable path sops-nix rewrites in place, so without this a secret-value-only rotation never restarts the service.
      sops.templates."homepage.env" = {
        mode = "0400";
        content = envContent;
        restartUnits = [ "homepage-dashboard.service" ];
      };

      services.homepage-dashboard = {
        enable = true;
        listenPort = listenPort;
        allowedHosts = "home.${domain}";
        environmentFiles = [ config.sops.templates."homepage.env".path ];

        customCSS = builtins.readFile ./homepage.css;
        customJS = builtins.readFile ./homepage.js;

        bookmarks = [
          {
            "Device setup" = [
              {
                "iOS DNS profile" = [
                  {
                    href = "https://dns.${domain}/home-dns.mobileconfig";
                    icon = "mdi-apple";
                    description = "Encrypted DNS on home Wi-Fi (open in Safari)";
                  }
                ];
              }
            ];
          }
        ];

        settings = {
          title = "sutala";
          theme = "dark";
          headerStyle = "clean";
          color = "slate";
          statusStyle = "dot";
          quicklaunch = {
            searchDescriptions = true;
          };
          providers = {
            finnhub = "{{HOMEPAGE_VAR_FINNHUB_KEY}}";
          };
          layout = {
            "Watch & listen" = {
              style = "row";
              columns = 4;
            };
            Home = {
              style = "row";
              columns = 4;
            };
            "Money & life" = {
              style = "row";
              columns = 4;
            };
            "Media pipeline" = {
              style = "row";
              columns = 4;
            };
            System = {
              style = "row";
              columns = 4;
            };
          };
        };

        widgets = [
          {
            resources = {
              cpu = true;
              memory = true;
              disk = "/";
            };
          }
          {
            datetime = {
              text_size = "xl";
              format = {
                dateStyle = "long";
                timeStyle = "short";
                hourCycle = "h23";
              };
            };
          }
          {
            stocks = {
              provider = "finnhub";
              watchlist = [
                "AAPL"
                "AMD"
                "NVDA"
                "AMZN"
                "MSFT"
                "GOOGL"
              ];
            };
          }
          {
            search = {
              provider = "duckduckgo";
              target = "_blank";
            };
          }
        ];

        services = [
          {
            "Watch & listen" =
              lib.optionals jellyfin [
                {
                  Jellyfin = {
                    description = "Movies & TV";
                    icon = "jellyfin.png";
                    href = "https://jellyfin.${domain}";
                    siteMonitor = "https://jellyfin.${domain}";
                    widget = {
                      type = "jellyfin";
                      version = 2;
                      url = "http://${net.containers.mediaPlay.localAddress}:8096";
                      key = "{{HOMEPAGE_VAR_JELLYFIN_KEY}}";
                      enableBlocks = true;
                      fields = [
                        "movies"
                        "series"
                        "episodes"
                      ];
                    };
                  };
                }
              ]
              ++ [
                {
                  Navidrome = {
                    description = "Music";
                    icon = "navidrome.png";
                    href = "https://navidrome.${domain}";
                    siteMonitor = "https://navidrome.${domain}";
                    widget = {
                      type = "navidrome";
                      url = "http://${net.containers.mediaPlay.localAddress}:4533";
                      user = "homepage";
                      token = "{{HOMEPAGE_VAR_NAVIDROME_TOKEN}}";
                      salt = "{{HOMEPAGE_VAR_NAVIDROME_SALT}}";
                    };
                  };
                }
                {
                  Audiobookshelf = {
                    description = "Books & podcasts";
                    icon = "audiobookshelf.png";
                    href = "https://audiobookshelf.${domain}";
                    siteMonitor = "https://audiobookshelf.${domain}";
                    widget = {
                      type = "audiobookshelf";
                      url = "http://${ip.audiobookshelf}:8080";
                      key = "{{HOMEPAGE_VAR_AUDIOBOOKSHELF_KEY}}";
                      fields = [
                        "books"
                        "booksDuration"
                      ];
                    };
                  };
                }
              ]
              ++ lib.optionals (quadlet ? seerr) [
                {
                  Seerr = {
                    description = "Media requests";
                    icon = "overseerr.png";
                    href = "https://seerr.${domain}";
                    siteMonitor = "https://seerr.${domain}";
                    widget = {
                      type = "seerr";
                      url = "http://${ip.seerr}:5055";
                      key = "{{HOMEPAGE_VAR_SEERR_KEY}}";
                    };
                  };
                }
              ]
              ++ [
                {
                  "Music Assistant" = {
                    description = "Whole-home audio";
                    icon = "music-assistant.png";
                    href = "https://ma.${domain}";
                    siteMonitor = "https://ma.${domain}";
                    widget = haWidget // {
                      custom = [
                        {
                          template = "{{ integration_entities('music_assistant') | select('is_state', 'playing') | list | count }}";
                          label = "Playing";
                        }
                        {
                          template = "{{ integration_entities('music_assistant') | select('match', 'media_player\\.') | list | count }}";
                          label = "Speakers";
                        }
                      ];
                    };
                  };
                }
              ];
          }
          {
            Home = [
              {
                "Home Assistant" = {
                  description = "Smart home";
                  icon = "home-assistant.png";
                  href = "https://ha.${domain}";
                  siteMonitor = "https://ha.${domain}";
                  widget = haWidget // {
                    custom = [
                      {
                        template = "{{ states.person | selectattr('state', 'eq', 'home') | list | count }} / {{ states.person | list | count }}";
                        label = "people home";
                      }
                      {
                        template = "{{ states.light | selectattr('state', 'eq', 'on') | list | count }} / {{ states.light | list | count }}";
                        label = "lights on";
                      }
                      {
                        template = "{{ states('alarm_control_panel.vasudha_secure') | replace('_', ' ') | capitalize }}";
                        label = "alarm";
                      }
                    ];
                  };
                };
              }
              {
                Frigate = {
                  description = "Cameras";
                  icon = "frigate.png";
                  href = "https://nvr.${domain}";
                  siteMonitor = "https://nvr.${domain}";
                  widget = {
                    type = "frigate";
                    url = "http://${net.containers.homeAuto.localAddress}:80";
                    # Dedicated viewer-role account, no config/settings access.
                    username = "homepage";
                    password = "{{HOMEPAGE_VAR_FRIGATE_PASSWORD}}";
                    fields = [
                      "cameras"
                      "uptime"
                    ];
                  };
                };
              }
              {
                "Zigbee2MQTT" = {
                  description = "Zigbee devices";
                  icon = "zigbee2mqtt.png";
                  href = "https://z2m.${domain}";
                  siteMonitor = "https://z2m.${domain}";
                  widget = haWidget // {
                    custom = [
                      {
                        template = "{% set ns = namespace(d=[]) %}{% for e in integration_entities('mqtt') if is_state(e, 'unavailable') %}{% set ns.d = ns.d + [device_id(e)] %}{% endfor %}{{ ns.d | reject('none') | unique | list | count }}";
                        label = "Offline";
                      }
                      {
                        template = "{{ integration_entities('mqtt') | map('device_id') | reject('none') | unique | list | count }}";
                        label = "Devices";
                      }
                    ];
                  };
                };
              }
              {
                "RF Bridge" = {
                  description = "RF remotes";
                  icon = "tasmota.png";
                  href = "http://192.168.1.32";
                };
              }
            ];
          }
          {
            "Money & life" = [
              {
                "Actual Budget" = {
                  description = "Budget";
                  icon = "actual-budget.png";
                  href = "https://actualbudget.${domain}";
                  siteMonitor = "https://actualbudget.${domain}";
                };
              }
              {
                Ghostfolio = {
                  description = "Investments";
                  icon = "ghostfolio.png";
                  href = "https://ghostfolio.${domain}";
                  siteMonitor = "https://ghostfolio.${domain}";
                  widget = {
                    type = "ghostfolio";
                    url = "http://${ip.ghostfolio}:3333";
                    key = "{{HOMEPAGE_VAR_GHOSTFOLIO_TOKEN}}";
                  };
                };
              }
              {
                Wealthfolio = {
                  description = "Returns, spending & FIRE";
                  icon = "wealthfolio.png";
                  href = "https://wealthfolio.${domain}";
                  siteMonitor = "https://wealthfolio.${domain}";
                };
              }
              {
                Vaultwarden = {
                  description = "Passwords";
                  icon = "vaultwarden.png";
                  href = "https://vault.${domain}";
                  siteMonitor = "https://vault.${domain}/alive";
                };
              }
            ]
            ++ lib.optionals (config.systemd.services ? fitness) [
              {
                Fitness = {
                  description = "Training log";
                  icon = "mdi-dumbbell";
                  href = "https://fitness.${domain}";
                  siteMonitor = "https://fitness.${domain}/healthz";
                };
              }
            ];
          }
          {
            "Media pipeline" = [
              {
                Prowlarr = {
                  description = "Indexer management";
                  icon = "prowlarr.png";
                  href = "https://prowlarr.${domain}";
                  siteMonitor = "https://prowlarr.${domain}";
                  widget = {
                    type = "prowlarr";
                    url = "http://${ip.prowlarr}:9696";
                    key = "{{HOMEPAGE_VAR_PROWLARR_KEY}}";
                  };
                };
              }
              {
                # No dedicated Homepage widget for AIOStreams yet, plain link.
                AIOStreams = {
                  description = "Stremio streaming addon";
                  icon = "mdi-television-play";
                  href = "https://aiostreams.${domain}";
                  siteMonitor = "https://aiostreams.${domain}";
                };
              }
              {
                # No dedicated Homepage widget for AIOMetadata, plain link.
                AIOMetadata = {
                  description = "Stremio metadata addon";
                  icon = "mdi-database-search";
                  href = "https://aiometadata.${domain}";
                  siteMonitor = "https://aiometadata.${domain}";
                };
              }
            ]
            ++ lib.optionals (quadlet ? radarr && quadlet ? sonarr) [
              {
                Radarr = {
                  description = "Movie management";
                  icon = "radarr.png";
                  href = "https://radarr.${domain}";
                  siteMonitor = "https://radarr.${domain}";
                  widget = {
                    type = "radarr";
                    url = "http://${ip.radarr}:7878";
                    key = "{{HOMEPAGE_VAR_RADARR_KEY}}";
                  };
                };
              }
            ]
            ++ lib.optionals (quadlet ? radarr && quadlet ? sonarr) [
              {
                Sonarr = {
                  description = "TV show management";
                  icon = "sonarr.png";
                  href = "https://sonarr.${domain}";
                  siteMonitor = "https://sonarr.${domain}";
                  widget = {
                    type = "sonarr";
                    url = "http://${ip.sonarr}:8989";
                    key = "{{HOMEPAGE_VAR_SONARR_KEY}}";
                  };
                };
              }
            ]
            ++ lib.optionals (quadlet ? lidarr) [
              {
                Lidarr = {
                  description = "Music management";
                  icon = "lidarr.png";
                  href = "https://lidarr.${domain}";
                  siteMonitor = "https://lidarr.${domain}";
                  widget = {
                    type = "lidarr";
                    url = "http://${ip.lidarr}:8686";
                    key = "{{HOMEPAGE_VAR_LIDARR_KEY}}";
                  };
                };
              }
            ]
            ++ lib.optionals (config.virtualisation.quadlet.containers ? bazarr) [
              {
                Bazarr = {
                  description = "Subtitle management";
                  icon = "bazarr.png";
                  href = "https://bazarr.${domain}";
                  siteMonitor = "https://bazarr.${domain}";
                  widget = {
                    type = "bazarr";
                    url = "http://${ip.bazarr}:6767";
                    key = "{{HOMEPAGE_VAR_BAZARR_KEY}}";
                  };
                };
              }
            ]
            ++ lib.optionals (quadlet ? aurral) [
              {
                Aurral = {
                  description = "Music management";
                  icon = "aurral.png";
                  href = "https://aurral.${domain}";
                  siteMonitor = "https://aurral.${domain}";
                  widget = {
                    type = "customapi";
                    url = "http://${ip.aurral}:3001/api/library/downloads/active";
                    headers.X-Api-Key = "{{HOMEPAGE_VAR_AURRAL_KEY}}";
                    mappings = [
                      {
                        field = "albums";
                        label = "Albums downloading";
                        format = "size";
                      }
                      {
                        field = "tracks";
                        label = "Tracks downloading";
                        format = "size";
                      }
                    ];
                  };
                };
              }
            ]
            ++ [
              {
                Bookshelf = {
                  description = "Book tracking";
                  icon = "mdi-book-open-page-variant";
                  href = "https://bookshelf.${domain}";
                  siteMonitor = "https://bookshelf.${domain}";
                  widget = {
                    type = "readarr";
                    url = "http://${ip.bookshelf}:8787";
                    key = "{{HOMEPAGE_VAR_BOOKSHELF_KEY}}";
                  };
                };
              }
              {
                SABnzbd = {
                  description = "Usenet downloader";
                  icon = "sabnzbd.png";
                  href = "https://sabnzbd.${domain}";
                  siteMonitor = "https://sabnzbd.${domain}";
                  widget = {
                    type = "sabnzbd";
                    url = "http://${ip.sabnzbd}:8080";
                    key = "{{HOMEPAGE_VAR_SABNZBD_KEY}}";
                  };
                };
              }
              {
                Slskd = {
                  description = "Soulseek client";
                  icon = "slskd.png";
                  href = "https://slskd.${domain}";
                  siteMonitor = "https://slskd.${domain}";
                  widget = {
                    type = "slskd";
                    url = "http://${ip.slskd}:5030";
                    key = "{{HOMEPAGE_VAR_SLSKD_KEY}}";
                    fields = [
                      "downloads"
                      "uploads"
                    ];
                  };
                };
              }
            ]
            ++ lib.optionals (config.virtualisation.quadlet.containers ? maintainerr) [
              {
                Maintainerr = {
                  description = "Library cleanup automation";
                  icon = "maintainerr.png";
                  href = "https://maintainerr.${domain}";
                  siteMonitor = "https://maintainerr.${domain}";
                };
              }
            ];
          }
          {
            System = [
              {
                Grafana = {
                  description = "Metrics dashboards";
                  icon = "grafana.png";
                  href = "https://grafana.${domain}";
                  siteMonitor = "https://grafana.${domain}";
                  widget = {
                    type = "grafana";
                    version = 2;
                    url = "http://${net.containers.monitoring.localAddress}:3001";
                    username = "{{HOMEPAGE_VAR_GRAFANA_USER}}";
                    password = "{{HOMEPAGE_VAR_GRAFANA_PASSWORD}}";
                  };
                };
              }
              {
                Prometheus = {
                  description = "Metrics collection";
                  icon = "prometheus.png";
                  siteMonitor = "http://${net.containers.monitoring.localAddress}:9090";
                  widget = {
                    type = "prometheus";
                    url = "http://${net.containers.monitoring.localAddress}:9090";
                  };
                };
              }
              {
                "AdGuard Home" = {
                  description = "DNS filtering & ad blocking";
                  icon = "adguard-home.png";
                  href = "https://dns.${domain}";
                  siteMonitor = "https://dns.${domain}";
                  widget = {
                    type = "adguard";
                    url = "https://dns.${domain}";
                    username = "{{HOMEPAGE_VAR_ADGUARD_USER}}";
                    password = "{{HOMEPAGE_VAR_ADGUARD_PASSWORD}}";
                  };
                };
              }
              {
                "AdGuard (surasa)" = {
                  description = "Secondary DNS resolver";
                  icon = "adguard-home.png";
                  href = "https://192.168.1.39";
                  siteMonitor = "https://192.168.1.39";
                  widget = {
                    type = "adguard";
                    url = "https://192.168.1.39";
                    username = "{{HOMEPAGE_VAR_ADGUARD_USER}}";
                    password = "{{HOMEPAGE_VAR_ADGUARD_PASSWORD}}";
                  };
                };
              }
              {
                Tailscale = {
                  description = "Mesh VPN";
                  icon = "tailscale.png";
                  href = "https://login.tailscale.com/admin/machines";
                  siteMonitor = "https://login.tailscale.com/admin/machines";
                  widget = {
                    type = "tailscale";
                    deviceid = "{{HOMEPAGE_VAR_TAILSCALE_DEVICE_ID}}";
                    key = "{{HOMEPAGE_VAR_TAILSCALE_KEY}}";
                  };
                };
              }
              {
                Authelia = {
                  description = "SSO identity provider";
                  icon = "authelia.png";
                  href = "https://auth.${domain}";
                  siteMonitor = "https://auth.${domain}";
                  widget = {
                    type = "prometheusmetric";
                    url = "http://${net.containers.monitoring.localAddress}:9090";
                    metrics = [
                      {
                        label = "Failed logins (24h)";
                        query = ''sum(increase(authelia_authn{success="false"}[24h])) or sum(up{job="authelia"}) * 0'';
                        format.type = "number";
                      }
                    ];
                  };
                };
              }
              {
                Fail2ban = {
                  description = "Intrusion prevention";
                  icon = "mdi-shield-lock";
                  siteMonitor = "http://${net.containers.monitoring.hostAddress}:9191/metrics";
                  widget = {
                    type = "prometheusmetric";
                    url = "http://${net.containers.monitoring.localAddress}:9090";
                    metrics = [
                      {
                        label = "Banned";
                        query = ''sum(f2b_jail_banned_current) or sum(up{job="fail2ban"}) * 0'';
                        format.type = "number";
                      }
                    ];
                  };
                };
              }
            ];
          }
        ];
      };

      services.nginx.virtualHosts."home.${domain}" = flakeLib.nginx.mkProxyVhost {
        domain = domain;
        cidrs = net.nginxAllowCidrs;
        upstream = "http://127.0.0.1:${toString listenPort}";
        forwardAuth = true;
      };
    };
}
