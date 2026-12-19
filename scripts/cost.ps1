[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^\d{4}-\d{2}-\d{2}$')]
    [string]$Date,

    [Parameter(Mandatory = $true)]
    [ValidateScript({ $_ -ge 0 })]
    [decimal]$ResourcePoints,

    [Parameter(Mandatory = $true)]
    [ValidateScript({ $_ -ge 0 })]
    [decimal]$CloudCost,

    [Parameter(Mandatory = $true)]
    [ValidateScript({ $_ -ge 0 })]
    [decimal]$Revenue,

    [Parameter(Mandatory = $true)]
    [ValidateScript({ $_ -gt 0 })]
    [decimal]$PointLimit,

    [Parameter(Mandatory = $true)]
    [ValidateScript({ $_ -gt 0 })]
    [decimal]$CostLimit,

    [ValidateScript({ $_ -ge 0 })]
    [decimal]$MaintenanceCost,

    [ValidateScript({ $_ -ge 0 })]
    [decimal]$MinimumCoverage = 100
)

$ErrorActionPreference = 'Stop'
$includeMaintenance = $PSBoundParameters.ContainsKey('MaintenanceCost')
. "$PSScriptRoot\tools.ps1" 'cost'

try {
    $day = [datetime]::ParseExact($Date, 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture)
    if ($day -gt [datetime]::UtcNow.AddHours(8).Date) {
        throw '不能将未来日期计为实际账单。'
    }
    $expense = $CloudCost
    $scope = '仅云费用'
    if ($includeMaintenance) {
        $expense += $MaintenanceCost
        $scope = "云费用及维护费（维护费 $MaintenanceCost 元）"
    }
    $balance = $Revenue - $expense
    $alerts = @()
    if ($ResourcePoints -ge $PointLimit) { $alerts += '资源点达到日阈值' }
    if ($CloudCost -ge $CostLimit) { $alerts += '云费用达到日阈值' }
    $coverage = '不适用（支出为零）'
    if ($expense -gt 0) {
        $percent = $Revenue / $expense * 100
        $coverage = '{0:F2}%' -f $percent
        if ($percent -lt $MinimumCoverage) { $alerts += '收入覆盖率低于阈值' }
    }
    Write-Log "账期=$Date 北京时间；数据来源=人工录入实际值；资源点=$ResourcePoints；云费用=$CloudCost 元；已结算收入=$Revenue 元"
    Write-Log "账期=$Date 口径=$scope；日结余=$balance 元；覆盖率=$coverage；阈值：资源点=$PointLimit，云费用=$CostLimit 元，最低覆盖率=$MinimumCoverage%"
    if ($alerts.Count -gt 0) {
        $message = "账期=$Date 告警：$($alerts -join '；')"
        Write-Log $message
        Write-Warning $message
        exit 2
    }
    Write-Log "账期=$Date 未触发告警"
} catch {
    Write-Log "账期=$Date 检查失败：$($_.Exception.Message)"
    throw
}
