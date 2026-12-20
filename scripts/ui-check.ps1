$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\tools.ps1" 'ui-check'
Push-Location -LiteralPath $root
try {
    Write-Log '开始检查弹窗滚动与点击'
    Invoke-Tool '.\node_modules\.bin\esbuild.cmd' @(
        'tools/ui-check.ts', '--bundle', '--platform=node', '--format=esm',
        '--target=es2020', '--outfile=logs/ui-check.mjs'
    )
    Invoke-Tool 'node.exe' @('logs/ui-check.mjs')
    Write-Log '完成界面交互检查'
} finally {
    Pop-Location
}
