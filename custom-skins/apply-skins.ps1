<#
.SYNOPSIS
    将自定义输入框皮肤（6 套）与背景壁纸引擎（含中式十六景、皮肤联动与本地图片持久化）
    幂等合并到 Antigravity 桌面插件 antigravity-proxy-monitor。
.DESCRIPTION
    管理 4 个插件文件（均支持重复运行幂等更新与 -Remove 一键无损还原）：
      1. shared/wallpaper-store.js  ：桌面数据桥壁纸本地持久化模块（仅桌面端，锁死存储目录 + 图片魔数校验 + Windows 写重试）
      2. shared/summaryBridge.js    ：挂载 /v1/wallpaper 与 /v1/wallpaper/image 路由（并巡检 2.40+ HTTP Origin 兼容性）
      3. media/summary-page.js      ：在 window.__agpSummary 上暴露受限 wallpaperFetch 代理（不外泄 token）
      4. media/input-skins.js       ：合并 6 套自定义皮肤与背景壁纸引擎
    - 新检出后在 custom-skins 下执行 npm ci 安装 esbuild。仅安装皮肤时压缩本项目脚本，运行和卸载不需要它。
    - 首次修改前自动备份原版文件至 %LOCALAPPDATA%\antigravity-proxy\local-patch-backup\；
    - 每个文件写入前均通过 node --check 语法校验与体积上限校验（< 1 MB），并原子替换；
    - 合并完成后默认轻触 i18n-pref.json 的修改时间以触发主进程钩子热重注入（皮肤与画卷预览立即可用；
      若需开启本地图片跨重启持久化保存，仅需重启一次 Antigravity 桌面版让后台插件加载新版 summaryBridge.js）。
#>
[CmdletBinding()]
param(
    [switch]$Remove,
    [switch]$NoHotReload,
    [switch]$EnsureHttpOrigin,
    [string]$PluginDir = (Join-Path $env:USERPROFILE '.gemini\config\plugins\antigravity-proxy-monitor')
)

$ErrorActionPreference = 'Stop'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$backupDir = Join-Path $env:LOCALAPPDATA 'antigravity-proxy\local-patch-backup'
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null

