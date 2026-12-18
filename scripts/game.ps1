param([ValidateSet('install','start','build','stop')][string]$Action = 'start')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
$logs = New-Item -Type Directory -Path logs -Force
$log = Join-Path $logs.FullName 'game.log'
$processFile = Join-Path $logs.FullName 'server.pid'
"$(Get-Date -Format o) $Action" | Add-Content -LiteralPath $log
function Invoke-Logged([string]$Command, [string[]]$Options) {
    & $Command @Options | Tee-Object -FilePath $log -Append
    if ($LASTEXITCODE -ne 0) { throw "$Command failed ($LASTEXITCODE)" }
}
if ($Action -eq 'stop') {
    if (Test-Path -LiteralPath $processFile) {
        $serverId = [int](Get-Content -LiteralPath $processFile)
        $process = Get-CimInstance Win32_Process -Filter "ProcessId=$serverId"
        if ($process -and $process.CommandLine -like '*node_modules/vite/bin/vite.js*--port 5173*') {
            Stop-Process -Id $serverId
        }
        Remove-Item -LiteralPath $processFile
    }
    return
}
if ($Action -eq 'install' -or !(Test-Path 'node_modules/.bin/vite.cmd')) {
    $method = if (Test-Path package-lock.json) { 'ci' } else { 'install' }
    Invoke-Logged 'npm.cmd' @($method,'--no-audit','--no-fund','--fetch-retries=1')
}
if ($Action -eq 'build') {
    Invoke-Logged '.\node_modules\.bin\tsc.cmd' @('--noEmit')
    Invoke-Logged '.\node_modules\.bin\vite.cmd' @('build','--logLevel','warn')
}
if ($Action -eq 'start') {
    $server = Start-Process -FilePath 'node.exe' -ArgumentList 'node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort' -PassThru -WindowStyle Hidden -RedirectStandardOutput 'logs/server.log' -RedirectStandardError 'logs/error.log'
    if ($server.WaitForExit(1200)) { throw (Get-Content 'logs/error.log' -Raw) }
    $server.Id | Set-Content -LiteralPath $processFile
    Write-Output 'http://127.0.0.1:5173/'
}
