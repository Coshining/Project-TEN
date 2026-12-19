param([string]$LogName)

$root = Split-Path -Parent $PSScriptRoot
$logs = Join-Path $root 'logs'
$null = New-Item -ItemType Directory -Path $logs -Force
$logFile = Join-Path $logs "$LogName.log"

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

function Invoke-TypeCheck([string]$Config) {
    Write-Log "检查 TypeScript 类型：$Config"
    Invoke-Tool '.\node_modules\.bin\tsc.cmd' @('--project', $Config, '--pretty', 'false')
}