function Write-CheckedJs {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$Content,
        [int]$MaxBytes = 0
    )
    $bytes = $utf8NoBom.GetByteCount($Content)
    if ($MaxBytes -gt 0 -and $bytes -ge $MaxBytes) {
        throw "文件 $Path 体积 ($bytes B) 超出上限 ($MaxBytes B)！"
    }
    $tmp = "$Path.custom-$([guid]::NewGuid().ToString('N').Substring(0,8)).tmp.js"
    try {
        [IO.File]::WriteAllText($tmp, $Content, $utf8NoBom)
        if ($nodeCmd) {
            $checkOut = & $nodeCmd.Source --check $tmp 2>&1
            if ($LASTEXITCODE -ne 0) {
                throw "JS 语法校验失败 ($Path):`n$($checkOut -join "`n")"
            }
        }
        if (Test-Path -LiteralPath $Path -PathType Leaf) {
            $replaced = $false
            for ($try = 0; $try -lt 4; $try++) {
                try {
                    [IO.File]::Replace($tmp, $Path, [NullString]::Value)
                    $replaced = $true
                    break
                } catch [IO.IOException] {
                    Start-Sleep -Milliseconds (80 * ($try + 1))
                }
            }
            if (-not $replaced) {
                [IO.File]::WriteAllText($Path, $Content, $utf8NoBom)
                Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
            }
        } else {
            Move-Item -LiteralPath $tmp -Destination $Path -Force
        }
    } catch {
        Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
        throw
    }
    return $bytes
}

function Ensure-Backup {
    param(
        [Parameter(Mandatory)][string]$BackupName,
        [Parameter(Mandatory)][string]$RawContent,
        [Parameter(Mandatory)][bool]$IsClean
    )
    $origPath = Join-Path $backupDir $BackupName
    if (-not (Test-Path -LiteralPath $origPath) -and $IsClean) {
        [IO.File]::WriteAllText($origPath, $RawContent, $utf8NoBom)
        Write-Host "[备份] 已保存原版 $BackupName 至: $origPath" -ForegroundColor Cyan
    }
}

if (-not (Test-Path -LiteralPath $PluginDir -PathType Container)) {
    throw "未找到桌面插件目录: $PluginDir"
}

$skinsTarget   = Join-Path $PluginDir 'media\input-skins.js'
$summaryTarget = Join-Path $PluginDir 'media\summary-page.js'
$bridgeTarget  = Join-Path $PluginDir 'shared\summaryBridge.js'
$storeTarget   = Join-Path $PluginDir 'shared\wallpaper-store.js'
$artTargetDir  = Join-Path $PluginDir 'media\wallpapers'

foreach ($reqFile in @($skinsTarget, $summaryTarget, $bridgeTarget)) {
    if (-not (Test-Path -LiteralPath $reqFile -PathType Leaf)) {
        throw "未找到插件目标文件: $reqFile"
    }
}

# 桌面端独立加载皮肤，脚本上限 1 MiB。只压缩自定义代码，保留宿主原文和卸载锚点。
if (-not $Remove) {
    $compiler = Join-Path $PSScriptRoot 'node_modules\.bin\esbuild.cmd'
    if (-not (Test-Path -LiteralPath $compiler -PathType Leaf)) {
        throw "缺少皮肤构建依赖，请在 $PSScriptRoot 下执行 npm ci"
    }
    function Get-CompactSkinScript([string]$Name) {
        $code = & $compiler (Join-Path $PSScriptRoot $Name) --minify --target=es2020 --charset=ascii --legal-comments=inline --log-level=error
        if ($LASTEXITCODE -ne 0 -or -not $code) { throw "压缩 $Name 失败" }
        return ($code -join "`n").Trim()
    }
    $skinsCode = Get-CompactSkinScript 'chinese-skins.js'
    $wpCode = Get-CompactSkinScript 'chinese-wallpaper.js'
}

# ==============================================================================
# 1) shared/wallpaper-store.js
# ==============================================================================
if ($Remove) {
    if (Test-Path -LiteralPath $storeTarget -PathType Leaf) {
        Remove-Item -LiteralPath $storeTarget -Force
        Write-Host "[移除] 已删除 $storeTarget" -ForegroundColor Yellow
    }
} else {
    $storeSrc = Join-Path $PSScriptRoot 'wallpaper-store.js'
    if (-not (Test-Path -LiteralPath $storeSrc -PathType Leaf)) {
        throw "未找到壁纸持久化源码: $storeSrc"
    }
    $storeCode = [IO.File]::ReadAllText($storeSrc, [Text.Encoding]::UTF8)
    $storeBytes = Write-CheckedJs -Path $storeTarget -Content $storeCode
    Write-Host ("[完成] 已部署 {0} ({1:N1} KB)" -f $storeTarget, ($storeBytes / 1024.0)) -ForegroundColor Green
}

# ==============================================================================
# 1.5) media/wallpapers/*.webp（高清拟真国画壁纸资源，由本地数据桥按需下发）
# ==============================================================================
if ($Remove) {
    if (Test-Path -LiteralPath $artTargetDir -PathType Container) {
        Remove-Item -LiteralPath $artTargetDir -Recurse -Force
        Write-Host "[移除] 已清理 $artTargetDir" -ForegroundColor Yellow
    }
} else {
    $artSrcDir = Join-Path $PSScriptRoot 'wallpapers'
    if (Test-Path -LiteralPath $artSrcDir -PathType Container) {
        $webpFiles = @(Get-ChildItem -LiteralPath $artSrcDir -Filter '*.webp' -File)
        if ($webpFiles.Count -gt 0) {
            New-Item -ItemType Directory -Path $artTargetDir -Force | Out-Null
            # 清理过时资源，确保与源码目录保持严格一致
            Get-ChildItem -LiteralPath $artTargetDir -Filter '*.webp' -File -ErrorAction SilentlyContinue | ForEach-Object {
                if (-not (Test-Path -LiteralPath (Join-Path $artSrcDir $_.Name) -PathType Leaf)) {
                    Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue
                }
            }
            $artTotalBytes = 0
            foreach ($wf in $webpFiles) {
                Copy-Item -LiteralPath $wf.FullName -Destination (Join-Path $artTargetDir $wf.Name) -Force
                $artTotalBytes += $wf.Length
            }
            Write-Host ("[完成] 已同步 {0} 张高清国画壁纸至 {1} (合计 {2:N1} KB)" -f $webpFiles.Count, $artTargetDir, ($artTotalBytes / 1024.0)) -ForegroundColor Green
        }
    }
}

# ==============================================================================
# 2) shared/summaryBridge.js
# ==============================================================================
$brImpStart = '/* === AGP_CUSTOM_WALLPAPER_BRIDGE_IMPORT_START === */'
$brImpEnd   = '/* === AGP_CUSTOM_WALLPAPER_BRIDGE_IMPORT_END === */'
$brRtStart  = '/* === AGP_CUSTOM_WALLPAPER_BRIDGE_ROUTE_START === */'
$brRtEnd    = '/* === AGP_CUSTOM_WALLPAPER_BRIDGE_ROUTE_END === */'

$brRaw = [IO.File]::ReadAllText($bridgeTarget, [Text.Encoding]::UTF8)
$brHasMarker = ($brRaw.Contains($brImpStart) -or $brRaw.Contains($brRtStart))
Ensure-Backup -BackupName 'summaryBridge.js.orig' -RawContent $brRaw -IsClean (-not $brHasMarker)

$brClean = [regex]::Replace($brRaw, '(?:\r?\n)?[ \t]*' + [regex]::Escape($brImpStart) + '[\s\S]*?' + [regex]::Escape($brImpEnd) + '[ \t]*', '')
$brClean = [regex]::Replace($brClean, '(?:\r?\n)?[ \t]*' + [regex]::Escape($brRtStart) + '[\s\S]*?' + [regex]::Escape($brRtEnd) + '[ \t]*', '')

if ($Remove) {
    $brNext = $brClean
    Write-Host "[移除] 已剥离 summaryBridge.js 壁纸路由块" -ForegroundColor Yellow
} else {
    $impAnchor = 'const { handleOptimizerRoute } = require("./optimizerRoutes");'
    $impIdx = $brClean.IndexOf($impAnchor)
    if ($impIdx -lt 0) { throw "在 summaryBridge.js 中未找到引入锚点: $impAnchor" }
    $impInsertAt = $impIdx + $impAnchor.Length
    $impBlock = "`n$brImpStart`nconst { handleWallpaperRoute } = require(`"./wallpaper-store`");`n$brImpEnd"
    $brNext = $brClean.Insert($impInsertAt, $impBlock)

    $rtAnchor = 'return handleOptimizerRoute(this, req, res, url, this.deps.optimizer);'
    $rtIdx = $brNext.IndexOf($rtAnchor)
    if ($rtIdx -lt 0) { throw "在 summaryBridge.js 中未找到路由锚点: $rtAnchor" }
    $closeBraceIdx = $brNext.IndexOf('}', $rtIdx + $rtAnchor.Length)
    if ($closeBraceIdx -lt 0) { throw "在 summaryBridge.js 中未找到优化路由块闭合括号" }
    $rtInsertAt = $closeBraceIdx + 1
    $rtBlock = "`n    $brRtStart`n    if (url.pathname === `"/v1/wallpaper`" || url.pathname === `"/v1/wallpaper/image`" || url.pathname === `"/v1/wallpaper/asset`") {`n      return handleWallpaperRoute(this, req, res, url, this.deps.wallpaperHomeDir);`n    }`n    $brRtEnd"
    $brNext = $brNext.Insert($rtInsertAt, $rtBlock)

    # 巡检 Antigravity 2.40+ 桌面端 HTTP 回环 Origin 兼容性，防止插件升级覆盖后导致桌面数据桥 403
    $oldOriginExpr = 'return this.host === "desktop" ? origin.startsWith("https:") : origin.startsWith("http:");'
    if ($brNext.Contains($oldOriginExpr)) {
        if ($EnsureHttpOrigin) {
            $brNext = $brNext.Replace($oldOriginExpr, 'return this.host === "desktop" ? true : origin.startsWith("http:");')
            Write-Host "[兼容] 已自动恢复 summaryBridge.js 对 Antigravity 2.40+ HTTP 回环 Origin 的兼容" -ForegroundColor Cyan
        } else {
            Write-Host "[警告] 检测到 summaryBridge.js 仍仅接受 https:// 桌面 Origin（Antigravity 2.40+ 主界面使用 http:// 回环，可附加 -EnsureHttpOrigin 一并兼容）" -ForegroundColor Yellow
        }
    }
}
$brBytes = Write-CheckedJs -Path $bridgeTarget -Content $brNext
Write-Host ("[完成] 已更新 {0} ({1:N1} KB)" -f $bridgeTarget, ($brBytes / 1024.0)) -ForegroundColor Green

# ==============================================================================
# 3) media/summary-page.js
# ==============================================================================
$spReadyStart = '/* === AGP_CUSTOM_WALLPAPER_READY_START === */'
$spReadyEnd   = '/* === AGP_CUSTOM_WALLPAPER_READY_END === */'
$spApiStart   = '/* === AGP_CUSTOM_WALLPAPER_API_START === */'
$spApiEnd     = '/* === AGP_CUSTOM_WALLPAPER_API_END === */'
$spAccStart   = '/* === AGP_CUSTOM_ACCOUNT_ANCHOR_START === */'
$spAccEnd     = '/* === AGP_CUSTOM_ACCOUNT_ANCHOR_END === */'
$spVerTag     = '/* AGP_CUSTOM_WP_VER */'

$spRaw = [IO.File]::ReadAllText($summaryTarget, [Text.Encoding]::UTF8)
$spHasMarker = ($spRaw.Contains($spReadyStart) -or $spRaw.Contains($spApiStart) -or $spRaw.Contains($spAccStart) -or $spRaw.Contains($spVerTag))
Ensure-Backup -BackupName 'summary-page.js.orig' -RawContent $spRaw -IsClean (-not $spHasMarker)

# 幂等清理标记块并还原版本号
$spClean = [regex]::Replace($spRaw, '(?:\r?\n)?[ \t]*' + [regex]::Escape($spReadyStart) + '[\s\S]*?' + [regex]::Escape($spReadyEnd) + '[ \t]*', '')
$spClean = [regex]::Replace($spClean, '(?:\r?\n)?[ \t]*' + [regex]::Escape($spApiStart) + '[\s\S]*?' + [regex]::Escape($spApiEnd) + '[ \t]*', '')
$spClean = [regex]::Replace($spClean, '(?:\r?\n)?[ \t]*' + [regex]::Escape($spAccStart) + '[\s\S]*?' + [regex]::Escape($spAccEnd) + '[ \t]*', '')
$spClean = [regex]::Replace(
    $spClean,
    'const VERSION = "([^"]+)-wp\d+";\s*' + [regex]::Escape($spVerTag),
    [Text.RegularExpressions.MatchEvaluator]{ param($m) 'const VERSION = "' + $m.Groups[1].Value + '";' }
)

if ($Remove) {
    $spNext = $spClean
    Write-Host "[移除] 已剥离 summary-page.js 壁纸代理块并还原版本号" -ForegroundColor Yellow
} else {
    # 3.1 更新版本号（使热加载时新实例替换旧 __agpSummary）
    $verRe = [regex]'const VERSION = "([^"]+)";'
    $verMatch = $verRe.Match($spClean)
    if (-not $verMatch.Success) { throw "在 summary-page.js 中未找到 const VERSION 声明" }
    $verReplacement = 'const VERSION = "' + $verMatch.Groups[1].Value + '-wp10"; ' + $spVerTag
    $spNext = $spClean.Remove($verMatch.Index, $verMatch.Length).Insert($verMatch.Index, $verReplacement)

    # 3.1.5 精准锁定左下角「设置」锚点：既防止左侧对话标题含「设置」误认漂移，又兼容 v2.6.23 隐藏原生按钮后的代理点击
    $accAnchor = 'function findAccountAnchor() {'
    $accIdx = $spNext.IndexOf($accAnchor)
    if ($accIdx -ge 0) {
        $accCode = @'
    /* === AGP_CUSTOM_ACCOUNT_ANCHOR_START === */
    {
      const minBottomTop = Math.max(200, (window.innerHeight || 0) * 0.72);
      const maxLeft = Math.min(360, (window.innerWidth || 1280) * 0.45);
      const exact = (s) => /^(?:设置|Settings)$/i.test(String(s || "").trim());
      const isSettingsIdentity = (el) => {
        if (!el || !el.isConnected) return false;
        if (el.closest(".agp-scope,.agp-acc,.agp-nav")) return false;
        return exact(el.textContent) || exact(el.getAttribute("aria-label")) || exact(el.getAttribute("title"));
      };
      // 原生设置按钮被 .agp-acc-host 隐藏后尺寸为 0×0，缓存复核只校验身份与连通性，确保齿轮代理点击生效
      if (accountAnchor && isSettingsIdentity(accountAnchor)) return accountAnchor;
      if (accountAnchor) accountAnchor.removeAttribute("data-agp-native-settings");
      accountAnchor = null;
      const marked = document.querySelector("[data-agp-native-settings]");
      if (marked && isSettingsIdentity(marked)) {
        accountAnchor = marked;
        return marked;
      }
      let best = null, bestTop = -Infinity;
      for (const el of document.querySelectorAll("a,button")) {
        if (!isSettingsIdentity(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0 || r.height > 64 || r.left > maxLeft || r.top < minBottomTop) continue;
        if (r.top > bestTop) { bestTop = r.top; best = el; }
      }
      if (!best) return null;
      accountAnchor = best;
      return best;
    }
    /* === AGP_CUSTOM_ACCOUNT_ANCHOR_END === */
'@
        $spNext = $spNext.Insert($accIdx + $accAnchor.Length, "`r`n" + $accCode)
    }

    # 3.2 在 setBridges 末尾触发 agp-bridge-ready 事件
    $readyAnchor = 'for (const p of state.panes.values()) if (p.id) loadSession(p.id).then(renderAll);'
    $readyIdx = $spNext.IndexOf($readyAnchor)
    if ($readyIdx -lt 0) { throw "在 summary-page.js 中未找到 setBridges 锚点" }
    $readyBlock = "`r`n    $spReadyStart`r`n    try { window.dispatchEvent(new CustomEvent(`"agp-bridge-ready`")); } catch {}`r`n    $spReadyEnd"
    $spNext = $spNext.Insert($readyIdx + $readyAnchor.Length, $readyBlock)

    # 3.3 在 window.__agpSummary 暴露受限 wallpaperFetch 代理（仅放行壁纸路由，不外泄 token）
    $apiAnchor = "window.__agpSummary = Object.freeze({"
    $apiIdx = $spNext.IndexOf($apiAnchor)
    if ($apiIdx -lt 0) { throw "在 summary-page.js 中未找到 window.__agpSummary 锚点" }
    $destroyKey = "destroy,"
    $destroyIdx = $spNext.IndexOf($destroyKey, $apiIdx)
    if ($destroyIdx -lt 0 -or ($destroyIdx - $apiIdx) -gt 200) { throw "在 window.__agpSummary 中未找到 destroy, 锚点" }
    $apiCode = @'
    /* === AGP_CUSTOM_WALLPAPER_API_START === */
    wallpaperFetch: async (wpPath, opts = {}) => {
      const WP_ALLOWED_RE = /^\/v1\/wallpaper(?:\/image|\/asset\?id=(?:(?:ink-wash|ink-koi|bamboo-wind|peach-blossom|rain-ripple|plum-snow|celadon-tea|orchid-pavilion|autumn-egret|pine-moon|suzhou-garden|wisteria-courtyard|ginkgo-bell|persimmon-eaves|cloud-terrace|osmanthus-moon)&theme=(?:(?:light|dark)(?:-4k)?|mask)|star-symphony&theme=(?:light|dark)|sprites&theme=(?:koi|nature|birds|ginkgo|autumn)))?$/;
      if (typeof wpPath !== "string" || !WP_ALLOWED_RE.test(wpPath)) return { ok: false, status: 403 };
      const b = state.bridges[state.bridgeIdx] || state.bridges[0];
      if (!b) return { ok: false, status: 503 };
      const method = (opts && opts.method === "POST" && wpPath === "/v1/wallpaper") ? "POST" : "GET";
      const headers = { "x-agp-token": b.token };
      const init = { method, headers, cache: "no-store" };
      if (method === "POST") {
        headers["content-type"] = "application/json";
        init.body = JSON.stringify(opts && opts.body !== undefined ? opts.body : {});
        if (opts.keepalive && opts.body && !opts.body.dataUrl) init.keepalive = true;
      }
      try {
        const resp = await fetch(`http://127.0.0.1:${b.port}${wpPath}`, init);
        if (opts && opts.raw) {
          return { ok: resp.ok, status: resp.status, blob: resp.ok ? await resp.blob() : null };
        }
        const json = await resp.json().catch(() => null);
        return { ok: resp.ok, status: resp.status, json };
      } catch {
        return { ok: false, status: 0 };
      }
    },
    /* === AGP_CUSTOM_WALLPAPER_API_END === */
'@
    $spNext = $spNext.Insert($destroyIdx + $destroyKey.Length, "`r`n" + $apiCode)
}
$spBytes = Write-CheckedJs -Path $summaryTarget -Content $spNext -MaxBytes (1024 * 1024)
Write-Host ("[完成] 已更新 {0} ({1:N1} KB)" -f $summaryTarget, ($spBytes / 1024.0)) -ForegroundColor Green

