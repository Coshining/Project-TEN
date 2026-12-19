param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('install', 'check', 'build', 'open')]
    [string]$Action
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\tools.ps1" "game-$Action"
$dist = Join-Path $root 'dist'

function Test-Game {
    Invoke-TypeCheck 'tsconfig.json'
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
    $envId = ConvertTo-Json -InputObject ([string]$env:WX_ENV) -Compress
    $adUnit = ConvertTo-Json -InputObject ([string]$env:WX_AD_UNIT) -Compress
    $constants = "logs/wx-$PID.ts"
    try {
        Set-Content -LiteralPath $constants -Encoding UTF8 -Value @(
            "export const __WX_ENV__ = $envId;"
            "export const __WX_AD_UNIT__ = $adUnit;"
        )
        Invoke-Tool '.\node_modules\.bin\esbuild.cmd' @(
            'src/main.ts', '--bundle', '--format=iife', '--platform=neutral',
            '--target=es2020', '--outfile=dist/game.js', '--legal-comments=none', "--inject:$constants"
        )
    } finally {
        if (Test-Path -LiteralPath $constants) { Remove-Item -LiteralPath $constants }
    }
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
            try {
                Invoke-Tool 'D:\Software\微信web开发者工具\cli.bat' @('open', '--project', $dist) -ErrorPattern '\[error\]'
            } catch {
                throw "微信 CLI 打开失败：$($_.Exception.Message)。构建已完成，请在微信开发者工具中手动导入目录：$dist"
            }
        }
    }
    Write-Log "完成：$Action"
} catch {
    Write-Log "失败：$($_.Exception.Message)"
    throw
} finally {
    Pop-Location
}
