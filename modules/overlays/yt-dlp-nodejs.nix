{
  # deno's rusty-v8 fails to build from source on nixos-26.05 and isn't cached; Node.js is a supported yt-dlp JS runtime.
  flake.overlays.yt-dlp-nodejs = final: prev: {
    yt-dlp = prev.yt-dlp.override { jsRuntime = final.nodejs; };
  };
}