# ==============================================================================
# 4) media/input-skins.js（6 套自定义皮肤 + 中式画卷与自定义壁纸引擎）
# ==============================================================================
$skinStart = '  /* === AGP_CUSTOM_CHINESE_SKINS_START === */'
$skinEnd   = '  /* === AGP_CUSTOM_CHINESE_SKINS_END === */'
$artStart  = '/* === AGP_CUSTOM_WALLPAPER_ART_START === */'
$artEnd    = '/* === AGP_CUSTOM_WALLPAPER_ART_END === */'
$wpStart   = '/* === AGP_CUSTOM_WALLPAPER_START === */'
$wpEnd     = '/* === AGP_CUSTOM_WALLPAPER_END === */'
$skinAnchor = '  /* ---------------- 生产环境挂载 ---------------- */'

$skRaw = [IO.File]::ReadAllText($skinsTarget, [Text.Encoding]::UTF8)
$skHasMarker = ($skRaw.Contains($skinStart.Trim()) -or $skRaw.Contains($artStart) -or $skRaw.Contains($wpStart))
Ensure-Backup -BackupName 'input-skins.js.orig' -RawContent $skRaw -IsClean (-not $skHasMarker)

$skClean = [regex]::Replace($skRaw, '(?:\r?\n)*[ \t]*' + [regex]::Escape($skinStart.Trim()) + '[\s\S]*?' + [regex]::Escape($skinEnd.Trim()) + '[ \t]*(?:\r?\n)*', "`r`n`r`n")
$skClean = [regex]::Replace($skClean, '(?:\r?\n)*[ \t]*' + [regex]::Escape($artStart) + '[\s\S]*?' + [regex]::Escape($artEnd) + '[ \t]*(?:\r?\n)*', "`r`n")
$skClean = [regex]::Replace($skClean, '(?:\r?\n)*[ \t]*' + [regex]::Escape($wpStart) + '[\s\S]*?' + [regex]::Escape($wpEnd) + '[ \t]*(?:\r?\n)*', "`r`n")
# 矮屏会出现菜单内部滚动。只在宿主页面滚动时关闭面板，移除补丁时还原监听。
$originalScroll = 'listen(window, "scroll", close, true);'
$menuScroll = 'listen(window, "scroll", function (e) { if (e.target === window || !menu.contains(e.target)) close(); }, true); /* AGP_WP_MENU_SCROLL */'
$skClean = $skClean.Replace($menuScroll, $originalScroll)
$skClean = $skClean.TrimEnd() + "`r`n"

