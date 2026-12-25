$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!(Test-Path .env) -or !(Test-Path keys/cert.pem) -or !(Test-Path keys/users)) {
    docker run --rm -v "${PSScriptRoot}:/work" -w /work alpine:3.22.2 sh -ec 'apk add --no-cache openssl && sh prepare.sh'
    if ($LASTEXITCODE) { throw 'Certificate setup failed' }
}
docker compose up -d --build --wait
if ($LASTEXITCODE) { throw 'Check docker compose logs' }
docker compose ps
