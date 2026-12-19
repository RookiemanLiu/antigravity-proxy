<#
.SYNOPSIS
    防掉皮肤自动守护脚本：检测 antigravity-proxy-monitor 插件是否被自动更新覆盖，若被覆盖则静默重新挂载自定义皮肤与动态壁纸。
.DESCRIPTION
    - 默认模式（巡检）：只读检查插件 4 个关键文件标记；已挂载时直接零写盘退出，检测到缺失时自动调用 apply-skins.ps1 -EnsureHttpOrigin 并记录日志。
    - -InstallTask：注册用户级 Windows 计划任务（登录时 + 每 2 分钟通过 run-guard-hidden.vbs 零闪窗静默巡检）。
    - -UninstallTask：卸载对应的 Windows 计划任务。
    - -ForceReapply：忽略标记检查，强制重新挂载一次。
#>
[CmdletBinding()]
param(
    [switch]$InstallTask,
    [switch]$UninstallTask,
    [switch]$ForceReapply,
    [string]$TaskName = 'AntigravityProxyCustomSkinsGuard',
    [int]$IntervalMinutes = 2,
    [string]$PluginDir = (Join-Path $env:USERPROFILE '.gemini\config\plugins\antigravity-proxy-monitor')
)

$ErrorActionPreference = 'Stop'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$logDir = Join-Path $env:USERPROFILE '.gemini\antigravity-proxy'
$logPath = Join-Path $logDir 'custom-skins-guard.log'
$applyScript = Join-Path $PSScriptRoot 'apply-skins.ps1'
$vbsLauncher = Join-Path $PSScriptRoot 'run-guard-hidden.vbs'

function Write-GuardLog {
    param([Parameter(Mandatory)][string]$Message)
    try {
        if (-not (Test-Path -LiteralPath $logDir -PathType Container)) {
            New-Item -ItemType Directory -Path $logDir -Force | Out-Null
        }
        # 控制日志体积上限（128 KB），超限时保留末尾 100 行
        if ((Test-Path -LiteralPath $logPath -PathType Leaf) -and ((Get-Item -LiteralPath $logPath).Length -gt 131072)) {
            $tail = Get-Content -LiteralPath $logPath -Tail 100 -Encoding UTF8 -ErrorAction SilentlyContinue
            [IO.File]::WriteAllLines($logPath, $tail, $utf8NoBom)
        }
        $line = "[{0}] {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
        [IO.File]::AppendAllText($logPath, $line + "`r`n", $utf8NoBom)
    } catch {
        # 写日志失败不阻塞主流程
    }
}

if ($UninstallTask) {
    $existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($existing) {
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
        Write-Host "[完成] 已卸载计划任务: $TaskName" -ForegroundColor Yellow
        Write-GuardLog "已卸载计划任务 $TaskName"
    } else {
        Write-Host "[提示] 未找到计划任务: $TaskName" -ForegroundColor Cyan
    }
    exit 0
}

