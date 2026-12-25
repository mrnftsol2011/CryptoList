#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
compose(){ docker compose "$@"; }
probe(){ curl -4fsS --max-time 5 --cacert keys/cert.pem https://localhost/api; }
if [[ ${1:-} == demo ]]; then
  probe
  docker inspect -f '{{.Image}}' "$(compose ps -q a)" > .last-good
  docker tag "$(cat .last-good)" cryptolist:previous
  printf 'FROM cryptolist:previous\nCMD ["node","-e","process.exit(1)"]\n' | docker build -t cryptolist:broken -
  trap 'bash rollback.sh restore' EXIT
  API_IMAGE=cryptolist:broken docker compose up -d --no-build --no-deps --force-recreate a b
  sleep 2
  if probe; then echo 'Expected unavailable API'; exit 1; fi
  echo 'Broken release confirmed'
  exit 0
fi
[[ ${1:-} == restore ]]
start=$(date +%s%3N)
test "$(docker image inspect cryptolist:previous -f '{{.Id}}')" = "$(cat .last-good)"
export API_IMAGE=cryptolist:previous
compose up -d --no-build --no-deps --force-recreate --wait --wait-timeout 60 a b
compose exec -T front nginx -s reload
curl -4fsSi --retry 4 --retry-delay 1 --cacert keys/cert.pem https://localhost/api
echo
echo "Rollback: $(($(date +%s%3N)-start)) ms"
