{
  flake.nixosModules.containers-media-mgmt-stremio-extra =
    {
      config,
      flakeLib,
      pkgs,
      ...
    }:
    let
      network = config.virtualisation.quadlet.networks.media-mgmt;
      ip = config.vars.network.podmanAddresses.stremio-extra;

      retry = "clearTimeout(global.retry); global.retry = setTimeout(scrape, 3600000);";

      addon = pkgs.buildNpmPackage {
        pname = "stremio-extra";
        version = "1.0.0-unstable-2025-11-29";
        src = pkgs.fetchFromGitHub {
          owner = "rleroi";
          repo = "Stremio-StashDB";
          rev = "73cdc876fe52ca1be54ad3af63841cf5b3692bea";
          hash = "sha256-7eOGeIR/dCj6IdjD9KbTcaY3hJ79ZP3u+Z0fmw8g31w=";
        };
        npmDepsHash = "sha256-FpWoSjyChrOT4zyvKCeTalh0hG67y9tsPaKYR5r1sR0=";
        dontNpmBuild = true;
        postPatch = ''
          substituteInPlace src/index.js --replace-fail \
            'parseConfig(args.config)' \
            '{ easynewsUsername: process.env.EASYNEWS_USERNAME, easynewsPassword: process.env.EASYNEWS_PASSWORD }' \
            --replace-fail \
            "require('dotenv').config();" \
            "require('axios').defaults.timeout = 30000;" \
            --replace-fail \
            '.then(({ server }) => {' \
            '.then(({ server }) => {
              server.on("connection", (s) => {
                if (s.remoteAddress?.replace("::ffff:", "") !== process.env.ALLOWED_CLIENT) s.destroy();
              });'
          substituteInPlace src/services/easynews.js --replace-fail \
            '//''${username}:''${password}@' \
            '//''${encodeURIComponent(username)}:''${encodeURIComponent(password)}@' \
            --replace-fail \
            '":`, error.message);' \
            '":`, error.message); if ([401, 403].includes(error.response?.status)) throw error;'
          substituteInPlace src/services/scraper.js --replace-fail \
            "'Scrape error:', error)" \
            "'Scrape error:', error.message); ${retry}" \
            --replace-fail \
            "cache.clear();" \
            "const old = cache.getAll();" \
            --replace-fail \
            "console.log('Cache cleared');" "" \
            --replace-fail \
            'scenes.length === 0' 'scenes.length < targetCount' \
            --replace-fail \
            "console.log('No scenes to process');" \
            "console.error('Incomplete scene list'); ${retry}" \
            --replace-fail \
            'cache.set(scene.id' \
            'cache.data.delete(scene.id); cache.set(scene.id' \
            --replace-fail 'str.indexOf(mm)' 'str.indexOf(mm, yyIndex + 2)' \
            --replace-fail 'str.indexOf(dd)' 'str.indexOf(dd, mmIndex + 2)' \
            --replace-fail \
            'console.log(`Cache size:' \
            'if (successCount === 0) { ${retry} }
            else old.filter((s) => cache.get(s.id) === s).forEach((s) => cache.data.delete(s.id));
            console.log(`Cache size:'
        '';
      };
    in
    {
      sops.secrets."media.stremio_extra.api_key" = { };
      sops.secrets."media.aiostreams.easynews_username" = { };
      sops.secrets."media.aiostreams.easynews_password" = { };

      sops.templates."media.stremio-extra.env" = {
        restartUnits = [ "stremio-extra.service" ];
        content = ''
          STASHDB_API_KEY=${config.sops.placeholder."media.stremio_extra.api_key"}
          EASYNEWS_USERNAME=${config.sops.placeholder."media.aiostreams.easynews_username"}
          EASYNEWS_PASSWORD=${config.sops.placeholder."media.aiostreams.easynews_password"}
        '';
      };

      virtualisation.quadlet.containers.stremio-extra = {
        containerConfig = {
          image = "docker.io/library/node:24.24.0-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f";
          exec = "node /app/src/index.js";
          user = "65534:65534";
          readOnly = true;
          runInit = true;
          noNewPrivileges = true;
          dropCapabilities = [ "ALL" ];
          logDriver = "journald";
          networks = [ "${network.ref}:ip=${ip}" ];
          environments.ALLOWED_CLIENT = config.vars.network.podmanAddresses.aiostreams;
          environmentFiles = [ config.sops.templates."media.stremio-extra.env".path ];
          volumes = [
            "/etc/aio-resolv.conf:/etc/resolv.conf:ro"
            "${addon}/lib/node_modules/stremio-stashdb:/app:ro"
          ];
          memory = "256m";
          podmanArgs = [ "--cpus=1" ];
        };
      }
      // flakeLib.quadlet.mkNetworkDeps { networkServices = [ "media-mgmt-network.service" ]; };

      environment.etc."alloy/stremio-extra.alloy".text = flakeLib.observability.mkAlloyJournalSource {
        name = "stremio-extra";
        id = "stremio_extra";
        hostName = config.networking.hostName;
      };
    };
}
