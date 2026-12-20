param(
    [Parameter(Position = 0)]
    [ValidateSet('check', 'build', 'package', 'dev')]
    [string]$Action = 'build'
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\tools.ps1" "cloud-$Action"

function Build-Cloud {
    param([switch]$Development)
    if (-not (Test-Path -LiteralPath 'cloud/index.ts' -PathType Leaf)) {
        throw '缺少云函数入口 cloud/index.ts，无法打包。'
    }
    $output = Join-Path $root 'dist-cloud'
    $null = New-Item -ItemType Directory -Path $output -Force
    Set-Content -LiteralPath (Join-Path $output '.gitignore') -Value '*' -Encoding ASCII
    $name = if ($Development) { 'ten-dev' } else { 'ten' }
    $test = if ($Development) { 'true' } else { 'false' }
    $folder = Join-Path $output $name
    Invoke-Tool '.\node_modules\.bin\esbuild.cmd' @(
        'cloud/index.ts', '--bundle', '--platform=node', '--format=esm',
        '--target=node18', '--external:wx-server-sdk', '--legal-comments=none',
        '--tsconfig=config/cloud/tsconfig.json', "--outfile=dist-cloud/$name/index.js",
        "--define:__TEN_VICTORY_TEST__=$test"
    )
    if (-not $Development) {
        Copy-Item -LiteralPath 'config/cloud/package.json' -Destination $folder -Force
    }
    Write-Log "云函数 $name 打包目录：$folder"
}

function Build-DevCloud {
    Build-Cloud -Development
    $dev = Join-Path $root 'dist-cloud/ten-dev'
    $manifest = Get-Content -LiteralPath 'config/cloud/package.json' -Raw -Encoding UTF8 | ConvertFrom-Json
    $manifest.PSObject.Properties.Remove('type')
    $manifest.name = 'ten-dev'
    [IO.File]::WriteAllText((Join-Path $dev 'package.json'), ($manifest | ConvertTo-Json), [Text.UTF8Encoding]::new($false))
    Invoke-Tool 'node.exe' @('--experimental-detect-module', '--check', (Join-Path $dev 'index.js'))
}

function New-CloudPackage {
    Build-Cloud
    $folder = Join-Path $root 'dist-cloud/ten'
    Push-Location -LiteralPath $folder
    try {
        Invoke-Tool 'npm.cmd' @(
            'install', '--omit=dev', '--ignore-scripts', '--no-fund', '--no-audit',
            '--no-bin-links', '--fetch-retries=1', "--logs-dir=$logs"
        )
        if (Get-ChildItem -LiteralPath 'node_modules' -Attributes ReparsePoint -Recurse -Force) {
            throw '云函数依赖含目录链接，已停止打包。'
        }
    } finally { Pop-Location }
    $check = "import('./dist-cloud/ten/index.js').then(async entry=>{if((await entry.main({})).code!=='INVALID')process.exitCode=1})"
    Invoke-Tool 'node.exe' @('--input-type=module', '-e', $check)
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = Join-Path $root 'dist-cloud/ten.zip'
    if (Test-Path -LiteralPath $archive) { Remove-Item -LiteralPath $archive }
    [IO.Compression.ZipFile]::CreateFromDirectory($folder, $archive)
    Write-Log "云函数离线部署包：$archive"
}

Push-Location -LiteralPath $root
try {
    Write-Log "开始：$Action"
    switch ($Action) {
        'check' { Invoke-TypeCheck 'config/cloud/tsconfig.json' }
        'build' { Build-Cloud }
        'dev' { Build-DevCloud }
        'package' { New-CloudPackage }
    }
    Write-Log "完成：$Action"
} catch {
    Write-Log "失败：$($_.Exception.Message)"
    throw
} finally {
    Pop-Location
}