if ($InstallTask) {
    if (-not (Test-Path -LiteralPath $vbsLauncher -PathType Leaf)) {
        throw "未找到静默启动脚本: $vbsLauncher"
    }
    $mins = [Math]::Max(1, [Math]::Min(60, $IntervalMinutes))
    $wscriptPath = Join-Path $env:SystemRoot 'System32\wscript.exe'
    $action = New-ScheduledTaskAction -Execute $wscriptPath -Argument "//B //Nologo `"$vbsLauncher`""
    $triggerLogon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
    # 通过每日触发器 + 重复间隔实现持久化 2 分钟静默巡检（规避 New-ScheduledTaskTrigger 无限时长参数兼容问题）
    $triggerRepeat = New-ScheduledTaskTrigger -Once -At ((Get-Date).AddMinutes(1)) -RepetitionInterval (New-TimeSpan -Minutes $mins)
    $triggerRepeat.Repetition.Duration = ''
    $settings = New-ScheduledTaskSettingsSet `
        -AllowStartIfOnBatteries `
        -DontStopIfGoingOnBatteries `
        -StartWhenAvailable `
        -MultipleInstances IgnoreNew `
        -ExecutionTimeLimit (New-TimeSpan -Minutes 2)
    $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited

    Register-ScheduledTask `
        -TaskName $TaskName `
        -Action $action `
        -Trigger @($triggerLogon, $triggerRepeat) `
        -Settings $settings `
        -Principal $principal `
        -Description '检测 antigravity-proxy-monitor 自动更新覆盖并静默恢复自定义皮肤与动态壁纸' `
        -Force | Out-Null

    Write-Host "[完成] 已注册防掉皮肤守护计划任务: $TaskName（登录时 + 每 $mins 分钟零闪窗静默巡检）" -ForegroundColor Green
    Write-GuardLog "已注册计划任务 $TaskName（每 $mins 分钟巡检）"
    exit 0
}

# ==============================================================================
# 默认巡检逻辑：只读校验 4 个核心文件补丁标记，完整则立即零写入退出
# ==============================================================================
if (-not (Test-Path -LiteralPath $PluginDir -PathType Container)) {
    exit 0
}
if (-not (Test-Path -LiteralPath $applyScript -PathType Leaf)) {
    Write-GuardLog "错误：未找到部署脚本 $applyScript"
    exit 1
}

$skinsPath   = Join-Path $PluginDir 'media\input-skins.js'
$summaryPath = Join-Path $PluginDir 'media\summary-page.js'
$bridgePath  = Join-Path $PluginDir 'shared\summaryBridge.js'
$storePath   = Join-Path $PluginDir 'shared\wallpaper-store.js'

if (-not ((Test-Path -LiteralPath $skinsPath -PathType Leaf) -and (Test-Path -LiteralPath $summaryPath -PathType Leaf) -and (Test-Path -LiteralPath $bridgePath -PathType Leaf))) {
    # 插件正在替换中或尚未安装完整，跳过本轮避免竞争
    exit 0
}

$reasons = New-Object System.Collections.Generic.List[string]
if ($ForceReapply) {
    $reasons.Add('force-reapply')
} else {
    if (-not (Test-Path -LiteralPath $storePath -PathType Leaf)) {
        $reasons.Add('missing:wallpaper-store.js')
    }
    $skinsRaw = [IO.File]::ReadAllText($skinsPath, [Text.Encoding]::UTF8)
    if (-not ($skinsRaw.Contains('AGP_CUSTOM_CHINESE_SKINS_START') -and $skinsRaw.Contains('__AGP_WALLPAPER__'))) {
        $reasons.Add('overwritten:input-skins.js')
    }
    $summaryRaw = [IO.File]::ReadAllText($summaryPath, [Text.Encoding]::UTF8)
    if (-not ($summaryRaw.Contains('AGP_CUSTOM_WALLPAPER_API_START') -and $summaryRaw.Contains('AGP_CUSTOM_ACCOUNT_ANCHOR_START'))) {
        $reasons.Add('overwritten:summary-page.js')
    }
    $bridgeRaw = [IO.File]::ReadAllText($bridgePath, [Text.Encoding]::UTF8)
    if (-not $bridgeRaw.Contains('AGP_CUSTOM_WALLPAPER_BRIDGE_ROUTE_START')) {
        $reasons.Add('overwritten:summaryBridge.js')
    }
}

if ($reasons.Count -eq 0) {
    exit 0
}

$pluginVer = 'unknown'
$manifestPath = Join-Path $PluginDir 'plugin.json'
if (Test-Path -LiteralPath $manifestPath -PathType Leaf) {
    try {
        $manifest = [IO.File]::ReadAllText($manifestPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
        if ($manifest.version) { $pluginVer = [string]$manifest.version }
    } catch { }
}

$reasonText = $reasons -join ', '
Write-GuardLog "检测到插件 ($pluginVer) 皮肤/壁纸补丁缺失 [$reasonText]，开始自动恢复..."
try {
    $out = & $applyScript -EnsureHttpOrigin -PluginDir $PluginDir 2>&1
    $exitCode = $LASTEXITCODE
    if ($exitCode -and $exitCode -ne 0) {
        Write-GuardLog "自动恢复失败 (exit=$exitCode): $($out -join ' | ')"
        exit $exitCode
    }
    Write-GuardLog "自动恢复成功 (插件版本 $pluginVer)，已触发热加载生效。"
    exit 0
} catch {
    Write-GuardLog "自动恢复异常: $($_.Exception.Message)"
    exit 1
}
