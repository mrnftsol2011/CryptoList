#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tag=cryptolist:previous
record=.last-good
probe() { curl -4fsSi --max-time 7 --cacert keys/cert.pem https://localhost/api; }
current() {
  docker inspect -f '{{.Image}}' "$(docker compose ps -q a)"
}
restore() {
  local start id
  start=$(date +%s%3N)
  id=$(cat "$record")
  test "$(docker image inspect "$tag" -f '{{.Id}}')" = "$id"
  API_IMAGE="$tag" docker compose up -d --no-build --no-deps --force-recreate --wait --wait-timeout 60 a b
  docker compose exec -T front nginx -s reload
  sleep 1
  curl -4fsSi --retry 5 --retry-delay 1 --max-time 7 --cacert keys/cert.pem https://localhost/api
  echo
  echo "Rollback: $(($(date +%s%3N)-start)) ms"
}
remember() {
  local id
  probe >/dev/null
  id=$(current)
  test "$id" = "$(docker inspect -f '{{.Image}}' "$(docker compose ps -q b)")"
  docker tag "$id" "$tag"
  echo "$id" > "$record"
  echo "Previous: $id"
}
case "${1:-}" in
  deploy)
    export API_IMAGE=${2:?image required}
    next=$(docker image inspect "$API_IMAGE" -f '{{.Id}}')
    if [[ -n $(docker compose ps -q a) ]] && [[ $(current) != "$next" ]]; then
      remember
      trap 'restore' ERR
    fi
    docker compose up -d --no-build --wait --wait-timeout 100
    docker compose exec -T front nginx -s reload
    sleep 1
    curl -4fsSi --retry 5 --retry-delay 1 --cacert keys/cert.pem https://localhost/api
    trap - ERR
    echo
    echo "Deployed: $next"
    ;;
  restore) restore ;;
  demo)
    tag=cryptolist:demo-base
    record=.demo-base
    remember
    printf 'FROM cryptolist:demo-base\nCMD ["node","-e","process.exit(1)"]\n' | docker build -t cryptolist:broken -
    trap 'restore || exit 1' EXIT
    API_IMAGE=cryptolist:broken docker compose up -d --no-build --no-deps --force-recreate a b
    sleep 2
    status=$(curl -4sS --cacert keys/cert.pem -o /dev/null -w '%{http_code}' https://localhost/api)
    echo "Broken release: HTTP $status"
    [[ $status == 50[234] ]]
    trap - EXIT
    restore
    rm -f .demo-base
    ;;
  *) echo 'Usage: rollback.sh deploy IMAGE | restore | demo' >&2; exit 2 ;;
esac
