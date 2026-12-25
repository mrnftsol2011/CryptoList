#!/bin/sh
set -eu
mkdir -p keys
if [ ! -e .env ]; then
 umask 077
 printf 'DB_PASSWORD=%s\nADMIN_PASSWORD=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 18)" > .env
fi
. ./.env
printf 'admin:%s\n' "$(echo "$ADMIN_PASSWORD" | openssl passwd -apr1 -stdin)" > keys/users
chmod 644 keys/users
openssl req -x509 -newkey rsa:2048 -nodes -days 90 -subj /CN=localhost -addext 'subjectAltName=DNS:localhost,DNS:info.localhost,IP:127.0.0.1' -keyout keys/key.pem -out keys/cert.pem
chmod 644 keys/cert.pem
