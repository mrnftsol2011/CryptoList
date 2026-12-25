Set-Location $PSScriptRoot
$client = @"
async function run(){
 let ok=0, errors=0
 const until=Date.now()+6000
 async function worker(){
   while(Date.now()<until){
     try{
       const r=await fetch('http://coins-load:3001/api',{signal:AbortSignal.timeout(1000)})
       await r.text()
       if(r.ok) ok++;else errors++
     }catch{errors++;break}
   }
 }
 await Promise.all(Array.from({length:8},worker))
 console.log('HTTP 200:',ok,'errors:',errors)
}
run()
"@
foreach ($pair in @('0.05:24','0.05:192','0.5:192')) {
    $cpu,$mem = $pair.Split(':')
    Write-Output "CPU $cpu RAM $mem MiB"
    $id = docker compose run -d --no-deps --name coins-load a
    if ($LASTEXITCODE) { throw 'Cannot start test container' }
    try {
        docker update --restart=no $id | Out-Null
        docker update --cpus $cpu --memory "${mem}m" --memory-swap "${mem}m" $id | Out-Null
        Start-Sleep -Seconds 2
        $job = Start-Job -ScriptBlock {param($path,$src) Set-Location $path; $src | docker compose exec -T b node} -ArgumentList $PSScriptRoot,$client
        Start-Sleep -Seconds 2
        docker stats --no-stream --format '{{.CPUPerc}} {{.MemUsage}}' $id
        Receive-Job $job -Wait -AutoRemoveJob
        docker inspect -f 'OOM={{.State.OOMKilled}} exit={{.State.ExitCode}} running={{.State.Running}}' $id
        if ((docker inspect -f '{{.State.Running}}' $id) -eq 'true') {
            docker exec $id cat /sys/fs/cgroup/cpu.stat
        }
    } finally {
        docker rm -f $id | Out-Null
    }
}
