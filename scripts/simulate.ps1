param(
    [ValidateRange(0, 1000000)]
    [int]$Count = 0
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\tools.ps1" 'simulate'
$timer = [Diagnostics.Stopwatch]::StartNew()
$encoding = [Console]::OutputEncoding
Push-Location -LiteralPath $root
try {
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    Write-Log "simulate: count=$Count"
    Invoke-Tool '.\node_modules\.bin\esbuild.cmd' @(
        'tools/simulate.ts', '--bundle', '--platform=node', '--format=esm',
        '--target=es2020', '--log-level=warning', '--outfile=logs/simulate.mjs'
    )
    $runtime = Get-Command 'node.exe' -CommandType Application -ErrorAction Stop | Select-Object -First 1
    Invoke-Tool $runtime.Source @('logs/simulate.mjs', [string]$Count)
    Write-Log ('simulate: elapsed={0:F3}s' -f $timer.Elapsed.TotalSeconds)
} catch {
    Write-Log "simulate: $($_.Exception.Message)"
    throw
} finally {
    [Console]::OutputEncoding = $encoding
    Pop-Location
}
