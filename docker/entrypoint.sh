#!/bin/sh
# Starts a CallSaathi container: fills in the secrets nobody supplied, then
# runs the command it was given.
#
# The server and the voice agent share four secrets. When they are not in
# the environment (no .env file), the server makes random ones the first
# time it starts and keeps them in the data volume, so `docker compose up`
# works on a fresh clone and no secret is written in any file in the repo.
# A value from .env always wins over a generated one.
set -eu

file="${SECRETS_FILE:-/data/secrets.env}"
names="APP_API_TOKEN AGENT_API_TOKEN HASH_PEPPER STREAM_SECRET"

if [ ! -s "$file" ] && [ "${GENERATE_SECRETS:-}" = "on" ]; then
  umask 077
  for name in $names; do
    printf '%s=%s\n' "$name" "$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  done > "$file.tmp"
  mv "$file.tmp" "$file"
  echo "entrypoint: made new secrets in $file"
fi

if [ -s "$file" ]; then
  while IFS='=' read -r name value; do
    case " $names " in
      *" $name "*) ;;
      *) continue ;;
    esac
    # Only hex digits are ever written above; anything else is ignored.
    case "$value" in
      *[!0-9a-f]* | "") continue ;;
    esac
    eval "current=\${$name:-}"
    if [ -z "$current" ]; then
      export "$name=$value"
    fi
  done < "$file"
fi

exec "$@"
