param(
    [Parameter(Position = 0)]
    [ValidateSet('check', 'build')]
    [string]$Action = 'build'
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\tools.ps1" "cloud-$Action"

function Build-Cloud {
    if (-not (Test-Path -LiteralPath 'cloud/index.ts' -PathType Leaf)) {
        throw '缺少云函数入口 cloud/index.ts，无法打包。'
    }
    $output = Join-Path $root 'dist-cloud'
    $null = New-Item -ItemType Directory -Path $output -Force
    Set-Content -LiteralPath (Join-Path $output '.gitignore') -Value '*' -Encoding ASCII
    $folder = Join-Path $output 'ten'
    Invoke-Tool '.\node_modules\.bin\esbuild.cmd' @(
        'cloud/index.ts', '--bundle', '--platform=node', '--format=esm',
        '--target=node18', '--external:wx-server-sdk', '--legal-comments=none',
        '--tsconfig=config/cloud/tsconfig.json', '--outfile=dist-cloud/ten/index.js'
    )
    Copy-Item -LiteralPath 'config/cloud/package.json' -Destination $folder -Force
    Write-Log "云函数 ten 打包目录：$folder"
}

Push-Location -LiteralPath $root
try {
    Write-Log "开始：$Action"
    switch ($Action) {
        'check' { Invoke-TypeCheck 'config/cloud/tsconfig.json' }
        'build' { Build-Cloud }
    }
    Write-Log "完成：$Action"
} catch {
    Write-Log "失败：$($_.Exception.Message)"
    throw
} finally {
    Pop-Location
}
