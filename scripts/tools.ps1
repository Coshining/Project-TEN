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

function Invoke-Tool([string]$Command, [string[]]$Arguments, [string]$ErrorPattern) {
    $tool = Get-Command $Command -CommandType Application -ErrorAction Stop | Select-Object -First 1
    $ErrorActionPreference = 'Continue'
    $reportedError = $false
    & $tool.Source @Arguments 2>&1 | ForEach-Object {
        $line = if ($_ -is [System.Management.Automation.ErrorRecord]) { $_.Exception.Message } else { [string]$_ }
        if ([string]::IsNullOrWhiteSpace($line) -or $line -eq 'System.Management.Automation.RemoteException') { return }
        if ($ErrorPattern -and $line -match $ErrorPattern) { $reportedError = $true }
        Write-Log $line
    }
    if ($LASTEXITCODE -ne 0) {
        throw "$Command 退出码：$LASTEXITCODE"
    }
    if ($reportedError) { throw "$Command 输出了错误信息，详见 $logFile" }
}

function Invoke-TypeCheck([string]$Config) {
    Write-Log "检查 TypeScript 类型：$Config"
    Invoke-Tool '.\node_modules\.bin\tsc.cmd' @('--project', $Config, '--pretty', 'false')
}
