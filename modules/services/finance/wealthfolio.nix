{
  flake.nixosModules.services-finance-wealthfolio =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.wealthfolio = {
        containerConfig = {
          image = "docker.io/wealthfolio/wealthfolio:3.14.1@sha256:083fc9542e855fa9f9ef67e3c67ab330bdea4ef8ff17e59f43ec722bff9c2530";
          user = "2403:2403";
          dropCapabilities = [ "ALL" ];
          # The server ignores SIGTERM as PID 1.
          runInit = true;
          # No publishPorts: see services/media/acquisition/radarr.nix — nginx
          # routes to a pinned bridge IP instead (set at the call site).
          logDriver = "journald";
          environments = {
            TZ = "UTC";
            WF_LISTEN_ADDR = "0.0.0.0:8088";
            WF_DB_PATH = "/data/wealthfolio.db";
            WF_DB_REQUIRE_ENCRYPTION = "1";
          };
          # Vendor cloud, update check and backup storage; price feeds stay reachable.
          addHosts = map (host: "${host}:0.0.0.0") [
            "wealthfolio.app"
            "api.wealthfolio.app"
            "auth.wealthfolio.app"
            "connect.wealthfolio.app"
            "connect-staging.wealthfolio.app"
            "vvalcadcvxqwligwzxaw.supabase.co"
          ];
        };
      };

      environment.etc."alloy/wealthfolio.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "wealthfolio";
        hostName = config.networking.hostName;
      };
    };
}
