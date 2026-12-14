#!/usr/bin/env bash
# Refreshes url/hash in browser-extensions.json for entries whose version no longer matches their url. Needs nix + jq + curl.
set -euo pipefail

file="${1:-modules/home/profiles/browser-extensions.json}"

# set_pin <browser> <name> <version> <url>
set_pin() {
  local hash tmp
  hash="$(nix store prefetch-file --json --name extension "$4" | jq -r .hash)"
  tmp="$(mktemp)"
  jq --arg b "$1" --arg n "$2" --arg v "$3" --arg u "$4" --arg h "$hash" \
    '.[$b][$n] += {version: $v, url: $u, hash: $h}' "$file" >"$tmp"
  cat "$tmp" >"$file"
  rm "$tmp"
  echo "$1 $2 $3 $hash"
}

# The Web Store serves only the latest crx, so its version wins over the one in the file.
while IFS=$'\t' read -r name id version url; do
  [[ "$url" == *"_${version//./_}_"* ]] && continue
  xml="$(curl -fsS "https://clients2.google.com/service/update2/crx?response=updatecheck&acceptformat=crx3&prodversion=9999.0.0.0&x=id%3D${id}%26uc")"
  [[ "$xml" =~ codebase=\"(https://clients2\.googleusercontent\.com/[^\"]+)\" ]] || { echo "no crx for $name" >&2; exit 1; }
  url="${BASH_REMATCH[1]}"
  [[ "$xml" =~ \<updatecheck[^\>]*\ version=\"([0-9.]+)\" ]] || { echo "no version for $name" >&2; exit 1; }
  set_pin chromium "$name" "${BASH_REMATCH[1]}" "$url"
done < <(jq -r '.chromium | to_entries[] | [.key, .value.id, .value.version, .value.url] | @tsv' "$file")

while IFS=$'\t' read -r slug version url; do
  [[ "$url" == *"-${version}.xpi" ]] && continue
  url="$(curl -fsS "https://addons.mozilla.org/api/v5/addons/addon/$slug/versions/$version/" | jq -er .file.url)"
  set_pin firefox "$slug" "$version" "$url"
done < <(jq -r '.firefox | to_entries[] | [.key, .value.version, .value.url] | @tsv' "$file")
