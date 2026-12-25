param([switch]$Push)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!(Test-Path .git)) { throw 'Use git clone for deployment. For a ZIP use start.ps1.' }
$origin = git remote get-url origin
if ($origin -notmatch '^https://github\.com/([\w-]+/[\w.-]+?)(?:\.git)?$') {
    throw 'Expected an HTTPS GitHub origin'
}
$repo = $Matches[1]
if ((git branch --show-current) -ne 'main' -or (git status --porcelain)) {
    throw 'Switch to main and commit local changes first'
}
if (!(Test-Path .env) -or !(Test-Path keys/cert.pem)) { throw 'Run start.ps1 first' }
$head = git rev-parse HEAD
$code = git log -1 --format=%H -- . ':(exclude)*.md' ':(exclude)screens/**'
$eligible = @($code) + @(git rev-list --first-parent "$code..$head")
if ($Push) {
    git push origin main
    if ($LASTEXITCODE) { throw 'Push failed' }
}
$auth = "url=$origin`n`n" | git credential fill
$password = $auth | Where-Object { $_ -like 'password=*' } | Select-Object -First 1
if (!$password) { throw 'Sign in to GitHub with Git Credential Manager' }
$headers = @{ Authorization = "Bearer $($password.Substring(9))"; Accept = 'application/vnd.github+json' }
$api = "https://api.github.com/repos/$repo"
if ((Invoke-RestMethod "$api/commits/main" -Headers $headers).sha -ne $head) {
    throw 'Local main differs from GitHub. Update main first.'
}
$deadline = (Get-Date).AddMinutes(22)
do {
    $runs = Invoke-RestMethod "$api/actions/workflows/release.yml/runs?branch=main&per_page=100" -Headers $headers
    $run = $runs.workflow_runs | Where-Object {
        $_.head_sha -in $eligible -and $_.head_repository.full_name -eq $repo -and
        $_.event -in 'push','workflow_dispatch'
    } | Select-Object -First 1
    if ($run.status -eq 'completed') { break }
    if (!$run -and !$Push) { throw 'Run the CryptoList workflow on main first' }
    if ((Get-Date) -gt $deadline) { throw 'No completed build for this commit' }
    Start-Sleep -Seconds 10
} while ($true)
if ($run.conclusion -ne 'success') { throw $run.html_url }
$sha = $run.head_sha
Write-Output $run.html_url
$build = Invoke-RestMethod "$api/actions/runs/$($run.id)/artifacts" -Headers $headers
$file = $build.artifacts | Where-Object { $_.name -eq "api-$sha" -and !$_.expired } | Select-Object -First 1
if (!$file) { throw 'Run release.yml again on main to generate the image' }
$tmp = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid()))
try {
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest "$api/actions/artifacts/$($file.id)/zip" -UseBasicParsing -Headers $headers -OutFile "$tmp/api.zip"
    if ($file.digest -and "sha256:$((Get-FileHash "$tmp/api.zip").Hash)" -ne $file.digest) { throw 'Artifact checksum mismatch' }
    Expand-Archive "$tmp/api.zip" -DestinationPath $tmp.FullName
    if ((Invoke-RestMethod "$api/commits/main" -Headers $headers).sha -ne $head -or (git rev-parse HEAD) -ne $head -or (git status --porcelain)) {
        throw 'main changed during build'
    }
    $owner = $repo.Split("/")[0].ToLowerInvariant()
    $image = "ghcr.io/$owner/cryptolist-api:$sha"
    $loaded = docker load -i "$tmp/api.tar.gz"
    if ($LASTEXITCODE -or $loaded -notmatch [regex]::Escape("Loaded image: $image")) { throw 'Unexpected Docker image' }
    Write-Output $loaded
    $bash = Join-Path (Split-Path (Split-Path (Get-Command git.exe).Source)) 'bin/bash.exe'
    & $bash rollback.sh deploy $image
    if ($LASTEXITCODE) { throw 'Deployment failed' }
} finally {
    foreach ($name in 'api.zip','api.tar.gz') {
        $path = Join-Path $tmp.FullName $name
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path }
    }
    if (!(Get-ChildItem -LiteralPath $tmp.FullName -Force)) { Remove-Item -LiteralPath $tmp.FullName }
}
