$ErrorActionPreference = 'Stop'
$work = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
Copy-Item "$PSScriptRoot/api" $work -Recurse
function Measure-ImageBuild($file,$tag) {
    $time = [Diagnostics.Stopwatch]::StartNew()
    docker build --progress=plain -f "$work/$file" -t "cryptolist:$tag" $work
    if ($LASTEXITCODE) { throw 'Build failed' }
    $time.Stop()
    Write-Output "$tag $($time.ElapsedMilliseconds) ms"
}
Measure-ImageBuild Dockerfile.bad bad
Measure-ImageBuild Dockerfile good
Add-Content "$work/server.js" ("// cache check " + [guid]::NewGuid()) -Encoding utf8
Measure-ImageBuild Dockerfile.bad bad
Measure-ImageBuild Dockerfile good
docker image inspect cryptolist:bad cryptolist:good --format '{{.Size}}'
