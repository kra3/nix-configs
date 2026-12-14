{
  flake.homeManagerModules.home-profiles-browsers =
    {
      lib,
      pkgs,
      domain,
      ...
    }:
    let
      # Renovate bumps only `version`; fail until the pin-hash workflow has refreshed url and hash.
      checkPin =
        name: pin:
        lib.throwIfNot (
          lib.hasInfix "_${lib.replaceStrings [ "." ] [ "_" ] pin.version}_" pin.url
          || lib.hasSuffix "-${pin.version}.xpi" pin.url
        ) "browser-extensions.json: url of ${name} is not version ${pin.version}" pin;
      pins = lib.mapAttrs (_: lib.mapAttrs checkPin) (lib.importJSON ./browser-extensions.json);
      mkXpi =
        pname: description:
        pkgs.nur.repos.rycee.firefox-addons.buildFirefoxXpiAddon {
          inherit pname;
          inherit (pins.firefox.${pname}) addonId version url;
          sha256 = pins.firefox.${pname}.hash;
          meta = {
            inherit description;
            homepage = "https://addons.mozilla.org/en-US/firefox/addon/${pname}/";
            license = lib.licenses.unfree;
            mozPermissions = [ ];
            platforms = lib.platforms.all;
          };
        };
      privado = mkXpi "privadovpn-web-proxy-extension" "PrivadoVPN Web Proxy Extension";
    in
    {
      programs.librewolf = {
        enable = true;
        profiles.default = {
          isDefault = true;
          # RFP normalizes content prefers-color-scheme to light for anti-fingerprinting;
          # override so sites follow the system theme like they do in Chromium.
          settings."layout.css.prefers-color-scheme.content-override" = 2;
          settings."browser.startup.homepage" = "https://home.${domain}";
          bookmarks.force = true;
          bookmarks.settings = [
            {
              name = "Toolbar";
              toolbar = true;
              bookmarks = [ ];
            }
          ];
          # HM only symlinks these xpis, so sideloaded add-ons start disabled in
          # about:addons; bitwarden is force-enabled via policies below.
          extensions.packages =
            (with pkgs.nur.repos.rycee.firefox-addons; [
              ublock-origin
              bitwarden
              privacy-badger
              facebook-container
              dashlane
              sponsorblock
              multi-account-containers
              vimium
              web-clipper-obsidian
            ])
            ++ [
              # Not packaged in NUR; built directly from AMO since Nix pins the version anyway.
              (mkXpi "sink-it-for-reddit" "Sink It for Reddit")
            ];
        };
      };
      # Force-enable Bitwarden from the Nix-pinned xpi above (not AMO), and point it
      # at the self-hosted Vaultwarden so the login screen is pre-set to it.
      programs.librewolf.policies =
        let
          bitwarden = pkgs.nur.repos.rycee.firefox-addons.bitwarden;
        in
        {
          ExtensionSettings.${bitwarden.addonId} = {
            installation_mode = "force_installed";
            install_url = "file://${bitwarden}/share/mozilla/extensions/{ec8030f7-c20a-464f-9b0e-13a3a9e97384}/${bitwarden.addonId}.xpi";
          };
          "3rdparty".Extensions.${bitwarden.addonId}.environment.base = "https://vault.${domain}";
          # Policy-only: also listing it in extensions.packages loses its all-sites access, which login needs.
          ExtensionSettings.${privado.addonId} = {
            installation_mode = "force_installed";
            install_url = "file://${privado}/share/mozilla/extensions/{ec8030f7-c20a-464f-9b0e-13a3a9e97384}/${privado.addonId}.xpi";
          };
        };
      catppuccin.librewolf.force = true;

      programs.chromium = {
        enable = true;
        package = pkgs.ungoogled-chromium;
        # ungoogled-chromium never fetches Web Store update URLs, so every entry needs a pinned crx.
        extensions = lib.mapAttrsToList (_: ext: {
          inherit (ext) id version;
          crxPath = pkgs.fetchurl { inherit (ext) url hash; };
        }) pins.chromium;
      };
      # Its theme is an unpinned Web Store id; the pinned one is in browser-extensions.json.
      catppuccin.chromium.enable = false;

      # xdg-open has no default browser without this, so apps that shell out to it
      # (e.g. Picard's "Lookup in Browser") silently do nothing.
      xdg.mimeApps = {
        enable = true;
        defaultApplications = {
          "text/html" = "librewolf.desktop";
          "x-scheme-handler/http" = "librewolf.desktop";
          "x-scheme-handler/https" = "librewolf.desktop";
          "x-scheme-handler/about" = "librewolf.desktop";
          "x-scheme-handler/unknown" = "librewolf.desktop";
        };
      };
    };
}
