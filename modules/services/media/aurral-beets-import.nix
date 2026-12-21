{
  flake.nixosModules.services-media-aurral-beets-import =
    {
      config,
      lib,
      pkgs,
      flakeLib,
      ...
    }:
    let
      python = pkgs.python3.withPackages (ps: [
        ps.beets-minimal
        ps.mediafile
      ]);
      environment = {
        PYTHONPATH = ../../home/music/beets-plugins;
        AURRAL_LIBRARY = "/srv/media/library/aurral";
        MUSIC_ROOT = "/srv/media/library/music";
        BEETSDIR_INDIAN = "/home/kra3/.config/beets-indian-film";
        BEETSDIR_WESTERN = "/home/kra3/.config/beets";
        BEETSDIR_CLASSICAL = "/home/kra3/.config/beets-classical";
        BEETS_BASE = "/run/secrets/rendered/music/beets-secrets.yaml";
        KEEP_OVERLAY = pkgs.writeText "aurral-beets-keep.yaml" ''
          import:
            duplicate_action: keep
        '';
      };
      script = pkgs.runCommand "aurral-beets-import.py" (environment // { STATE_DIRECTORY = "."; }) ''
        cp ${./aurral-beets-import.py} script.py
        ${python}/bin/python3 -m doctest script.py
        cp script.py $out
      '';
    in
    {
      systemd.services.aurral-beets-import = {
        description = "Import finished Aurral albums into the beets library";
        inherit environment;
        path = [ "/etc/profiles/per-user/kra3" ];
        serviceConfig = lib.mkMerge [
          (flakeLib.deployment-hardening.mkServiceSandbox {
            readWritePaths = [
              environment.AURRAL_LIBRARY
              environment.MUSIC_ROOT
              "/srv/appdata/media-mgmt/beets"
              "-/home/kra3/.config/beets"
              "-/home/kra3/.config/beets-indian-film"
              "-/home/kra3/.config/beets-classical"
              "-/home/kra3/.cache/beets"
            ];
          })
          {
            Type = "oneshot";
            User = "kra3";
            StateDirectory = "aurral-beets-import";
            ExecStart = "${python}/bin/python3 ${script}";
            LoadCredential = [
              "telegram-bot-token:${config.sops.secrets."monitoring.grafana.telegram_bot_token".path}"
              "telegram-chat-id:${config.sops.secrets."monitoring.grafana.telegram_chat_id".path}"
            ];
            ProtectHome = lib.mkForce "read-only";
            # Runs as the login user: RemoveIPC would wipe kra3's session IPC.
            RemoveIPC = lib.mkForce false;
            # beets' permissions plugin sets 2755 on album folders.
            RestrictSUIDSGID = lib.mkForce false;
            InaccessiblePaths = [
              "-/home/kra3/.ssh"
              "-/home/kra3/.config/sops"
              "-/home/kra3/.gnupg"
            ];
          }
        ];
      };

      systemd.tmpfiles.rules = [ "d /srv/appdata/media-mgmt/beets 2770 kra3 media - -" ];

      systemd.timers.aurral-beets-import = {
        wantedBy = [ "timers.target" ];
        timerConfig = {
          OnBootSec = "5min";
          OnUnitInactiveSec = "5min";
        };
      };
    };
}
