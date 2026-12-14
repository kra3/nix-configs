{
  flake.homeManagerModules.home-profiles-browsers =
    { pkgs, domain, ... }:
    let
      privado = pkgs.nur.repos.rycee.firefox-addons.buildFirefoxXpiAddon {
        pname = "privadovpn-web-proxy-extension";
        version = "0.1.290";
        addonId = "mobile@privadovpn.com";
        url = "https://addons.mozilla.org/firefox/downloads/file/5374746/privadovpn_web_proxy_extension-0.1.290.xpi";
        sha256 = "sha256-862pNySFtt+974yf2TY205nq26H956THICXb16/LJb4=";
        meta = with pkgs.lib; {
          description = "PrivadoVPN Web Proxy Extension";
          homepage = "https://addons.mozilla.org/en-US/firefox/addon/privadovpn-web-proxy-extension/";
          license = licenses.unfree;
          mozPermissions = [ ];
          platforms = platforms.all;
        };
      };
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
              (pkgs.nur.repos.rycee.firefox-addons.buildFirefoxXpiAddon {
                pname = "sink-it-for-reddit";
                version = "8.9.0";
                addonId = "{09acf9ff-55d4-4366-a1a9-c9b3c8877c09}";
                url = "https://addons.mozilla.org/firefox/downloads/file/5006503/sink_it_for_reddit-8.9.0.xpi";
                sha256 = "sha256-JiZDnxJRbgyTI111GiIfGDzFl5Yk4i6mHoBsEshCofs=";
                meta = with pkgs.lib; {
                  description = "Sink It for Reddit";
                  homepage = "https://addons.mozilla.org/en-US/firefox/addon/sink-it-for-reddit/";
                  license = licenses.unfree;
                  mozPermissions = [ ];
                  platforms = platforms.all;
                };
              })
              privado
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
        extensions = [
          {
            # Bitwarden
            id = "nngceckbapebfimnlniiiahkandclblb";
            version = "2026.11.1";
            crxPath = pkgs.fetchurl {
              url = "https://clients2.googleusercontent.com/crx/blobs/AVFY1MPRsUP1j7nxc4YphQUNDc8tNOQy0Ydmi9kwxGz0g7OoGgdRF1S1KfQ0UHH8iNZkmyjqCjwmWUm3DtmBcweoO4LaylPUJ7YXnoS5zC-mH-xoJjkk03YHSlE742nYQyyxAMZSmuXOJz70Q5wgM3k8Y-tMwTWJWuIpig/NNGCECKBAPEBFIMNLNIIIAHKANDCLBLB_2026_11_1_0.crx";
              hash = "sha256-4jEqe2j1kV4TiN6NbpUsddLp/HahUcuWWJ9YTDMjJPI=";
            };
          }
          {
            # Obsidian Web Clipper
            id = "cnjifjpddelmedmihgijeibhnjfabmlf";
            version = "1.8.5";
            crxPath = pkgs.fetchurl {
              url = "https://clients2.googleusercontent.com/crx/blobs/AVFY1MP92OSqaVIG4tZRQj5Tf0DCVrQuUijvYCsLE2JmEKPtdFDbhc7AWDt-8J153VcQ2aDFHKUoV0J0EXkWgXIBwSZFo-fGpC_cezq83yB6oxhutfmqNhgsoR9r6kds-RgiAMZSmuU9NSjdAd_2OQQs2oEZaFzo3GUxVQ/CNJIFJPDDELMEDMIHGIJEIBHNJFABMLF_1_8_5_0.crx";
              hash = "sha256-B85u34Mb8m4Q+hM3hotCaAswI6TRVJICyhSqttv3Dnk=";
            };
          }
          {
            # PrivadoVPN Web Proxy
            id = "elkmccljgcbciiioemohbgjhmackgmim";
            version = "0.1.290";
            crxPath = pkgs.fetchurl {
              url = "https://clients2.googleusercontent.com/crx/blobs/AVFY1MNL6d_vFls4VLh6f1t9N4o_0GmwI7j3fUMAxRkH6NNebl3s8tMrc9b80Vkw8b7kx_HUUHkYqhHcdG60ofte91g3uDYjfFT0sofsCS00Ha2Z0tGS4_YOE1rK5YtFJecAxlKa5UK7Wc5aOwyVntDmNa4lTOJUtPBR/ELKMCCLJGCBCIIIOEMOHBGJHMACKGMIM_0_1_290_0.crx";
              hash = "sha256-c7hR9VuKoGaK88zyh5sVsFXHVE0bO2WSzWvNQtKt6cU=";
            };
          }
        ];
      };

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
