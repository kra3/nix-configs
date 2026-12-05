{
  flake.nixosModules.services-speedtest =
    { config, pkgs, ... }:
    let
      run = pkgs.writeShellApplication {
        name = "speedtest-mqtt";
        runtimeInputs = [
          pkgs.ookla-speedtest
          pkgs.jq
          pkgs.mosquitto
        ];
        text = ''
          speedtest --accept-license --accept-gdpr -f json |
            jq -c '{
              download: (.download.bandwidth * 8 / 1e5 | round / 10),
              upload: (.upload.bandwidth * 8 / 1e5 | round / 10),
              ping: (.ping.latency * 10 | round / 10),
              jitter: (.ping.jitter * 10 | round / 10),
              packet_loss: .packetLoss,
              server: "\(.server.name), \(.server.location)",
              url: .result.url
            }' |
            XDG_CONFIG_HOME="$CREDENTIALS_DIRECTORY" mosquitto_pub -t sutala/speedtest -r -s
        '';
      };
    in
    {
      systemd.services.speedtest-mqtt = {
        description = "Measure the internet line with Ookla speedtest and publish to MQTT";
        after = [ "network-online.target" ];
        wants = [ "network-online.target" ];
        environment = {
          HOME = "/tmp";
        };
        serviceConfig = {
          Type = "oneshot";
          DynamicUser = true;
          LoadCredential = [ "mosquitto_pub:${config.sops.templates."mosquitto_pub".path}" ];
          ExecStart = "${run}/bin/speedtest-mqtt";
        };
      };

      systemd.timers.speedtest-mqtt = {
        wantedBy = [ "timers.target" ];
        timerConfig = {
          OnCalendar = "*-*-* 00/6:17:00";
          RandomizedDelaySec = "10m";
        };
      };
    };
}
