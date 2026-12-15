<#
.SYNOPSIS
    一键拉取原项目（upstream: yuaotian/antigravity-proxy）最新更新并合入当前分支，同时可选推送至个人 Fork（origin）并重新应用皮肤与壁纸补丁。
.EXAMPLE
    .\custom-skins\sync-upstream.ps1
    .\custom-skins\sync-upstream.ps1 -Push -Reapply
    .\custom-skins\sync-upstream.ps1 -Rebase -Push
#>
[CmdletBinding()]
param(
    [switch]$Rebase,
    [switch]$Push,
    [switch]$Reapply,
    [string]$UpstreamRemote = 'upstream',
    [string]$OriginRemote   = 'origin',
    [string]$UpstreamBranch = 'main'
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot

function Invoke-Git {
    param([Parameter(Mandatory)][string[]]$GitArgs)
    & git -C $repoRoot @GitArgs
    if ($LASTEXITCODE -ne 0) {
        throw "git $($GitArgs -join ' ') 执行失败（退出码 $LASTEXITCODE）"
    }
}

# 1. 检查工作区是否干净，避免合入时意外覆盖未提交改动
$dirty = & git -C $repoRoot status --porcelain
if ($dirty) {
    Write-Host "[中止] 当前工作区存在未提交改动，请先提交或暂存后再同步上游：" -ForegroundColor Yellow
    $dirty | ForEach-Object { Write-Host "  $_" }
    exit 1
}

# 2. 校验 upstream 远程是否存在
$remotes = & git -C $repoRoot remote
if ($remotes -notcontains $UpstreamRemote) {
    throw "未找到上游远程 '$UpstreamRemote'，请先执行：git remote add $UpstreamRemote https://github.com/yuaotian/antigravity-proxy.git"
}

$curBranch = (& git -C $repoRoot rev-parse --abbrev-ref HEAD).Trim()
Write-Host "[1/3] 正在从 $UpstreamRemote/$UpstreamBranch 拉取原项目最新更新..." -ForegroundColor Cyan
Invoke-Git -GitArgs @('fetch', $UpstreamRemote, $UpstreamBranch, '--tags')

$behindCount = [int]((& git -C $repoRoot rev-list --count "HEAD..$UpstreamRemote/$UpstreamBranch").Trim())
if ($behindCount -eq 0) {
    Write-Host "[完成] 当前分支 '$curBranch' 已包含 $UpstreamRemote/$UpstreamBranch 全部最新提交，无需合并。" -ForegroundColor Green
} else {
    Write-Host "[2/3] 发现上游新增 $behindCount 个提交，正在合入本地分支 '$curBranch'..." -ForegroundColor Cyan
    if ($Rebase) {
        Invoke-Git -GitArgs @('rebase', "$UpstreamRemote/$UpstreamBranch")
    } else {
        Invoke-Git -GitArgs @('merge', "$UpstreamRemote/$UpstreamBranch", '-m', "chore(sync): 合并上游 $UpstreamRemote/$UpstreamBranch 最新更新")
    }
    Write-Host "[完成] 已成功同步上游 $behindCount 个新提交。" -ForegroundColor Green
}

# 3. 可选推送至个人 GitHub Fork
if ($Push) {
    if ($remotes -notcontains $OriginRemote) {
        throw "未找到个人远程 '$OriginRemote'，无法推送。"
    }
    Write-Host "[3/3] 正在推送 '$curBranch' 及标签至 $OriginRemote..." -ForegroundColor Cyan
    if ($Rebase) {
        Invoke-Git -GitArgs @('push', '--force-with-lease', $OriginRemote, $curBranch)
    } else {
        Invoke-Git -GitArgs @('push', $OriginRemote, $curBranch)
    }
    Write-Host "[完成] 已同步推送至 $OriginRemote/$curBranch。" -ForegroundColor Green
}

# 4. 可选重新热部署自定义皮肤与动态壁纸至 Antigravity 桌面插件
if ($Reapply) {
    $applyScript = Join-Path $PSScriptRoot 'apply-skins.ps1'
    if (Test-Path -LiteralPath $applyScript -PathType Leaf) {
        Write-Host "[热部署] 正在重新应用自定义中式皮肤与动态壁纸补丁..." -ForegroundColor Cyan
        & pwsh -NoProfile -ExecutionPolicy Bypass -File $applyScript -EnsureHttpOrigin
    }
}
