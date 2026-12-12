{
  flake.nixosModules.services-virtualisation-podman =
    { config, ... }:
    {
      virtualisation.podman = {
        enable = true;
        dockerSocket.enable = true;
        autoPrune = {
          enable = true;
          flags = [ "--all" ];
          dates = "daily";
        };
      };

      virtualisation.oci-containers.backend = "podman";

      systemd.user.services.podman-prune = {
        unitConfig.ConditionUser = "kra3";
        path = [ config.virtualisation.podman.package ];
        script = "podman system prune -f --all";
        serviceConfig.Type = "oneshot";
      };
      systemd.user.timers.podman-prune = {
        unitConfig.ConditionUser = "kra3";
        wantedBy = [ "timers.target" ];
        timerConfig = {
          OnCalendar = "weekly";
          Persistent = true;
        };
      };
    };
}
