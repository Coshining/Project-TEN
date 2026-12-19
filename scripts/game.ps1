param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('install', 'check')]
    [string]$Action
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$logs = Join-Path $root 'logs'
$null = New-Item -ItemType Directory -Path $logs -Force
$logFile = Join-Path $logs "game-$Action.log"

function Write-Log([string]$Message) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $Message"
    Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8 -ErrorAction Stop
    Write-Host $line
}

function Invoke-Tool([string]$Command, [string[]]$Arguments) {
    $tool = Get-Command $Command -CommandType Application -ErrorAction Stop
    $ErrorActionPreference = 'Continue'
    & $tool.Source @Arguments 2>&1 | ForEach-Object { Write-Log $_.ToString() }
    if ($LASTEXITCODE -ne 0) {
        throw "$Command 退出码：$LASTEXITCODE"
    }
}

function Test-Game {
    Write-Log '检查 TypeScript 类型'
    Invoke-Tool '.\node_modules\.bin\tsc.cmd' @('--project', 'tsconfig.json', '--pretty', 'false')
}

Push-Location -LiteralPath $root
try {
    Write-Log "开始：$Action"
    switch ($Action) {
        'install' {
            $mode = if (Test-Path -LiteralPath 'package-lock.json') { 'ci' } else { 'install' }
            Invoke-Tool 'npm.cmd' @($mode, '--include=dev', '--no-fund', '--no-audit', "--logs-dir=$logs")
        }
        'check' { Test-Game }
    }
    Write-Log "完成：$Action"
} catch {
    Write-Log "失败：$($_.Exception.Message)"
    throw
} finally {
    Pop-Location
}
