param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('install', 'check', 'build', 'open')]
    [string]$Action,
    [switch]$SaveLocalCloud,
    [switch]$AdPreview
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\tools.ps1" "game-$Action"
$dist = Join-Path $root 'dist'

function Test-Game {
    Invoke-TypeCheck 'tsconfig.json'
}

function Get-CloudConfig {
    $path = Join-Path $root 'config/wechat.local.json'
    $settings = [PSCustomObject]@{
        WX_APPID = [string]$env:WX_APPID
        WX_ENV = [string]$env:WX_ENV
        WX_FUNCTION = [string]$env:WX_FUNCTION
    }
    $hasIdentity = $settings.WX_APPID -and $settings.WX_ENV
    if ((-not $hasIdentity -or -not $settings.WX_FUNCTION) -and (Test-Path -LiteralPath $path)) {
        try {
            $local = Get-Content -LiteralPath $path -Raw -Encoding UTF8 | ConvertFrom-Json -ErrorAction Stop
        } catch { throw '无法读取 config/wechat.local.json。' }
        $appMatches = -not $settings.WX_APPID -or $settings.WX_APPID -ceq [string]$local.WX_APPID
        $envMatches = -not $settings.WX_ENV -or $settings.WX_ENV -ceq [string]$local.WX_ENV
        if ($appMatches -and $envMatches) {
            if (-not $settings.WX_APPID) { $settings.WX_APPID = [string]$local.WX_APPID }
            if (-not $settings.WX_ENV) { $settings.WX_ENV = [string]$local.WX_ENV }
            if (-not $settings.WX_FUNCTION) { $settings.WX_FUNCTION = [string]$local.WX_FUNCTION }
            if (-not $settings.WX_APPID -or -not $settings.WX_ENV) { throw '本地云配置缺少 WX_APPID 或 WX_ENV。' }
        } elseif (-not $hasIdentity) {
            throw '当前身份与本地云配置不匹配，请同时指定 WX_APPID 和 WX_ENV。'
        }
    }
    if (-not $settings.WX_FUNCTION) { $settings.WX_FUNCTION = 'ten' }
    if ($settings.WX_FUNCTION -cnotin @('ten', 'ten-dev')) { throw 'WX_FUNCTION 必须是 ten 或 ten-dev。' }
    if ($settings.WX_APPID -and $settings.WX_APPID -cnotmatch '^wx[0-9a-f]{16}$') {
        throw 'WX_APPID 格式错误，应为 wx 加 16 位小写十六进制字符。'
    }
    if ($settings.WX_ENV -and $settings.WX_ENV -cnotmatch '^[a-z0-9][a-z0-9-]+$') { throw 'WX_ENV 格式错误。' }
    if ($SaveLocalCloud) {
        if (-not $settings.WX_APPID -or -not $settings.WX_ENV) { throw '保存时必须同时提供 WX_APPID 和 WX_ENV。' }
        $settings | ConvertTo-Json | Out-File -LiteralPath $path -Encoding UTF8 -NoClobber
    }
    return $settings
}

function Get-ProjectConfig([string]$AppId) {
    $project = Get-Content -LiteralPath 'config/project.config.json' -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($AppId) { $project.appid = $AppId }
    return ($project | ConvertTo-Json -Depth 10)
}

function Build-Game {
    if (-not (Test-Path -LiteralPath 'src/main.ts' -PathType Leaf)) {
        throw '缺少小游戏入口 src/main.ts，无法构建。'
    }
    $cloud = Get-CloudConfig
    if ($AdPreview -and ($cloud.WX_FUNCTION -cne 'ten-dev' -or $env:WX_AD_UNIT)) {
        throw '广告模拟仅允许 ten-dev 且未指定真实广告位的开发包。'
    }
    $preview = $AdPreview.IsPresent.ToString().ToLowerInvariant()
    if ($AdPreview) { Write-Log '启用广告测试：仅模拟奖励，不投放真实广告。' }
    $project = Get-ProjectConfig $cloud.WX_APPID
    Test-Game
    Write-Log '打包微信小游戏'
    $envId = ConvertTo-Json -InputObject $cloud.WX_ENV -Compress
    $functionName = ConvertTo-Json -InputObject $cloud.WX_FUNCTION -Compress
    $adUnit = ConvertTo-Json -InputObject ([string]$env:WX_AD_UNIT) -Compress
    $constants = "logs/wx-$PID.ts"
    try {
        Set-Content -LiteralPath $constants -Encoding UTF8 -Value @(
            "export const __WX_ENV__ = $envId;"
            "export const __WX_FUNCTION__ = $functionName;"
            "export const __WX_AD_UNIT__ = $adUnit;"
        )
        Invoke-Tool '.\node_modules\.bin\esbuild.cmd' @(
            'src/main.ts', '--bundle', '--format=iife', '--platform=neutral',
            "--define:__WX_AD_PREVIEW__=$preview",
            '--target=es2015', '--outfile=dist/game.js', '--legal-comments=none', "--inject:$constants"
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