if ($Remove) {
    $skNext = $skClean
    Write-Host "[移除] 已剥离自定义中式皮肤块与壁纸引擎块" -ForegroundColor Yellow
} else {
    $artSrc   = Join-Path $PSScriptRoot 'wallpapers\inline-art-bundle.js'

    $anchorIdx = $skClean.IndexOf($skinAnchor)
    if ($anchorIdx -lt 0) { throw "在 $skinsTarget 中未找到挂载锚点: $skinAnchor" }

    $skinBlock = "`r`n$skinStart`r`n$skinsCode`r`n$skinEnd`r`n`r`n"
    $skNext = $skClean.Insert($anchorIdx, $skinBlock).Replace($originalScroll, $menuScroll)
    if (Test-Path -LiteralPath $artSrc -PathType Leaf) {
        $artCode = [IO.File]::ReadAllText($artSrc, [Text.Encoding]::UTF8).Trim()
        if ($artCode.Length -gt 0) {
            $skNext = $skNext.TrimEnd() + "`r`n`r`n$artStart`r`n$artCode`r`n$artEnd`r`n"
        }
    }
    $skNext = $skNext.TrimEnd() + "`r`n`r`n$wpStart`r`n$wpCode`r`n$wpEnd`r`n"
}

$skBytes = Write-CheckedJs -Path $skinsTarget -Content $skNext -MaxBytes (1024 * 1024)
Write-Host ("[完成] 已写入 {0} ({1:N1} KB)" -f $skinsTarget, ($skBytes / 1024.0)) -ForegroundColor Green

# ==============================================================================
# 5) 触发主进程热重载下发前端脚本
# ==============================================================================
if (-not $NoHotReload) {
    $pref = Join-Path $env:USERPROFILE '.gemini\antigravity-proxy\i18n-pref.json'
    if (Test-Path -LiteralPath $pref -PathType Leaf) {
        (Get-Item -LiteralPath $pref).LastWriteTime = Get-Date
        Write-Host "[热加载] 已触发主进程钩子热下发 summary-page.js 与 input-skins.js（约 1 秒内生效）" -ForegroundColor Green
    }
}
