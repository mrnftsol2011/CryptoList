$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$repository = 'mrnftsol2011/CryptoList'
$api = "https://api.github.com/repos/$repository"
if ((git remote get-url --push origin) -ne "https://github.com/$repository.git") {
    throw 'Check origin before publishing.'
}
if ((git branch --show-current) -ne 'main' -or (git status --porcelain)) {
    throw 'Commit your changes on main first.'
}
$sha = git rev-parse HEAD
git push origin main
if ($LASTEXITCODE) { throw 'Push failed' }

function Start-Release {
    $token = $env:GH_TOKEN
    if (!$token) {
        $fields = "protocol=https`nhost=github.com`nusername=mrnftsol2011`n`n" | git -c credential.interactive=false credential fill
        $line = $fields | Where-Object { $_ -like 'password=*' }
        if (!$line) { throw 'Sign in to GitHub through Git Credential Manager.' }
        $token = $line.Substring(9)
    }
    $headers = @{ Authorization = "Bearer $token"; Accept = 'application/vnd.github+json' }
    $workflow = "$api/actions/workflows/release.yml"
    for ($i = 0; $i -lt 12; $i++) {
        Start-Sleep -Seconds 4
        $runs = Invoke-RestMethod "$workflow/runs?head_sha=$sha&branch=main" -Headers $headers
        if ($runs.total_count -gt 0) {
            $runs.workflow_runs[0] | Select-Object event, head_sha, html_url
            return
        }
        if ($i -eq 4) {
            if ((Invoke-RestMethod "$api/commits/main" -Headers $headers).sha -ne $sha) {
                throw 'Remote main changed. Aborting deployment.'
            }
            Invoke-RestMethod "$workflow/dispatches" -Method Post -Headers $headers -ContentType 'application/json' -Body '{"ref":"main"}' | Out-Null
        }
    }
    throw 'Run not confirmed. Inspect GitHub Actions.'
}
Start-Release
