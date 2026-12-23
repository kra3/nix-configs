{
  flake.nixosModules.services-media-acquisition-aurral =
    { config, flakeLib, ... }:
    {
      virtualisation.quadlet.containers.aurral.containerConfig =
        flakeLib.quadlet.mkHealthCheck { port = 3001; }
        // {
          image = "ghcr.io/lklynet/aurral:3.5.2@sha256:3d00eb6d6d83842a39e511586b8bc292b46baabc1d55b2f998625e23354851ef";
          user = "1000:2000";
          logDriver = "journald";
          dropCapabilities = [ "ALL" ];
          # The image ships neither wget nor curl.
          healthCmd = "i=0; while [ $i -lt 12 ]; do node -e \"fetch('http://localhost:3001/api/health/live').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\" && exit 0; sleep 2; i=$((i+1)); done; exit 1";
        };

      environment.etc."alloy/aurral.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "aurral";
        hostName = config.networking.hostName;
      };
    };
}
