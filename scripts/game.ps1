param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('install', 'check', 'build', 'open')]
    [string]$Action
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$logs = Join-Path $root 'logs'
$null = New-Item -ItemType Directory -Path $logs -Force
$logFile = Join-Path $logs "game-$Action.log"
$dist = Join-Path $root 'dist'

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

function Get-ProjectConfig {
    $project = Get-Content -LiteralPath 'config/project.config.json' -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($env:WX_APPID) {
        if ($env:WX_APPID -cnotmatch '^wx[0-9a-f]{16}$') {
            throw 'WX_APPID 格式错误，应为 wx 加 16 位小写十六进制字符。'
        }
        $project.appid = $env:WX_APPID
    }
    return ($project | ConvertTo-Json -Depth 10)
}

function Build-Game {
    if (-not (Test-Path -LiteralPath 'src/main.ts' -PathType Leaf)) {
        throw '缺少小游戏入口 src/main.ts，无法构建。'
    }
    $project = Get-ProjectConfig
    Test-Game
    Write-Log '打包微信小游戏'
    Invoke-Tool '.\node_modules\.bin\esbuild.cmd' @(
        'src/main.ts', '--bundle', '--format=iife', '--platform=neutral',
        '--target=es2020', '--outfile=dist/game.js', '--legal-comments=none'
    )
    Copy-Item -LiteralPath 'config/game.json' -Destination $dist -Force
    [IO.File]::WriteAllText((Join-Path $dist 'project.config.json'), $project, [Text.UTF8Encoding]::new($false))
    Write-Log "小游戏导入目录：$dist"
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
        'build' { Build-Game }
        'open' {
            Build-Game
            Invoke-Tool 'D:\Software\微信web开发者工具\cli.bat' @('open', '--project', $dist)
        }
    }
    Write-Log "完成：$Action"
} catch {
    Write-Log "失败：$($_.Exception.Message)"
    throw
} finally {
    Pop-Location
}
