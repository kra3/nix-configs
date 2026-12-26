{
  flake.nixosModules.containers-home-auto-home-assistant-container =
    {
      config,
      flakeLib,
      flakeModules,
      lib,
      pkgs,
      ...
    }:
    let
      network = config.virtualisation.quadlet.networks.home-auto;
      macvlan = config.virtualisation.quadlet.networks.home-auto-macvlan;
      pins = flakeLib.ha-pins pkgs;
      haData = "/srv/appdata/home-auto/home-assistant/data";
      haConfig = ../../../services/home-automation/home-assistant/ha-config;
      localVersion = builtins.substring 0 12 (builtins.hashString "sha256" "${haConfig + "/www"}");
      www = pkgs.runCommand "ha-www" { } ''
        cp -r ${haConfig + "/www"} $out
        chmod -R u+w $out
        find $out -name '*.js' -exec sed -i 's/@localVersion@/${localVersion}/g' {} +
      '';
      lovelace = pkgs.replaceVars (haConfig + "/lovelace.yaml") (
        pins.frontendVersions // { inherit localVersion; }
      );
      configuration = pkgs.replaceVars (haConfig + "/configuration.yaml") {
        inherit (pins.frontendVersions) card-mod;
      };
      videoStack =
        config.virtualisation.quadlet.containers ? radarr
        && config.virtualisation.quadlet.containers ? sonarr
        && (config.containers.media-play.config.services.declarative-jellyfin.enable or false);
      packages = lib.cleanSourceWith {
        src = haConfig + "/packages";
        filter = path: _: videoStack || baseNameOf path != "media_video.yaml";
      };
    in
    {
      imports = [ flakeModules.nixos.services-home-automation-home-assistant ];

      virtualisation.quadlet.containers.home-assistant =
        lib.recursiveUpdate
          (
            {
              containerConfig = {
                networks = [
                  "${network.ref}:ip=10.3.2.10,interface_name=eth0"
                  "${macvlan.ref}:ip=192.168.1.33,mac=02:42:c0:a8:01:21,interface_name=eth1"
                ];
                dns = [ "10.3.2.1" ];
                # Bypasses macvlan isolation by forcing host domains to the bridge gateway
                addHosts = [
                  "ma.${config.vars.acme.domain}:10.3.2.1"
                  "jellyfin.${config.vars.acme.domain}:10.3.2.1"
                  "navidrome.${config.vars.acme.domain}:10.3.2.1"
                  "dns.${config.vars.acme.domain}:10.3.2.1"
                  "dns2.${config.vars.acme.domain}:192.168.1.39"
                  "nvr.${config.vars.acme.domain}:10.3.2.1"
                  "mqtt.${config.vars.acme.domain}:10.3.2.1"
                  "ht:192.168.1.75"
                  "home-theater:192.168.1.75"
                  "radarr.${config.vars.acme.domain}:10.3.2.1"
                  "aurral.${config.vars.acme.domain}:10.3.2.1"
                  "lidarr.${config.vars.acme.domain}:10.3.2.1"
                  "sonarr.${config.vars.acme.domain}:10.3.2.1"
                  "sabnzbd.${config.vars.acme.domain}:10.3.2.1"
                  "seerr.${config.vars.acme.domain}:10.3.2.1"
                  "aiostreams.${config.vars.acme.domain}:10.3.2.1"
                  "auth.${config.vars.acme.domain}:10.3.2.1"
                ];
                volumes = [
                  "${haData}:/config"
                  "${configuration}:/config/configuration.yaml:ro"
                  "${../../../services/home-automation/home-assistant/ha-config/automations}:/config/automations:ro"
                  "${lovelace}:/config/lovelace.yaml:ro"
                  "${../../../services/home-automation/home-assistant/ha-config/dashboards}:/config/dashboards:ro"
                  "${packages}:/config/packages:ro"
                  "${../../../services/home-automation/home-assistant/ha-config/blueprints}:/config/blueprints:ro"
                  "${../../../services/home-automation/home-assistant/ha-config/custom_templates}:/config/custom_templates:ro"
                  "${../../../services/home-automation/home-assistant/ha-config/themes}:/config/themes:ro"
                  "${../../../services/home-automation/home-assistant/ha-config/scripts.yaml}:/config/scripts.yaml:ro"
                  "${www}/health-metric-card.js:/config/www/health-metric-card.js:ro"
                  "${www}/download-control-card.js:/config/www/download-control-card.js:ro"
                  "${www}/home-hero-card.js:/config/www/home-hero-card.js:ro"
                  "${www}/popup-tile-card.js:/config/www/popup-tile-card.js:ro"
                  "${www}/outdoor-card.js:/config/www/outdoor-card.js:ro"
                  "${www}/trip-card.js:/config/www/trip-card.js:ro"
                  "${www}/status-row-card.js:/config/www/status-row-card.js:ro"
                  "${www}/laundry-machine-card.js:/config/www/laundry-machine-card.js:ro"
                  "${www}/scene-picker-card.js:/config/www/scene-picker-card.js:ro"
                  "${www}/light-logic-card.js:/config/www/light-logic-card.js:ro"
                  "${www}/mode-switch-card.js:/config/www/mode-switch-card.js:ro"
                  "${www}/comfort-card.js:/config/www/comfort-card.js:ro"
                  "${www}/maintenance-cards.js:/config/www/maintenance-cards.js:ro"
                  "${www}/climate-room-card.js:/config/www/climate-room-card.js:ro"
                  "${www}/security-status-card.js:/config/www/security-status-card.js:ro"
                  "${www}/tv-icons:/config/www/tv-icons:ro"
                  "${www}/receiver-tint.js:/config/www/receiver-tint.js:ro"
                  "${www}/ds:/config/www/ds:ro"
                  "${config.sops.secrets."home-assistant/floorplan.png".path}:/config/www/floorplan.png:ro"
                  "${config.sops.templates."home-assistant/secrets.yaml".path}:/config/secrets.yaml:ro"
                  "/run/dbus:/run/dbus:ro"
                ]
                ++ lib.mapAttrsToList (n: drv: "${drv}:/config/custom_components/${n}:ro") pins.integrations
                ++ lib.mapAttrsToList (n: drv: "${drv}:/config/www/community/${n}:ro") pins.frontend
                ++ [
                  "${haData}/custom_components/scene_presets/userdata:/config/custom_components/scene_presets/userdata"
                ];
                addCapabilities = [
                  "NET_ADMIN"
                  "NET_RAW"
                ];
                # Safety ceiling, not a tuned limit — bounds a runaway integration
                # (BLE reconnect storms, etc.) so it can't starve the host.
                memory = "2g";
                podmanArgs = [ "--cpus=2" ];
                stopTimeout = 60;
                # Retries internally so podman's immediate first probe (before HA's port is up) doesn't fail nixos-rebuild switch.
                healthCmd = "i=0; while [ $i -lt 12 ]; do python3 -c \"import urllib.request as u; u.urlopen('http://localhost:8123/manifest.json', timeout=2)\" && exit 0; sleep 2; i=$((i+1)); done; exit 1";
                healthInterval = "1m";
                healthRetries = 3;
                healthStartPeriod = "2m";
                healthTimeout = "55s";
              };
            }
            // flakeLib.quadlet.mkNetworkDeps {
              networkServices = [
                "home-auto-network.service"
                "home-auto-macvlan-network.service"
              ];
              extraAfter = [ "postgresql-set-passwords.service" ];
            }
          )
          {
            # Watchman skips files whose mtime is older than its last scan and Nix store files never change, so drop its parse cache on every start.
            serviceConfig.ExecStartPre = [
              "${pkgs.coreutils}/bin/rm -f /srv/appdata/home-auto/home-assistant/data/.storage/watchman_v2.db /srv/appdata/home-auto/home-assistant/data/.storage/watchman_v2.db-wal /srv/appdata/home-auto/home-assistant/data/.storage/watchman_v2.db-shm"
            ];
          };

      services.nginx.virtualHosts."ha.${config.vars.acme.domain}" =
        let
          vhost = flakeLib.nginx.mkProxyVhost {
            domain = config.vars.acme.domain;
            cidrs = config.vars.network.nginxAllowCidrs;
            upstream = "http://127.0.0.1:8123";
            vhostExtraConfig = ''
              client_max_body_size 500m;
              rewrite ^/api/frigate/([^/]+)/var/lib/frigate/(.*)$ /api/frigate/$1/$2 last;
            '';
            locationExtraConfig = ''
              proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
              proxy_set_header X-Forwarded-Proto $scheme;
              proxy_set_header X-Forwarded-Host $host;
            '';
          };
        in
        vhost
        // {
          locations = vhost.locations // {
            # Webhook ids are credentials and sit in the path: keep them out of nginx logs (shipped to Loki).
            "/api/webhook/" = vhost.locations."/" // {
              extraConfig = vhost.locations."/".extraConfig + ''
                access_log off;
                error_log /dev/null;
              '';
            };
          };
        };

      # TCP proxy so HA pod (and any host-side client) can reach mosquitto in nspawn home-auto
      # via the bridge gw 10.3.2.1:1883 — same pattern as *arr nginx vhosts.
      # LAN clients reach mosquitto via existing DNAT on lanIf (profiles/home-automation/server.nix forwardPorts);
      # those packets are rewritten in PREROUTING and never hit this listener.
      services.nginx.streamConfig = ''
        server {
          listen 1883;
          proxy_pass ${config.vars.network.containers.homeAuto.localAddress}:1883;
          proxy_timeout 1h;
        }
      '';

      sops.templates."home-assistant/secrets.yaml" = {
        restartUnits = [ "home-assistant.service" ];
        owner = "root";
        group = "root";
        mode = "0400";
        content = ''
          homeassistant_latitude: ${config.sops.placeholder."homeassistant.latitude"}
          homeassistant_longitude: ${config.sops.placeholder."homeassistant.longitude"}
          mosquitto_pwd: ${config.sops.placeholder."mqtt.password"}
          adguard_user: "${config.sops.placeholder."dns.adguard.username"}"
          adguard_password: "${config.sops.placeholder."homepage.adguard_password"}"
          alarm_code: ${config.sops.placeholder."homeassistant.alarm_code"}
          notify_webhook_id: ${config.sops.placeholder."homeassistant.notify_webhook_id"}
          telegram_send_url: "https://api.telegram.org/bot${
            config.sops.placeholder."monitoring.grafana.telegram_bot_token"
          }/sendMessage"
          telegram_message_payload: '{"chat_id": "${
            config.sops.placeholder."monitoring.grafana.telegram_chat_id"
          }", "link_preview_options": {"is_disabled": true}, "text": {{ ((title | string | truncate(100, true)) ~ "\n" ~ (message | string | truncate(1500, true))) | tojson }}}'
          camera_announce_bearer: "Bearer ${config.sops.placeholder."surveillance.camera_announce.token"}"
          recorder_db_url: postgresql://hass:${config.sops.placeholder."db.hass_password"}@10.3.2.1/hass
          resrobot_trip_url: "https://api.resrobot.se/v2.1/trip?format=json&searchForArrival={{ for_arrival | default(0) }}&accessId=${
            config.sops.placeholder."trafiklab.resrobot_key"
          }&originCoordLat={{ origin_lat }}&originCoordLong={{ origin_lon }}&destCoordLat={{ dest_lat }}&destCoordLong={{ dest_lon }}&date={{ date }}&time={{ time }}{{ extra | default }}"
          trafiklab_departures_url: "https://realtime-api.trafiklab.se/v1/departures/{{ stop }}/{{ when }}?key=${
            config.sops.placeholder."trafiklab.realtime_key"
          }"
        ''
        + lib.optionalString (config.virtualisation.quadlet.containers ? aurral) ''
          music_queue_url: https://aurral.${config.vars.acme.domain}/api/library/downloads/active
          music_queue_api_key: ${config.sops.placeholder."media.aurral.api_key"}
        ''
        + lib.optionalString (config.virtualisation.quadlet.containers ? lidarr) ''
          music_queue_url: https://lidarr.${config.vars.acme.domain}/api/v1/queue?pageSize=1
          music_queue_api_key: ${config.sops.placeholder."media.lidarr.api_key"}
        ''
        + lib.optionalString (config.virtualisation.quadlet.containers ? radarr) ''
          radarr_api_key: ${config.sops.placeholder."media.radarr.api_key"}
        ''
        + lib.optionalString (config.virtualisation.quadlet.containers ? sonarr) ''
          sonarr_api_key: ${config.sops.placeholder."media.sonarr.api_key"}
        ''
        + lib.optionalString (config.sops.secrets ? "music-assistant.sync_token") ''
          ma_api_auth: 'Bearer ${config.sops.placeholder."music-assistant.sync_token"}'
        ''
        + lib.optionalString (config.virtualisation.quadlet.containers ? aiostreams) ''
          aiostreams_auth_header: 'MediaBrowser Token="${
            config.sops.placeholder."media.aiostreams.jellyfin_api_key"
          }"'
        ''
        +
          lib.optionalString
            (config.containers.media-play.config.services.declarative-jellyfin.enable or false)
            ''
              jellyfin_auth_header: 'MediaBrowser Token="${
                config.sops.placeholder."media.jellyfin.apikeys.seerr"
              }"'
            '';
      };

      # The recorder never purges long-term statistics on its own.
      systemd.services.hass-statistics-prune = {
        description = "Delete Home Assistant hourly statistics older than 2 years";
        after = [ "postgresql.service" ];
        requires = [ "postgresql.service" ];
        serviceConfig = {
          Type = "oneshot";
          User = "postgres";
        };
        script = ''
          ${lib.getExe' config.services.postgresql.package "psql"} -d hass -c \
            "DELETE FROM statistics WHERE start_ts < extract(epoch FROM now() - interval '2 years')"
        '';
      };
      systemd.timers.hass-statistics-prune = {
        wantedBy = [ "timers.target" ];
        timerConfig = {
          OnCalendar = "weekly";
          Persistent = true;
        };
      };

      sops.secrets."home-assistant/floorplan.png" = {
        sopsFile = ../../../../secrets/floorplan.png;
        format = "binary";
        owner = "root";
        group = "root";
        mode = "0400";
      };

      sops.secrets."homeassistant.latitude" = {
        owner = "root";
        group = "root";
        mode = "0400";
      };

      sops.secrets."homeassistant.longitude" = {
        owner = "root";
        group = "root";
        mode = "0400";
      };

      sops.secrets."homeassistant.alarm_code" = {
        owner = "root";
        group = "root";
        mode = "0400";
      };

      sops.secrets."homeassistant.notify_webhook_id".restartUnits = [ "home-assistant.service" ];
      sops.secrets."monitoring.grafana.telegram_bot_token".restartUnits = [ "home-assistant.service" ];
      sops.secrets."monitoring.grafana.telegram_chat_id".restartUnits = [ "home-assistant.service" ];
      sops.secrets."trafiklab.resrobot_key" = { };
      sops.secrets."trafiklab.realtime_key" = { };

      # No bind-mount: pasted by hand into the hass-oidc-auth integration's UI.
      sops.secrets."homeassistant.oidc_client_secret" = { };

      # No bind-mount: pasted by hand into the OpenWeatherMap integration's UI
      # (config-flow only, YAML setup was removed upstream) -- kept here as an
      # encrypted backup of the key.
      sops.secrets."homeassistant.openweathermap_api_key" = { };
    };
}
