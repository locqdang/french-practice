#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
config_dir="${XDG_CONFIG_HOME:-$HOME/.config}/french-practice"
config="$config_dir/runtime.env"
if [[ -e "$config" || -L "$config" ]]; then
  printf 'Configuration already exists at %s. Nothing was changed.\n' "$config" >&2
  exit 1
fi
read -r -s -p 'MongoDB URI for the dedicated french_practice account: ' uri
printf '\n'
if [[ "$uri" != mongodb://* && "$uri" != mongodb+srv://* ]] || [[ "$uri" =~ [[:space:]\#\"\'] ]]; then
  printf 'Enter a MongoDB URI with reserved characters percent-encoded.\n' >&2
  exit 1
fi
read -r -s -p 'Choose an app password (at least 12 characters): ' password
printf '\n'
read -r -s -p 'Repeat the app password: ' confirmation
printf '\n'
if [[ "$password" != "$confirmation" ]]; then
  printf 'Passwords do not match. Nothing was saved.\n' >&2
  exit 1
fi
hash=$(printf '%s\n' "$password" | npm run --silent password:hash)
unset password confirmation
mkdir -p -m 700 -- "$config_dir"
(
  set -o noclobber
  printf 'MONGODB_URI=%s\nMONGODB_DB=french_practice\nAPP_USERNAME=learner\nAPP_PASSWORD_HASH=%s\nPORT=4181\nAPP_ORIGIN=http://127.0.0.1:4181\n' "$uri" "$hash" > "$config"
)
unset uri hash
printf 'Saved the private local configuration. The app has not been started.\n'
