/**
 * 全皮肤配套背景壁纸引擎（含中式十六景 + 皮肤自动联动 + 本地图片上传与跨重启持久化）
 *
 * 挂载入口：无缝整合进输入框右上角双星芒菜单（.agp-skin-menu），新增「动效皮肤 | 背景壁纸」标签页。
 * 持久化：
 *   - 偏好设置（开关 / 预设 / 透明度 / 模糊 / 显示模式 / 填充方式）：Cookie（跨端口立即生效）+ 桌面桥双写；
 *   - 自定义本地图片：即时 URL.createObjectURL 生效，并通过 window.__agpSummary.wallpaperFetch 落盘至
 *     ~/.gemini/antigravity-proxy/custom-wallpaper/，重启客户端后自动恢复。
 */
(function () {
  "use strict";

  if (window.__AGP_WALLPAPER__) {
    try { if (typeof window.__AGP_WALLPAPER__.destroy === "function") window.__AGP_WALLPAPER__.destroy(); } catch (e) { /* ignore */ }
  }

  var CK_WP = "agp-wallpaper-v1";
  var QUICK_PRESETS = [
    { id: "follow", name: "跟随皮肤", swatch: "conic-gradient(from 135deg,#99c5f0,#38d9c0,#3c8a52,#eb7299,#00f0ff,#99c5f0)" },
    { id: "custom", name: "本地图片", swatch: "linear-gradient(150deg,#e2e8f0 0%,#64748b 100%)" }
  ];
  var GROUPS = [
    { id: "chinese", label: "中式意境" },
    { id: "nature", label: "经典自然" },
    { id: "scifi", label: "西式科幻" }
  ];
  var THEME_PRESETS = [
    // 中式意境 · 经典五景
    { id: "ink-wash", group: "chinese", name: "淡墨山水卷", skinName: "水墨丹青", swatch: "linear-gradient(150deg,#e9e5da 0%,#536570 60%,#b83832 100%)" },
    { id: "ink-koi", group: "chinese", name: "清池荷影", skinName: "墨池锦鲤", swatch: "linear-gradient(150deg,#d8ebe8 0%,#357c76 58%,#d94432 100%)" },
    { id: "bamboo-wind", group: "chinese", name: "潇湘竹影", skinName: "竹影清风", swatch: "linear-gradient(150deg,#e0efe2 0%,#3e8854 60%,#215232 100%)" },
    { id: "peach-blossom", group: "chinese", name: "十里桃源", skinName: "桃源落英", swatch: "linear-gradient(150deg,#ffe8ef 0%,#ea7fa0 58%,#c4406c 100%)" },
    { id: "rain-ripple", group: "chinese", name: "烟雨江南", skinName: "微雨涟漪", swatch: "linear-gradient(150deg,#dcebe8 0%,#6f9ab0 55%,#4f796e 100%)" },
    // 中式意境 · 宋韵六景
    { id: "plum-snow", group: "chinese", name: "晴窗梅雪", swatch: "linear-gradient(150deg,#f4f6f2 0%,#a9c3cc 58%,#b63e50 100%)" },
    { id: "celadon-tea", group: "chinese", name: "青瓷茶烟", swatch: "linear-gradient(150deg,#f4eddd 0%,#a7cbc5 58%,#ac8b69 100%)" },
    { id: "orchid-pavilion", group: "chinese", name: "兰亭听风", swatch: "linear-gradient(150deg,#eef3e8 0%,#779b76 58%,#e5d69a 100%)" },
    { id: "autumn-egret", group: "chinese", name: "秋枫栖鹭", swatch: "linear-gradient(150deg,#f5ecdd 0%,#bdcfcc 54%,#c96f49 100%)" },
    { id: "pine-moon", group: "chinese", name: "松风明月", swatch: "linear-gradient(150deg,#edf3ef 0%,#b4d4cc 52%,#52867d 100%)" },
    { id: "suzhou-garden", group: "chinese", name: "姑苏曲园", swatch: "linear-gradient(150deg,#f5f2eb 0%,#b8d0ce 50%,#7ca183 80%,#dba5a6 100%)" },
    // 中式意境 · 雅韵五景
    { id: "wisteria-courtyard", group: "chinese", name: "紫藤清院", swatch: "linear-gradient(150deg,#f7f4ee 0%,#c7b6d6 52%,#7ca67a 82%,#a8ccc9 100%)" },
    { id: "ginkgo-bell", group: "chinese", name: "银杏古刹", swatch: "linear-gradient(150deg,#f8f5ec 0%,#f0d16d 54%,#c98e48 84%,#5e6870 100%)" },
    { id: "persimmon-eaves", group: "chinese", name: "霜柿小院", swatch: "linear-gradient(150deg,#f7f4ec 0%,#e66a36 56%,#b8462a 82%,#525c64 100%)" },
    { id: "cloud-terrace", group: "chinese", name: "云壑晨岚", swatch: "linear-gradient(150deg,#f9f4e8 0%,#f0c686 42%,#6b9cb8 72%,#5ca08e 100%)" },
    { id: "osmanthus-moon", group: "chinese", name: "桂影圆窗", swatch: "linear-gradient(150deg,#f8f4ea 0%,#e8b944 54%,#6c8c6c 84%,#7d5e46 100%)" },
    // 经典自然（3 套）
    { id: "first-snow", group: "nature", name: "雪霁松林", skinName: "初雪", swatch: "linear-gradient(150deg,#f5faff 0%,#8ebee8 58%,#4c77a6 100%)" },
    { id: "firefly", group: "nature", name: "夏夜萤林", skinName: "萤火", swatch: "linear-gradient(150deg,#e7fab8 0%,#52c49b 58%,#1e5c4a 100%)" },
    { id: "aurora", group: "nature", name: "极夜光幕", skinName: "极光呼吸", swatch: "conic-gradient(from 195deg,#38d9c0,#5e9bff,#a78bfa,#38d9c0)" },
    // 西式与科幻（4 套）
    { id: "star-symphony", group: "scifi", name: "伽罗·云端乐章", skinName: "伽罗·星穹交响", swatch: "linear-gradient(135deg,#101f54,#548ef1 46%,#def7ff 68%,#ecb761)" },
    { id: "halloween", group: "scifi", name: "月夜古堡", skinName: "万圣夜语", swatch: "linear-gradient(150deg,#f59e3d 0%,#8b5cf6 100%)" },
    { id: "matrix", group: "scifi", name: "母体终端", skinName: "矩阵代码雨", swatch: "linear-gradient(150deg,#0e2416 0%,#22c55e 65%,#b9ffd0 100%)" },
    { id: "cyberpunk", group: "scifi", name: "夜城天际线", skinName: "夜之城 2077", swatch: "linear-gradient(135deg,#00f0ff 0%,#fcee0a 52%,#ff2a85 100%)" }
  ];
  var PRESET_MAP = {};
  for (var _pi = 0; _pi < THEME_PRESETS.length; _pi++) {
    PRESET_MAP[THEME_PRESETS[_pi].id] = THEME_PRESETS[_pi];
  }
  var ART_PRESET_SET = {
    "ink-wash": 1,
    "ink-koi": 1,
    "bamboo-wind": 1,
    "peach-blossom": 1,
    "rain-ripple": 1,
    "plum-snow": 1,
    "celadon-tea": 1,
    "orchid-pavilion": 1,
    "autumn-egret": 1,
    "pine-moon": 1,
    "suzhou-garden": 1,
    "wisteria-courtyard": 1,
    "ginkgo-bell": 1,
    "persimmon-eaves": 1,
    "cloud-terrace": 1,
    "osmanthus-moon": 1,
    "star-symphony": 1
  };
  var PAPER_NIGHT_FALLBACK = {
    "plum-snow": 1,
    "celadon-tea": 1,
    "orchid-pavilion": 1,
    "autumn-egret": 1,
    "pine-moon": 1,
    "suzhou-garden": 1,
    "wisteria-courtyard": 1,
    "ginkgo-bell": 1,
    "persimmon-eaves": 1,
    "cloud-terrace": 1,
    "osmanthus-moon": 1
  };

  function prefersReducedMotion() {
    try {
      var mq = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
      return Boolean(mq && mq.matches);
    } catch (e) { return false; }
  }

  var state = {
    enabled: false,
    preset: "follow",
    opacity: 0.42,
    blur: 0,
    mode: "blend",   // blend（墨韵融合：浅色 multiply / 深色 screen） | clear（清透底层）
    fit: "cover",    // cover | contain
    gentle: false,
    animated: !prefersReducedMotion(), // 默认开启动态意境；若系统开启减少动效则默认静态
    hasCustom: false,
    customName: "",
    customUrl: "",
    statusText: "",
    activeTab: "skin", // skin | wallpaper
    activeGroup: "",   // 空串表示自动定位到当前生效壁纸所属分组
    chinesePage: -1    // -1 表示按当前生效壁纸自动定位分页（经典、宋韵、雅韵）
  };

  var cleanups = [];
  var rootEl = null;
  var canvasEl = null;
  var artImgEl = null;
  var glCanvasEl = null;
  var veilEl = null;
  var fxCanvasEl = null;
  var imgEl = null;
  var styleEl = null;
  var fileInputEl = null;
  var resizeTimer = 0;
  var statusTimer = 0;
  var themeCheckRaf = 0;
  var lastDrawKey = "";
  var lastSideW = -1;
  var readingBox = null;
  var markedSidebarEl = null;
  var markedMainEl = null;
  var markedShellEls = [];
  var artBlobUrls = {};       // key ("preset:theme") -> blob: URL（来自数据桥或 IndexedDB 永久高清缓存）
  var artFetching = {};       // key -> boolean（防重复并发请求）
  var artBridgeMiss = {};     // key -> timestamp（404 冷却避免频繁重试）
  var artRetryKeys = {};      // 仅在数据桥连接中断或服务暂不可用时补取一次当前图
  var artIdbChecked = {};     // key -> boolean（本次会话已查过 IndexedDB，防重复读取）
  var artIdbDbPromise = null; // 延迟打开的 IndexedDB 连接（agp-wp-hd-cache-v1）
  var previewPreset = "";
  var previewTimer = 0;
  var ART_CACHE_VER = "daylight-uhd-v2:"; // 与旧版及预览期间暂存的低分辨率原画隔离。
  var artGen = 0;             // 数据桥就绪代数，用于丢弃过期 404 飞行中请求
  var artActiveKey = "";
  var artActiveSource = "";   // "bridge" | "inline" | "inline-dark-synth" | "vector" | "custom"
  // WebGL2/WebGL1 活山水局部形变渲染器状态
  var glCtx = null;
  var glProg = null;
  var glVbo = null;
  var glLocs = null;
  var glTexArt = null;
  var glTexMask = null;
  var glArtUrl = "";
  var glMaskUrl = "";
  var glArtReady = false;
  var glMaskReady = false;
  var glArtDims = [1600, 900];
  var glPreset = "";
  var glDarkMode = 0;         // 0=日景 1=原生夜景 2=柔夜过渡
  var glNightMix = 0;         // 真·宣纸柔夜当前插值 [0..1]
  var glNightTarget = 0;      // 真·宣纸柔夜目标值 [0..1]
  var glNightStart = 0;       // 过渡起点
  var glNightStartAt = 0;     // 过渡启动时间戳（420ms 平滑插值）
  var glNightPreset = "";     // 上一次初始化柔夜的场景
  var svgNightEl = null;      // 静态 <img> 同步柔夜内联 SVG feColorMatrix
  var svgNightMatEl = null;
  var svgNightKey = "";
  var glActive = false;
  var glFailed = false;
  var glArtImgObj = null;
  var glMaskImgObj = null;
  var glLoadSeq = 0;
  var glStateDirty = true;    // 仅在尺寸/预设/主题/遮罩/布局变更时重传静态 GL 状态与 Uniform
  var glHasRipples = false;   // 当前帧是否存在活跃折射涟漪（无涟漪时跳过着色器循环与 uniform4fv）
  var glRippleBuf = new Float32Array(16); // 4 组动态雨滴实景折射波环 [u, v, age, maxR]（零 GC 复用）
  // 高清工笔透明精灵图集缓存 + 荷塘前景荷叶遮挡层（锦鲤游入叶底真遮挡）
  var spriteImgs = {};        // "koi" | "nature" | "birds" | "ginkgo" -> HTMLImageElement
  var spriteReady = {};       // name -> boolean
  var spriteLoading = {};     // name -> boolean
  var koiLeafOverlay = null;  // 离屏 512x288 前景荷叶遮挡画布（纯 Alpha 剪影）
  var koiLeafKey = "";
  var fxGlowCache = {};       // rgb -> 离屏 64x64 径向光晕精灵（零每帧 createRadialGradient 分配）
  var fxGlowCount = 0;
  var winFocused = true;      // 窗口失焦自适应降频至 10fps 节能
  var fxCtx2d = null;         // 缓存前景 Canvas 2D 上下文，避免每帧重复 getContext
  var layoutObs = null;       // ResizeObserver 监听侧栏/主体尺寸，替代高频定时全树重排扫描
  var observedSidebarEl = null;
  var observedInputEl = null;
  var clickLayoutTimer = 0;
  var lastReadBoxKey = "";
  var fxRaf = 0;
  var lastFxAt = 0;
  var fxElapsed = 0;
  var fxKey = "";
  var fxState = null;
  var fxMistSprite = null;
  var fxMistKey = "";
  var userTouched = false;
  var destroyed = false;
  var bridgeHydrated = false;
  var bridgeAssets = null;
  var lastHydrateTry = 0;
  var menuObs = null;
  var observedMenu = null;

  function clamp(v, min, max, fb) {
    var n = Number(v);
    if (!isFinite(n)) return fb;
    return Math.max(min, Math.min(max, n));
  }

  function wpScale(w, h) {
    return Math.max(0.58, Math.min(1.18, Math.min(w / 1280, h / 800)));
  }

  /** 清除之前打在宿主侧栏/主骨架上的保护属性，确保关闭或卸载时零 DOM 残留 */
  function clearLayoutMarks() {
    try {
      if (markedSidebarEl) { markedSidebarEl.removeAttribute("data-agp-wp-sidebar"); markedSidebarEl = null; }
      if (markedMainEl) { markedMainEl.removeAttribute("data-agp-wp-main"); markedMainEl = null; }
      for (var i = 0; i < markedShellEls.length; i++) {
        if (markedShellEls[i]) markedShellEls[i].removeAttribute("data-agp-wp-shell");
      }
      markedShellEls = [];
      var stale = document.querySelectorAll("[data-agp-wp-sidebar],[data-agp-wp-main],[data-agp-wp-shell]");
      for (var j = 0; j < stale.length; j++) {
        stale[j].removeAttribute("data-agp-wp-sidebar");
        stale[j].removeAttribute("data-agp-wp-main");
        stale[j].removeAttribute("data-agp-wp-shell");
      }
    } catch (e) { /* ignore */ }
  }

  /**
   * 探测真实左侧导航栏元素与宽度（同时记录主画布骨架链），用于：
   * - 保持壁纸 100% 全屏铺满零裁切；
   * - 给左侧导航栏赋予「宣纸云纱毛玻璃」或柔和云雾宣纸渐层 + 文字柔光提墨护眼，彻底消除冷灰塑料割裂感。
   */
  function syncLayoutTargets(applyMarks) {
    try {
      var vw = window.innerWidth || 1280;
      var vh = window.innerHeight || 800;
      // 只在原有布局检查时读取可见输入卡片，动画帧复用边界。
      var inputs = document.querySelectorAll('[data-testid="agent-input-box"]');
      var inputBox = null;
      readingBox = null;
      for (var k = 0; k < inputs.length; k++) {
        var rect = inputs[k].getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw) {
          inputBox = inputs[k];
          readingBox = rect;
          break;
        }
      }
      var nextReadKey = readingBox
        ? (Math.round(readingBox.left) + ":" + Math.round(readingBox.right) + ":" + Math.round(readingBox.top) + ":" + Math.round(readingBox.bottom))
        : "";
      // 直接用宿主输入卡片的实际边界，输入换行或切栏后同步更新保护区域。
      if (rootEl && (nextReadKey !== lastReadBoxKey || applyMarks)) {
        rootEl.toggleAttribute("data-reader", Boolean(readingBox));
        if (readingBox) {
          rootEl.style.setProperty("--wp-left", readingBox.left + "px");
          rootEl.style.setProperty("--wp-width", readingBox.width + "px");
          rootEl.style.setProperty("--wp-input", readingBox.top + "px");
          rootEl.style.setProperty("--wp-bottom", readingBox.bottom + "px");
        }
      }
      if (nextReadKey !== lastReadBoxKey) {
        lastReadBoxKey = nextReadKey;
        glStateDirty = true;
      }
      if (vw < 640) {
        if (applyMarks) bindSidebarResizeObserver(null, inputBox);
        if (applyMarks) clearLayoutMarks();
        return 0;
      }
      var maxSide = Math.min(440, vw * 0.40);
      var mainPane = null;
      var bestLeft = 0;

      // 1) 从输入框向上回溯最外层主画布容器（取 left >= 80 中最小者）
      var cur = inputBox && inputBox.parentNode;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        if (typeof cur.getBoundingClientRect === "function") {
          var r = cur.getBoundingClientRect();
          if (r && r.height >= vh * 0.60 && r.width >= vw * 0.42 && r.left >= 80 && r.left <= maxSide) {
            if (!bestLeft || r.left < bestLeft) {
              bestLeft = Math.round(r.left);
              mainPane = cur;
            }
          }
        }
        cur = cur.parentNode;
      }

      // 2) 通过主画布同级兄弟节点精准定位左侧导航栏根容器
      var sidebarEl = null;
      var sideW = bestLeft;
      if (mainPane && mainPane.parentNode && mainPane.parentNode.children) {
        var sibs = mainPane.parentNode.children;
        for (var s = 0; s < sibs.length; s++) {
          var sib = sibs[s];
          if (!sib || sib === mainPane || typeof sib.getBoundingClientRect !== "function") continue;
          var sr = sib.getBoundingClientRect();
          if (sr && sr.left <= 12 && sr.height >= vh * 0.60 && sr.width >= 100 && sr.width <= maxSide && sr.right <= bestLeft + 16) {
            sidebarEl = sib;
            sideW = Math.round(sr.right);
            break;
          }
        }
      }

      // 3) 兜底扫描常见语义侧栏容器
      if (!sidebarEl) {
        var sidebars = document.querySelectorAll("aside, nav, [class*='sidebar']");
        for (var i = 0; i < sidebars.length; i++) {
          var el = sidebars[i];
          if (!el || typeof el.getBoundingClientRect !== "function") continue;
          var r2 = el.getBoundingClientRect();
          if (r2 && r2.left <= 12 && r2.height >= vh * 0.60 && r2.width >= 100 && r2.width <= maxSide) {
            if (Math.round(r2.right) >= sideW) {
              sidebarEl = el;
              sideW = Math.round(r2.right);
            }
          }
        }
      }

      if (applyMarks) {
        if (markedSidebarEl && markedSidebarEl !== sidebarEl) {
          markedSidebarEl.removeAttribute("data-agp-wp-sidebar");
        }
        if (sidebarEl) {
          if (sidebarEl.getAttribute("data-agp-wp-sidebar") !== "1") {
            sidebarEl.setAttribute("data-agp-wp-sidebar", "1");
          }
          markedSidebarEl = sidebarEl;
        } else {
          markedSidebarEl = null;
        }

        if (markedMainEl && markedMainEl !== mainPane) {
          markedMainEl.removeAttribute("data-agp-wp-main");
        }
        if (mainPane) {
          if (mainPane.getAttribute("data-agp-wp-main") !== "1") {
            mainPane.setAttribute("data-agp-wp-main", "1");
          }
          markedMainEl = mainPane;
        } else {
          markedMainEl = null;
        }

        // 差分更新祖先容器标记，避免每次重绘先拆再装引发整树样式重算与滚动条闪烁
        var nextShells = [];
        var anc = mainPane && mainPane.parentNode;
        while (anc && anc !== document.body && anc !== document.documentElement) {
          nextShells.push(anc);
          anc = anc.parentNode;
        }
        var shellsChanged = nextShells.length !== markedShellEls.length;
        if (!shellsChanged) {
          for (var scIdx = 0; scIdx < nextShells.length; scIdx++) {
            if (nextShells[scIdx] !== markedShellEls[scIdx]) { shellsChanged = true; break; }
          }
        }
        if (shellsChanged) {
          for (var m = 0; m < markedShellEls.length; m++) {
            if (markedShellEls[m] && nextShells.indexOf(markedShellEls[m]) < 0) {
              markedShellEls[m].removeAttribute("data-agp-wp-shell");
            }
          }
          for (var n = 0; n < nextShells.length; n++) {
            if (nextShells[n].getAttribute("data-agp-wp-shell") !== "1") {
              nextShells[n].setAttribute("data-agp-wp-shell", "1");
            }
          }
          markedShellEls = nextShells;
        }
        bindSidebarResizeObserver(markedSidebarEl, inputBox);
      }

      return sideW >= 100 ? sideW : 0;
    } catch (e) {
      return 0;
    }
  }

  /** 使用 ResizeObserver 监听侧栏尺寸变动，替代高频 setInterval 全树强制重排扫描 */
  function bindSidebarResizeObserver(el, input) {
    if (typeof window.ResizeObserver !== "function") return;
    if (el === observedSidebarEl && input === observedInputEl) return;
    if (layoutObs) {
      try { layoutObs.disconnect(); } catch (e) { /* ignore */ }
    }
    observedSidebarEl = el || null;
    observedInputEl = input || null;
    if (!el && !input) return;
    try {
      if (!layoutObs) {
        layoutObs = new window.ResizeObserver(function () {
          if (!destroyed && state.enabled) scheduleThemeCheck();
        });
      }
      if (el) layoutObs.observe(el);
      if (input) layoutObs.observe(input);
    } catch (e) { observedSidebarEl = null; }
  }

  function setStatus(msg, autoClearMs) {
    if (statusTimer) { window.clearTimeout(statusTimer); statusTimer = 0; }
    state.statusText = msg || "";
    refreshOpenMenu();
    if (msg && autoClearMs > 0) {
      statusTimer = window.setTimeout(function () {
        statusTimer = 0;
        if (state.statusText === msg) {
          state.statusText = "";
          refreshOpenMenu();
        }
      }, autoClearMs);
    }
  }

  function isAllowedImageFile(file) {
    if (!file) return false;
    var t = String(file.type || "").toLowerCase();
    if (t === "image/png" || t === "image/jpeg" || t === "image/webp" || t === "image/gif") return true;
    var name = String(file.name || "").toLowerCase();
    return /\.(png|jpe?g|webp|gif)$/.test(name);
  }

  function listen(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    cleanups.push(function () { target.removeEventListener(type, fn, opts); });
  }

  function isDark() {
    try {
      var el = document.documentElement;
      // 1) 优先识别宿主动态主题类（Tailwind / Antigravity 桌面版）
      if (document.body && document.body.classList.contains("dark")) return true;
      if (el && el.classList && el.classList.contains("dark")) return true;
      // 2) 检查实际非透明背景色亮度（忽略 clear 模式下的 rgba(..., 0) 透明背景）
      if (document.body && !document.body.hasAttribute("data-agp-wp-clear")) {
        var bg = getComputedStyle(document.body).backgroundColor || "";
        var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/);
        if (m) {
          var alpha = m[4] === undefined ? 1 : Number(m[4]);
          if (alpha > 0.1) {
            var lum = Number(m[1]) * 0.299 + Number(m[2]) * 0.587 + Number(m[3]) * 0.114;
            return lum < 110;
          }
        }
      }
      // 3) 检查显式 data-theme 属性
      if (document.body) {
        var bt = (document.body.getAttribute("data-theme") || "").toLowerCase();
        if (bt === "dark") return true;
        if (bt === "light") return false;
      }
      var dt = (el && el.getAttribute("data-theme") || "").toLowerCase();
      if (dt === "dark") return true;
      if (dt === "light") return false;
      // 4) 回退系统偏好
      var pref = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
      if (pref && pref.matches) return true;
    } catch (e) { /* ignore */ }
    return false;
  }

  function currentSkinId() {
    try {
      if (window.AgpSkins && typeof window.AgpSkins.getState === "function") {
        return window.AgpSkins.getState().skinId || "";
      }
    } catch (e) { /* ignore */ }
    return "";
  }

  function effectivePreset() {
    if (previewPreset) return previewPreset;
    if (state.preset === "follow") {
      var sid = currentSkinId();
      if (PRESET_MAP[sid]) return sid;
      return "ink-wash";
    }
    if (PRESET_MAP[state.preset]) return state.preset;
    return "ink-wash";
  }

  function groupOfPreset(id) {
    var meta = PRESET_MAP[id];
    return meta ? meta.group : "chinese";
  }

  /* ---------------- Cookie + 数据桥持久化 ---------------- */

  function ckRead() {
    try {
      var parts = String(document.cookie || "").split(";");
      for (var i = 0; i < parts.length; i++) {
        var s = parts[i].replace(/^\s+/, "");
        if (s.indexOf(CK_WP + "=") === 0) {
          var f = decodeURIComponent(s.slice(CK_WP.length + 1)).split("|");
          if (f.length >= 4) {
            return {
              enabled: f[0] === "1",
              preset: f[1] || "follow",
              opacity: clamp(f[2], 0.05, 0.95, 0.42),
              blur: clamp(f[3], 0, 20, 0),
              mode: f[4] === "clear" ? "clear" : "blend",
              fit: f[5] === "contain" ? "contain" : "cover",
              gentle: f[7] === "1",
              changedAt: Number(f[8]) || 0,
              animated: f.length >= 7 ? f[6] !== "0" : !prefersReducedMotion()
            };
          }
        }
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function ckWrite(changedAt) {
    try {
      var v = [
        state.enabled ? "1" : "0",
        state.preset,
        state.opacity.toFixed(2),
        state.blur.toFixed(1),
        state.mode,
        state.fit,
        state.animated ? "1" : "0",
        state.gentle ? "1" : "0",
        changedAt || 0
      ].join("|");
      document.cookie = CK_WP + "=" + encodeURIComponent(v) + "; path=/; max-age=31536000; SameSite=Lax";
    } catch (e) { /* ignore */ }
  }

  function bridgeCall(path, opts) {
    try {
      var api = window.__agpSummary;
      if (api && typeof api.wallpaperFetch === "function") {
        return api.wallpaperFetch(path, opts);
      }
    } catch (e) { /* ignore */ }
    return Promise.resolve(null);
  }

  // 只在点选或滑块提交时保存。立即发出小配置请求，避免刷新打断延迟保存。
  function saveConfig() {
    ckWrite(Date.now());
    bridgeCall("/v1/wallpaper", {
      method: "POST",
      keepalive: true,
      body: {
        config: {
          enabled: state.enabled,
          preset: state.preset,
          opacity: state.opacity,
          blur: state.blur,
          mode: state.mode,
          fit: state.fit,
          gentle: state.gentle,
          animated: state.animated
        }
      }
    }).catch(function () {});
  }

  function setCustomObjectUrl(url) {
    if (state.customUrl && state.customUrl.indexOf("blob:") === 0) {
      try { URL.revokeObjectURL(state.customUrl); } catch (e) { /* ignore */ }
    }
    state.customUrl = url || "";
  }

  function revokeAllArtBlobUrls() {
    for (var k in artBlobUrls) {
      if (Object.prototype.hasOwnProperty.call(artBlobUrls, k)) {
        var u = artBlobUrls[k];
        if (u && u.indexOf("blob:") === 0) {
          try { URL.revokeObjectURL(u); } catch (e) { /* ignore */ }
        }
      }
    }
    artBlobUrls = {};
    artFetching = {};
    artBridgeMiss = {};
  }

  /** 按场景、主题和分辨率缓存已加载的图片，数据桥离线时仍可复用。 */
  function openArtCacheDb() {
    if (artIdbDbPromise) return artIdbDbPromise;
    if (typeof indexedDB === "undefined" || !indexedDB || typeof indexedDB.open !== "function") {
      return Promise.resolve(null);
    }
    artIdbDbPromise = new Promise(function (resolve) {
      try {
        var req = indexedDB.open("agp-wp-hd-cache-v1", 1);
        req.onupgradeneeded = function () {
          try {
            var db = req.result;
            if (db && !db.objectStoreNames.contains("assets")) db.createObjectStore("assets");
          } catch (e) { /* ignore */ }
        };
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { artIdbDbPromise = null; resolve(null); };
      } catch (e) {
        artIdbDbPromise = null;
        resolve(null);
      }
    });
    return artIdbDbPromise;
  }

  function idbGetArtBlob(key) {
    return openArtCacheDb().then(function (db) {
      if (!db || destroyed) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction("assets", "readonly");
          var req = tx.objectStore("assets").get(ART_CACHE_VER + key);
          req.onsuccess = function () {
            var val = req.result;
            resolve(val && typeof val.size === "number" && val.size > 1024 ? val : null);
          };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    }).catch(function () { return null; });
  }

  function idbPutArtBlob(key, blob) {
    if (!blob || !(blob.size > 1024)) return;
    openArtCacheDb().then(function (db) {
      if (!db || destroyed) return;
      try {
        var tx = db.transaction("assets", "readwrite");
        tx.objectStore("assets").put(blob, ART_CACHE_VER + key);
      } catch (e) { /* ignore */ }
    }).catch(function () {});
  }

  function wantsUhdArt(preset) {
    var dpr = window.devicePixelRatio || 1;
    return preset !== "star-symphony" && !(state.gentle && state.animated) &&
      (window.innerWidth * dpr > 2560 || window.innerHeight * dpr > 1440);
  }

  // 与已有的 2.5s 同步轮询共用时钟。切走场景、切换昼夜或进入省电模式后不追发旧请求。
  function retryCurrentArt() {
    if (!state.enabled || previewPreset || document.visibilityState === "hidden" ||
        !window.__agpSummary || typeof window.__agpSummary.wallpaperFetch !== "function") return;
    for (var key in artRetryKeys) {
      delete artRetryKeys[key];
      var preset = effectivePreset();
      var dark = isDark();
      var base = preset + (dark ? ":dark" : ":light");
      var uhd = key === base + "-4k";
      if (uhd ? !wantsUhdArt(preset) : key !== base || artBlobUrls[base + "-4k"]) continue;
      delete artBridgeMiss[key];
      requestBridgeArt(preset, dark, uhd, true);
    }
  }

  // 只取正在查看的原画，先读缓存。旧桥尚未提供独立夜景时继续使用日景柔夜。
  function requestBridgeArt(preset, dark, uhd, retry) {
    var theme = (dark ? "dark" : "light") + (uhd ? "-4k" : "");
    var key = preset + ":" + theme;
    if (artBlobUrls[key] || artFetching[key] || Date.now() - (artBridgeMiss[key] || 0) < 15000) return;
    var myGen = artGen;
    var temporary = false;
    artFetching[key] = true;
    var cached = artIdbChecked[key] ? Promise.resolve(null) : idbGetArtBlob(key);
    artIdbChecked[key] = true;
    cached.then(function (blob) {
      if (destroyed || myGen !== artGen || blob) return blob;
      if ((uhd || (dark && PAPER_NIGHT_FALLBACK[preset])) && bridgeAssets && bridgeAssets.indexOf(key) < 0) return null;
      return bridgeCall("/v1/wallpaper/asset?id=" + preset + "&theme=" + theme, { method: "GET", raw: true }).then(function (res) {
        if (!res || !res.ok || !res.blob) {
          temporary = !!res && (res.status === 0 || res.status >= 500);
          return null;
        }
        if (destroyed || myGen !== artGen) return null;
        idbPutArtBlob(key, res.blob);
        return res.blob;
      });
    }).catch(function () { temporary = true; return null; }).then(function (blob) {
      if (destroyed || myGen !== artGen) return;
      delete artFetching[key];
      var current = state.enabled && effectivePreset() === preset;
      if (!blob) {
        artBridgeMiss[key] = Date.now();
        if (temporary && !retry && current && isDark() === dark) artRetryKeys[key] = true;
        if (current && uhd && isDark() === dark) {
          // 优先降为同主题的 1440p，不能因 4K 文件缺失而丢掉独立夜景。
          requestBridgeArt(preset, dark, false);
        } else if (current && dark && isDark() && PAPER_NIGHT_FALLBACK[preset] &&
                   bridgeAssets && bridgeAssets.indexOf(key) < 0) {
          if (artBlobUrls[preset + ":light"]) renderWallpaper(false);
          else requestBridgeArt(preset, false);
        }
        return;
      }
      artBlobUrls[key] = URL.createObjectURL(blob);
      delete artBridgeMiss[key];
      delete artRetryKeys[key];
      if (current && (isDark() === dark || PAPER_NIGHT_FALLBACK[preset])) renderWallpaper(false);
    });
  }

  /**
   * 统一 object-fit: cover 仿射映射：保证 WebGL 着色器与 Canvas 2D 光影/粒子
   * 在任何窗口宽高比下与原画实体（灯笼、船灯、瀑布、锦鲤、拱桥）像素级严格对齐。
   */
  function computeCoverUv(vw, vh, iw, ih) {
    var va = Math.max(0.1, vw / Math.max(1, vh));
    var ia = Math.max(0.1, (iw || 1600) / Math.max(1, ih || 900));
    if (va > ia) {
      var sy = ia / va;
      return { sx: 1, sy: sy, ox: 0, oy: (1 - sy) * 0.5 };
    }
    var sx = va / ia;
    return { sx: sx, sy: 1, ox: (1 - sx) * 0.5, oy: 0 };
  }

  /** 将原图归一化坐标 (ix, iy) ∈ [0..1] 映射到当前屏幕像素坐标 [px, py] */
  function imgToScreen(ix, iy, vw, vh) {
    var c = computeCoverUv(vw, vh, glArtDims[0], glArtDims[1]);
    return [((ix - c.ox) / c.sx) * vw, ((iy - c.oy) / c.sy) * vh];
  }

  /** 加载高清工笔透明精灵图集（免重启内嵌优先 -> 本地数据桥兜底） */
  function ensureSpriteSheet(name) {
    if (spriteReady[name] && spriteImgs[name]) return spriteImgs[name];
    if (spriteLoading[name]) return null;
    spriteLoading[name] = true;

    function loadUrl(u) {
      var im = new window.Image();
      im.decoding = "async";
      im.onload = function () {
        if (destroyed) return;
        spriteImgs[name] = im;
        spriteReady[name] = true;
        spriteLoading[name] = false;
      };
      im.onerror = function () { spriteLoading[name] = false; };
      im.src = u;
    }

    var inlineMap = window.__AGP_WP_INLINE_SPRITES__;
    if (inlineMap && typeof inlineMap[name] === "string" && inlineMap[name]) {
      loadUrl(inlineMap[name]);
      return null;
    }
    var sKey = "sprites:" + name;
    if (artBlobUrls[sKey]) {
      loadUrl(artBlobUrls[sKey]);
      return null;
    }
    var myGen = artGen;
    bridgeCall("/v1/wallpaper/asset?id=sprites&theme=" + name, { method: "GET", raw: true }).then(function (res) {
      if (destroyed || myGen !== artGen) { spriteLoading[name] = false; return; }
      if (res && res.ok && res.blob) {
        artBlobUrls[sKey] = URL.createObjectURL(res.blob);
        loadUrl(artBlobUrls[sKey]);
      } else {
        spriteLoading[name] = false;
      }
    }).catch(function () { spriteLoading[name] = false; });
    return null;
  }

  /**
   * 一次性合成「清池荷影」前景荷叶纯 Alpha 剪影遮罩：
   * 仅提取语义遮罩 G 通道（荷叶权重）生成透明遮罩，在锦鲤绘制完成后用
   * destination-out 柔和擦除鱼身落在荷叶下的部分，直接透出底层 WebGL2
   * 原画里随风摇曳的荷叶，昼夜都使用同一张遮罩。
   */
  function rebuildKoiLeafOverlay() {
    if (glPreset !== "ink-koi" || !glMaskReady || !glMaskImgObj) return;
    var key = glMaskUrl;
    if (koiLeafOverlay && koiLeafKey === key) return;
    try {
      var ow = 512, oh = 288;
      var cMsk = document.createElement("canvas");
      cMsk.width = ow; cMsk.height = oh;
      var gm = cMsk.getContext("2d");
      if (!gm || !gm.getImageData || !gm.putImageData) return;

      gm.drawImage(glMaskImgObj, 0, 0, ow, oh);
      var mImg = gm.getImageData(0, 0, ow, oh);
      var md = mImg.data;
      for (var p = 0; p < md.length; p += 4) {
        var gVal = md[p + 1];
        // 仅保留清晰荷叶实体（平滑门槛 55..155），让荷叶边缘柔和遮住游经的鱼身
        var alpha = gVal <= 55 ? 0 : (gVal >= 155 ? 255 : Math.round(((gVal - 55) / 100) * 255));
        md[p] = 255;
        md[p + 1] = 255;
        md[p + 2] = 255;
        md[p + 3] = alpha;
      }
      gm.putImageData(mImg, 0, 0);
      koiLeafOverlay = cMsk;
      koiLeafKey = key;
    } catch (e) { /* 忽略无像素读取能力的测试环境 */ }
  }

  // 10 段锦鲤骨骼预计算静态常量与帧内复用缓冲，彻底消除每帧 100 次 Math.pow 与重复三角函数
  var KOI_SEGS = 10;
  var KOI_SW = 384 / KOI_SEGS;
  var KOI_S = [];
  var KOI_S2 = [];
  var KOI_SPOW = [];
  var KOI_HALF_MINUS_S = [];
  var KOI_SX = [];
  var KOI_BEND = new Float32Array(KOI_SEGS);
  var KOI_ROT = new Float32Array(KOI_SEGS);
  var KOI_PX = new Float32Array(KOI_SEGS);
  for (var _ks = 0; _ks < KOI_SEGS; _ks++) {
    var _s = (_ks + 0.5) / KOI_SEGS;
    KOI_S.push(_s);
    KOI_S2.push(_s * _s);
    KOI_SPOW.push(Math.pow(_s, 1.65));
    KOI_HALF_MINUS_S.push(0.5 - _s);
    KOI_SX.push((KOI_SEGS - 1 - _ks) * KOI_SW);
  }

  /**
   * 10 段骨骼正弦摆尾渲染工笔锦鲤（sprites-koi.webp: 384x384, 3 行每行 384x128，头在右尾在左）。
   * 头部稳重，中后段与尾鳍按 s^1.65 传递真实鱼类游动波，并带柔和水中投影消除贴纸感。
   */
  function drawBendingKoi(g, sheet, row, cx, cy, heading, len, wid, phase, turnBias, dark, opacity) {
    var segs = KOI_SEGS;
    var srcH = 128;
    var sy = row * srcH;
    var sw = KOI_SW;
    var stepL = len / segs;
    var dxHalf = -stepL * 0.5 - 0.8;
    var dyHalf = -wid * 0.5;
    var drawW = stepL + 1.6;
    var turn16 = turnBias * 0.16;
    var turn32 = turnBias * 0.32;
    var fin = Math.sin(phase * 1.6) * 0.12;

    // 仅计算一次 10 段骨骼弯曲姿态，阴影与本体两遍共用，sin/cos 算力直接减半
    for (var i = 0; i < segs; i++) {
      var s = KOI_S[i];
      var sPow = KOI_SPOW[i];
      var arg = phase - s * 4.35;
      KOI_BEND[i] = (Math.sin(arg) * 0.145 * sPow + turn16 * KOI_S2[i]) * len;
      var dBend = Math.cos(arg) * (-0.63075) * sPow + turn32 * s;
      if (dBend > 0.46) dBend = 0.46;
      else if (dBend < -0.46) dBend = -0.46;
      KOI_ROT[i] = -dBend * 0.48;
      KOI_PX[i] = KOI_HALF_MINUS_S[i] * len;
    }

    function drawPass(ox, oy, alpha) {
      g.save();
      g.translate(cx + ox, cy + oy);
      g.rotate(heading);
      g.globalAlpha = alpha;
      for (var j = 0; j < segs; j++) {
        g.save();
        g.translate(KOI_PX[j], KOI_BEND[j]);
        g.rotate(KOI_ROT[j]);
        // 只有胸鳍两侧舒张。相邻段减幅，衔接鱼身与鳍根。
        if (j >= 1 && j <= 4) g.scale(1, 1 + fin * (j === 2 || j === 3 ? 1 : 0.4));
        // 相邻切片微叠 1.6px 彻底消除抗锯齿接缝
        g.drawImage(sheet, KOI_SX[j], sy, sw, srcH, dxHalf, dyHalf, drawW, wid);
        g.restore();
      }
      g.restore();
    }

    // 第一遍：水中柔影（偏移绘制，真实沉于清波之下）
    drawPass(len * 0.045, len * 0.085, (dark ? 0.14 : 0.12) * opacity);
    // 第二遍：高清工笔锦鲤本体
    drawPass(0, 0, opacity);
  }

  /** 请求桌面数据桥 512x288 RGB 语义遮罩（优先内存/内嵌，其次 IndexedDB 离线秒出，最后数据桥拉取并写缓存） */
  function resolveChineseMask(preset) {
    if (!ART_PRESET_SET[preset]) return "";
    var mKey = preset + ":mask";
    if (artBlobUrls[mKey]) return artBlobUrls[mKey];
    var inlineMasks = window.__AGP_WP_INLINE_MASK__;
    if (inlineMasks && typeof inlineMasks[preset] === "string" && inlineMasks[preset]) {
      return inlineMasks[preset];
    }
    if (!artIdbChecked[mKey]) {
      artIdbChecked[mKey] = true;
      var idbGen = artGen;
      idbGetArtBlob(mKey).then(function (blob) {
        if (destroyed || idbGen !== artGen || !blob || artBlobUrls[mKey]) return;
        artBlobUrls[mKey] = URL.createObjectURL(blob);
        if (state.enabled && effectivePreset() === preset) renderWallpaper(false);
      }).catch(function () {});
    }
    if (!artFetching[mKey]) {
      var missAt = artBridgeMiss[mKey] || 0;
      if (!missAt || Date.now() - missAt >= 15000) {
        var myGen = artGen;
        artFetching[mKey] = true;
        bridgeCall("/v1/wallpaper/asset?id=" + preset + "&theme=mask", { method: "GET", raw: true }).then(function (res) {
          if (destroyed || myGen !== artGen) return;
          artFetching[mKey] = false;
          if (res && res.ok && res.blob) {
            idbPutArtBlob(mKey, res.blob);
            if (!artBlobUrls[mKey]) artBlobUrls[mKey] = URL.createObjectURL(res.blob);
            delete artBridgeMiss[mKey];
            if (state.enabled && effectivePreset() === preset) renderWallpaper(false);
          } else {
            artBridgeMiss[mKey] = Date.now();
          }
        }).catch(function () {
          if (destroyed || myGen !== artGen) return;
          artFetching[mKey] = false;
          artBridgeMiss[mKey] = Date.now();
        });
      }
    }
    return "";
  }

  /* ---------------- WebGL2/WebGL1 活山水局部形变引擎（水波折射 + 阵风枝叶 + 双相位飞瀑溪流） ---------------- */

  var GL_PRESET_CFG = {
    // waterAmp, windAmp, flowDirX, flowDirY, flowSpd, sparkleAmp
    "rain-ripple":     [0.00185, 0.00300,  0.00,  0.00, 0.000, 0.075],
    "ink-wash":        [0.00145, 0.00190,  0.00,  1.00, 0.440, 0.085],
    "bamboo-wind":     [0.00125, 0.00310, -0.78,  0.42, 0.250, 0.065],
    "peach-blossom":   [0.00140, 0.00240,  0.36,  0.85, 0.220, 0.065],
    "ink-koi":         [0.00155, 0.00220,  0.00,  0.00, 0.000, 0.070],
    // 宋韵六景：清冽克制形变 + 茶烟/薄岚专用 B 通道流速
    "plum-snow":       [0.00085, 0.00125,  0.00,  0.00, 0.000, 0.030],
    "celadon-tea":     [0.00028, 0.00080, -0.15, -0.96, 0.095, 0.012],
    "orchid-pavilion": [0.00115, 0.00265, -0.82,  0.48, 0.200, 0.052],
    "autumn-egret":    [0.00135, 0.00210,  0.00,  0.00, 0.000, 0.048],
    "pine-moon":          [0.00095, 0.00165, -0.92, -0.06, 0.065, 0.035],
    "suzhou-garden":      [0.00125, 0.00205, -0.88, -0.04, 0.058, 0.046],
    // 雅韵五景：明快工笔层次 + 紫藤池漪 / 风铃银杏 / 丹柿秋岚 / 青绿云海 / 铜炉细烟
    "wisteria-courtyard": [0.00120, 0.00215,  0.00,  0.00, 0.000, 0.044],
    "ginkgo-bell":        [0.00000, 0.00225,  0.00,  0.00, 0.000, 0.025],
    "persimmon-eaves":    [0.00000, 0.00160, -0.82, -0.05, 0.045, 0.022],
    "cloud-terrace":      [0.00000, 0.00150, -0.94, -0.06, 0.088, 0.036],
    "osmanthus-moon":     [0.00000, 0.00180,  0.14, -0.96, 0.090, 0.020]
  };

  // 真·宣纸柔夜场景色温表：[warmth, chromaGain, warmGain, highlightGain]
  var NIGHT_PRESET_CFG = {
    "plum-snow":          [0.00, 0.50, 0.18, 0.75],
    "celadon-tea":        [1.00, 0.46, 0.22, 0.50],
    "orchid-pavilion":    [0.50, 0.44, 0.15, 0.55],
    "autumn-egret":       [0.70, 0.48, 0.19, 0.95],
    "pine-moon":          [0.20, 0.44, 0.15, 1.00],
    "suzhou-garden":      [0.60, 0.48, 0.22, 0.80],
    "wisteria-courtyard": [0.25, 0.52, 0.16, 0.72],
    "ginkgo-bell":        [0.85, 0.50, 0.24, 0.85],
    "persimmon-eaves":    [0.75, 0.52, 0.26, 0.80],
    "cloud-terrace":      [0.35, 0.48, 0.18, 0.90],
    "osmanthus-moon":     [0.90, 0.48, 0.24, 0.70]
  };

  var GL_FLOW_KIND = {
    "celadon-tea":     1.0, // 茶烟柔和蜿蜒上升，关闭瀑布水沫亮泽
    "osmanthus-moon":  1.0, // 小铜香炉清烟柔和上升，关闭水沫亮泽
    "pine-moon":       2.0, // 山腰薄岚低速横向漂移，关闭水沫亮泽
    "suzhou-garden":   2.0, // 园林远水薄岚低速横向漂移，关闭水沫亮泽
    "persimmon-eaves": 2.0, // 马头墙外极淡秋雾慢漂
    "cloud-terrace":   2.0  // 山谷云海与云瀑慢速翻涌横流
  };

  var GL_VERT_SRC = [
    "attribute vec2 aPos;",
    "varying vec2 vScreenUv;",
    "void main(){",
    "  vScreenUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);",
    "  gl_Position = vec4(aPos, 0.0, 1.0);",
    "}"
  ].join("\n");

  var GL_FRAG_SRC = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH",
    "precision highp float;",
    "#else",
    "precision mediump float;",
    "#endif",
    "uniform sampler2D uArt;",
    "uniform sampler2D uMask;",
    "uniform vec4 uCover;",
    "uniform vec4 uReading;", // 屏幕归一化坐标，左、右、输入框上沿、下沿
    "uniform float uSidebar;",
    "uniform float uTime;",
    "uniform float uWaterAmp;",
    "uniform float uWindAmp;",
    "uniform vec3 uFlowVec;",
    "uniform float uFlowKind;",
    "uniform float uSparkle;",
    "uniform float uDarkMode;",
    "uniform vec4 uNightCfg;",
    "uniform float uNightMix;",
    "uniform float uBoatMode;",
    "uniform float uHasRipples;",
    "uniform vec4 uRipples[4];",
    "uniform float uBamboo;",
    "uniform float uLandscape;",
    "uniform float uSceneDetail;",
    "varying vec2 vScreenUv;",
    "",
    "vec3 applySoftNight(vec3 c){",
    "  vec3 inv = vec3(1.0) - c;",
    "  float lum = dot(inv, vec3(0.299, 0.587, 0.114));",
    "  vec3 night = mix(vec3(lum), inv, 1.12);",
    "  return clamp(night * vec3(0.76, 0.86, 1.02) + vec3(0.025, 0.04, 0.07), 0.0, 1.0);",
    "}",
    "",
    "// 真·宣纸柔夜：仅对亮度做压缩倒置，保留红梅/秋枫/暖烛/青瓷原始色度方向与月雪高光（0 额外采样）",
    "vec3 applyPaperNight(vec3 c){",
    "  float y = dot(c, vec3(0.2126, 0.7152, 0.0722));",
    "  vec3 chroma = c - vec3(y);",
    "  vec3 paper = vec3(0.052, 0.085, 0.136) + uNightCfg.x * vec3(0.037, 0.012, -0.018);",
    "  vec3 night = paper + (1.0 - y) * vec3(0.360, 0.405, 0.435);",
    "  night += chroma * uNightCfg.y;",
    "  float warm = max(c.r - c.b - 0.07, 0.0);",
    "  night += warm * uNightCfg.z * vec3(1.0, 0.72, 0.32);",
    "  float hl = clamp((y - 0.955) * 25.0, 0.0, 1.0);",
    "  night += hl * uNightCfg.w * vec3(0.19, 0.21, 0.21);",
    "  return clamp(night, 0.0, 1.0);",
    "}",
    "",
    "void main(){",
    "  vec2 uv = vec2(vScreenUv.x * uCover.x + uCover.z, vScreenUv.y * uCover.y + uCover.w);",
    "  vec3 m = texture2D(uMask, uv).rgb;",
    "  vec2 screen = vScreenUv;",
    "  float dx = max(uReading.x - screen.x, screen.x - uReading.y);",
    "  float dy = max(0.13 - screen.y, screen.y - uReading.w);",
    "  float outside = smoothstep(0.0, 0.075, max(dx, dy));",
    "  float body = mix(0.10, 0.025, smoothstep(uReading.z - 0.06, uReading.z, screen.y));",
    "  float guard = mix(body, 1.0, outside);",
    "  guard *= mix(0.38, 1.0, smoothstep(uSidebar - 0.03, uSidebar + 0.03, screen.x));",
    "  float wWater = m.r;",
    "  float wWind = m.g;",
    "  float wFlow = m.b;",
    "",
    "  // 1) 自然阵风植被摇曳（16~20s 周期阵风掠过 + 双采样防拉扯建筑边缘）",
    "  vec2 windOff = vec2(0.0);",
    "  if (wWind > 0.015 && uWindAmp > 0.0) {",
    "    float gust = 0.28 + 0.72 * smoothstep(-0.25, 0.85, sin(uTime * 0.36 + uv.x * 2.6));",
    "    float sx = sin(uTime * 1.38 + uv.x * 8.2 + uv.y * 4.4) * 0.72 + sin(uTime * 2.85 + uv.x * 18.0 - uv.y * 10.5) * 0.28;",
    "    float sy = cos(uTime * 1.12 + uv.x * 6.0 + uv.y * 5.2);",
    "    vec2 cand = vec2(sx, sy * 0.34) * (uWindAmp * gust * wWind);",
    "    float safeG = texture2D(uMask, clamp(uv + cand, 0.0, 1.0)).g;",
    "    windOff = cand * smoothstep(0.03, 0.22, safeG);",
    "  }",
    "",
    "  // 2) 多频透视水面波纹与倒影荡漾 + 动态雨滴落水实景椭圆折射波环",
    "  vec2 waterOff = vec2(0.0);",
    "  float waterSheen = 0.0;",
    "  if (wWater > 0.015 && uWaterAmp > 0.0) {",
    "    float persp = 0.72 + 0.58 * smoothstep(0.55, 1.0, uv.y);",
    "    float w1 = sin(uv.y * 74.0 - uTime * 2.05 + uv.x * 16.0);",
    "    float w2 = sin(uv.y * 128.0 + uTime * 1.35 - uv.x * 29.0);",
    "    float w3 = cos(uv.x * 42.0 + uv.y * 58.0 - uTime * 1.55);",
    "    vec2 candW = vec2((w1 * 0.62 + w2 * 0.38) * uWaterAmp, w3 * uWaterAmp * 0.38) * (wWater * persp);",
    "    // 雨滴实景折射波环：仅当存在活跃涟漪时进入循环，且按波带宽度早退，零空转开销",
    "    if (uHasRipples > 0.5) {",
    "      for (int ri = 0; ri < 4; ri++) {",
    "        vec4 rip = uRipples[ri];",
    "        if (rip.w > 0.001 && rip.z > 0.001 && rip.z < 0.999) {",
    "          vec2 rd = (uv - rip.xy) * vec2(1.0, 2.08);",
    "          float dist = length(rd);",
    "          float curR = rip.w * (1.0 - (1.0 - rip.z) * (1.0 - rip.z));",
    "          float delta = dist - curR;",
    "          if (abs(delta) < 0.036) {",
    "            float fade = (1.0 - rip.z) * smoothstep(0.0, 0.14, rip.z);",
    "            float env = exp(-(delta * delta) / 0.00018) * fade;",
    "            float rw = sin(delta * 195.0) * env;",
    "            vec2 rdir = rd / max(0.001, dist);",
    "            candW += vec2(rdir.x, rdir.y * 0.30) * (rw * 0.0056 * wWater);",
    "            waterSheen += max(0.0, rw) * wWater * 0.34;",
    "          }",
    "        }",
    "      }",
    "    }",
    "    float safeR = texture2D(uMask, clamp(uv + candW, 0.0, 1.0)).r;",
    "    waterOff = candW * smoothstep(0.04, 0.24, safeR);",
    "    waterSheen += max(0.0, (w1 * 0.55 + w2 * 0.45)) * wWater * uSparkle;",
    "  }",
    "",
    "  // 2.5) 烟雨江南乌篷船与船夫随波轻柔浮沉与微倾（±1.6px 极克制不扯裂周围水面）",
    "  vec2 boatOff = vec2(0.0);",
    "  if (uBoatMode > 0.5 && wWater < 0.28) {",
    "    float bx = smoothstep(0.680, 0.702, uv.x) * (1.0 - smoothstep(0.892, 0.916, uv.x));",
    "    float by = smoothstep(0.630, 0.652, uv.y) * (1.0 - smoothstep(0.806, 0.828, uv.y));",
    "    float bZone = bx * by * (1.0 - smoothstep(0.04, 0.28, wWater));",
    "    if (bZone > 0.01) {",
    "      float bobY = sin(uTime * 1.15) * 0.0018;",
    "      float tilt = sin(uTime * 0.85 + 0.7) * 0.0042;",
    "      boatOff = vec2(-(uv.y - 0.76) * tilt - sin(uTime * 0.37) * 0.0012, -bobY + (uv.x - 0.80) * tilt) * bZone;",
    "    }",
    "  }",
    "",
    "  vec2 baseUv = uv + windOff + waterOff + boatOff;",
    "  if (uBoatMode > 0.5 && uv.x > 0.813 && uv.x < 0.948 && uv.y > 0.65 && uv.y < 0.836) {",
    "    // 以上方握桨点为轴，桨梢绕小椭圆入水，掌心跟随，船篷保持原位。",
    "    vec2 oar = uv - vec2(0.834,0.684);",
    "    float strip = (1.0 - smoothstep(0.012,0.026,abs(oar.y-1.39*oar.x))) * smoothstep(-0.020,-0.005,oar.x) * (1.0-smoothstep(0.089,0.104,oar.x));",
    "    strip *= smoothstep(0.65,0.667,uv.y) * (1.0-smoothstep(0.814,0.835,uv.y));",
    "    float stroke = uTime * 1.24;",
    "    vec2 reach = vec2(0.0042*cos(stroke),0.0056*sin(stroke));",
    "    baseUv -= strip * (reach * clamp(oar.x / 0.083,-0.13,1.0) + waterOff);",
    "  }",
    "  if (uBamboo > 0.5 && uv.y > 0.63 && uv.y < 0.77) {",
    "    // 鹤颈以下固定，偶尔微微颔首。",
    "    float head = 1.0 - smoothstep(0.021, 0.056, length((uv - vec2(0.792, 0.690)) * vec2(1.2, 1.0)));",
    "    float nod = smoothstep(0.76, 1.0, sin(uTime * 0.39 + 0.55 * sin(uTime * 0.61)));",
    "    baseUv += vec2(0.0007, -0.0038) * head * nod;",
    "  }",
    "  if (uLandscape > 0.5 && wWater < 0.12) {",
    "    float skiff = 1.0 - smoothstep(0.078, 0.105, length((uv - vec2(0.821, 0.818)) * vec2(1.0, 1.55)));",
    "    baseUv.y -= skiff * sin(uTime * 0.94) * 0.0014;",
    "  }",
    "  float detailLight = 0.0;",
    "  float breeze = sin(uTime * 0.47) * 0.55 + sin(uTime * 0.83 + 0.7) * 0.45;",
    "  if (uSceneDetail == 1.0) {",
    "    // 挂点固定。纸签比铜铃慢半拍，横向移动背景和轮廓，防止撕裂。",
    "    vec2 bell = uv - vec2(0.693, 0.423);",
    "    float zone = (1.0 - smoothstep(0.025,0.040,abs(bell.x))) * (1.0 - smoothstep(0.224,0.245,bell.y));",
    "    float wave = sin(uTime * 1.78) * (0.44 + 0.28 * breeze);",
    "    float turn = wave * max(bell.y,0.0) * 0.032 + sin(uTime * 1.78 - 0.62) * max(bell.y - 0.11,0.0) * 0.042;",
    "    baseUv.x += turn * zone;",
    "    // 白墙到石阶上的疏影随着同一阵风缓慢移动，檐角保持稳定。",
    "    if (uv.y > 0.55 && uv.x < 0.40) {",
    "      float wall = (1.0 - smoothstep(0.20,0.40,uv.x)) * smoothstep(0.55,0.69,uv.y);",
    "      vec2 q = vec2(uv.x * 96.0 - uv.y * 25.0,uv.y * 62.0) + vec2(breeze,0.4*breeze);",
    "      float shade = sin(q.x + 1.7*sin(q.y*0.65)) + sin(q.y + 1.2*cos(q.x*0.56)) + sin(dot(q, vec2(1.7,1.9)));",
    "      detailLight = wall * (0.016 - 0.057*smoothstep(0.35,2.3,shade)) * (uDarkMode > 0.5 ? 0.43 : 1.0);",
    "    }",
    "    if (uDarkMode > 0.5 && uv.x > 0.75) {",
    "      float windowGlow = 1.0 - smoothstep(0.055,0.155,length((uv - vec2(0.915,0.692))*vec2(1.0,0.72)));",
    "      detailLight += windowGlow * (0.011 + 0.007*sin(2.14*uTime) + 0.003*breeze);",
    "    }",
    "  } else if (uSceneDetail == 2.0) {",
    "    // 只移动火焰上半部，瓷盏表面映出同频细光。",
    "    float flicker = sin(uTime * 3.3) * 0.62 + sin(uTime * 5.7) * 0.38;",
    "    vec2 flame = uv - vec2(0.960, 0.486);",
    "    baseUv.x -= (1.0 - smoothstep(0.008,0.021,length(flame * vec2(1.8,0.62)))) * max(0.02 - flame.y,0.0) * 0.08 * flicker;",
    "    vec2 tea = (uv - vec2(0.811, 0.694)) * vec2(1.0,3.2);",
    "    detailLight = (1.0 - smoothstep(0.026,0.048,length(tea))) * (0.018 + 0.012 * flicker) * sin(tea.x * 110.0 + breeze);",
    "    // 右上竹叶的投影落在窗下素墙，避开窗棂和瓷器。",
    "    vec2 paper = (uv - vec2(0.744,0.342)) * vec2(1.0,0.54);",
    "    float shadow = 1.0-smoothstep(0.03,0.139,length(paper));",
    "    baseUv.x += shadow * 0.0021 * breeze;",
    "    detailLight -= shadow * 0.017 * sin(uv.x*48.0+uv.y*28.0+breeze);",
    "  } else if (uSceneDetail == 3.0) {",
    "    float breast = 1.0 - smoothstep(0.015,0.057,length(uv - vec2(0.846,0.650)));",
    "    baseUv.y += breast * 0.0015 * sin(uTime * 1.8);",
    "    // 白鹭静立时偶尔垂首，眨眼只影响虹膜，腿和倒影不随头部摆动。",
    "    float cycle = mod(uTime,18.0);",
    "    if ((cycle < 2.0 || cycle > 8.6) && uv.x > 0.71 && uv.x < 0.85 && uv.y > 0.46 && uv.y < 0.60) {",
    "      float dip = smoothstep(0.84,0.995,sin(uTime*0.43 + 0.3*sin(uTime*0.88)));",
    "      dip *= smoothstep(0.0,0.5,max(2.0-cycle,cycle-8.6));",
    "      vec2 neck = (uv - vec2(0.801,0.579)) * vec2(1.778,1.0);",
    "      float head = 1.0 - smoothstep(0.041,0.065,length((uv - vec2(0.788,0.532))*vec2(1.12,1.0)));",
    "      baseUv += vec2(-neck.y*0.5625,neck.x) * (0.105*dip*head);",
    "      vec2 eye = uDarkMode == 1.0 ? vec2(0.7919,0.5191) : vec2(0.7924,0.5224);",
    "      vec2 e = (baseUv-eye)*vec2(1.778,1.0);",
    "      float blink = 1.0 - smoothstep(0.018,0.115,abs(mod(uTime + 0.52*sin(0.75*uTime),6.8)-3.2));",
    "      baseUv.y += e.y * 3.0 * blink * (1.0-smoothstep(0.0028,0.0068,length(e)));",
    "    }",
    "  } else if (uSceneDetail == 4.0 && uv.y < 0.61) {",
    "    float swing = sin(uTime * 1.16 + 19.0 * uv.x - uv.y * 2.8);",
    "    baseUv.x += wWind * smoothstep(0.08,0.54,uv.y) * 0.0034 * swing;",
    "  } else if (uSceneDetail == 4.0 && wWater > 0.0) {",
    "    detailLight = wWater * (0.012+0.012*sin(uv.y*63.0+breeze)) * smoothstep(0.15,0.38,abs(uv.x-0.50));",
    "  } else if (uSceneDetail == 5.0) {",
    "    float lamp = 1.0 - smoothstep(0.016,0.035,length((uv - vec2(0.662,0.499)) * vec2(1.0,0.38)));",
    "    baseUv.x += lamp * max(0.0,uv.y - 0.445) * 0.028 * breeze;",
    "  } else if (uSceneDetail == 6.0) {",
    "    float halo = 1.0 - smoothstep(0.015,0.105,length((uv - vec2(0.694,0.202))*vec2(1.0,0.56)));",
    "    detailLight = halo * 0.027 * sin(uv.y * 38.0 + uTime * 0.26);",
    "  } else if (uSceneDetail == 7.0 || uSceneDetail == 8.0 || uSceneDetail == 13.0) {",
    "    float flutter = sin(uv.x * 49.0 + uv.y * 32.0 + breeze) * sin(uv.y * 50.0 - breeze);",
    "    detailLight = flutter * 0.024 * wWind;",
    "    // 柿枝、桂窗、竹林分别把光影投到白墙、窗内和左侧院墙。",
    "    vec2 target = uSceneDetail == 7.0 ? vec2(0.911,0.657) : (uSceneDetail == 8.0 ? vec2(0.085,0.374) : vec2(0.192,0.696));",
    "    float panel = 1.0-smoothstep(0.036,0.141,length((uv-target)*vec2(1.0,uSceneDetail==13.0?0.98:0.61)));",
    "    float sway = sin(uTime*1.38+uv.x*8.2+uv.y*4.4) * (0.28+0.72*smoothstep(-0.25,0.85,sin(uTime*0.36+uv.x*2.6)));",
    "    float veins = sin(uv.x*88.0+uv.y*33.0+sway+1.2*sin(uv.y*21.0)) + sin(uv.y*76.0+breeze);",
    "    detailLight += panel * (0.012 - 0.042*smoothstep(0.28,1.95,veins)) * (uDarkMode>0.5?0.52:1.0);",
    "    if (uSceneDetail == 8.0) detailLight += panel * 0.018 * sin(uv.x * 36.0 + uv.y * 14.0 + uTime * 0.19);",
    "  } else if (uSceneDetail == 9.0 && wWater > 0.05) {",
    "    float ray = sin(uv.x * 71.0 + uv.y * 9.0 + breeze) + sin(uv.y * 85.0 + uTime * 0.68);",
    "    detailLight = 0.048 * smoothstep(1.48,2.0,ray) * wWater;",
    "  } else if (uSceneDetail == 10.0) {",
    "    detailLight = wWater * 0.026 * sin(uv.x * 70.0 + uTime * 0.68);",
    "  } else if (uSceneDetail == 11.0 || uSceneDetail == 15.0) {",
    "    detailLight = 0.024 * wWater * sin(uv.y * 123.0 - uTime * 1.32 + 2.0 * sin(uv.x * 24.0 + breeze));",
    "  } else if (uSceneDetail == 12.0 || uSceneDetail == 16.0) {",
    "    detailLight = 0.035 * wFlow * sin(uv.x * 16.0 + uTime * 0.31);",
    "  } else if (uSceneDetail == 14.0) {",
    "    detailLight = 0.029 * wWind * sin(uv.x * 28.0 + uv.y * 29.0 + breeze);",
    "  }",
    "  baseUv = clamp(baseUv, 0.0, 1.0);",
    "  vec3 col = texture2D(uArt, baseUv).rgb;",
    "",
    "  // 3) 双相位无接缝活水/茶烟/薄岚流动（uFlowKind: 0=溪瀑水丝, 1=青瓷茶烟柔升, 2=松风薄岚缓移）",
    "  if (wFlow > 0.02 && uFlowVec.z > 0.0) {",
    "    float spd = uFlowVec.z;",
    "    if (uLandscape > 0.5) spd *= uv.y < 0.375 ? 0.85 : (uv.y < 0.58 ? 1.16 : 0.97);",
    "    float p0 = fract(uTime * spd);",
    "    float p1 = fract(uTime * spd + 0.5);",
    "    float bl = abs(2.0 * p0 - 1.0);",
    "    vec2 dir = uFlowVec.xy;",
    "    float travel = 0.028 * wFlow;",
    "    if (uFlowKind > 0.5 && uFlowKind < 1.5) {",
    "      dir.x += sin(uv.y * 24.0 + uTime * 0.72) * 0.16;",
    "      travel *= 0.42;",
    "    } else if (uFlowKind >= 1.5) {",
    "      travel *= 0.62;",
    "    }",
    "    vec2 fuv0 = clamp(uv - dir * ((p0 - 0.5) * travel) + waterOff * 0.5, 0.0, 1.0);",
    "    vec2 fuv1 = clamp(uv - dir * ((p1 - 0.5) * travel) + waterOff * 0.5, 0.0, 1.0);",
    "    vec3 fc0 = texture2D(uArt, fuv0).rgb;",
    "    vec3 fc1 = texture2D(uArt, fuv1).rgb;",
    "    vec3 flowCol = mix(fc0, fc1, bl);",
    "    if (uFlowKind < 0.5) {",
    "      float along = dot(uv, dir) * 95.0 - uTime * (spd * 18.0);",
    "      float across = dot(uv, vec2(-dir.y, dir.x)) * 140.0;",
    "      float foam = smoothstep(0.55, 0.98, sin(along + sin(across) * 1.4)) * wFlow * (uDarkMode > 0.5 ? 0.10 : 0.075);",
    "      flowCol += vec3(foam);",
    "    }",
    "    col = mix(col, flowCol, smoothstep(0.04, 0.35, wFlow));",
    "  }",
    "",
    "  // 柔和微水光",
    "  if (waterSheen > 0.001) {",
    "    vec3 sheenTint = uDarkMode > 0.5 ? vec3(0.72, 0.86, 1.0) : vec3(1.0, 0.98, 0.92);",
    "    col = clamp(col + sheenTint * (waterSheen * (uDarkMode > 0.5 ? 0.55 : 0.42)), 0.0, 1.0);",
    "  }",
    "",
    "  // 中央静态像素免除二次原画纹理采样，仅对发生实际位移或流水的像素混回原图",
    "  if (guard < 0.999 && (wWater > 0.015 || wWind > 0.015 || wFlow > 0.02 || boatOff.x != 0.0 || boatOff.y != 0.0)) {",
    "    col = mix(texture2D(uArt, uv).rgb, col, guard);",
    "  }",
    "  // 日景只增强前景中间调和颜料色差，留白与天空不加深。",
    "  if (uDarkMode < 0.5) {",
    "    float ink = dot(col,vec3(0.2126,0.7152,0.0722));",
    "    float pigment = (1.0 - smoothstep(0.74,0.95,ink)) * smoothstep(0.03,0.26,ink);",
    "    col += ((col - vec3(ink))*0.081 + (ink-0.62)*0.064) * pigment * mix(0.45,1.0,guard);",
    "  }",
    "  col = clamp(col + vec3(1.0,0.92,0.76) * detailLight * guard, 0.0, 1.0);",
    "  if (uNightMix > 0.001) {",
    "    col = mix(col, applyPaperNight(col), uNightMix);",
    "  } else if (uDarkMode > 1.5) {",
    "    col = applySoftNight(col);",
    "  }",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  function createGlTexture(gl) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  function ensureGlEngine() {
    if (glFailed || !glCanvasEl) return false;
    if (glCtx && glProg) return true;
    try {
      var opts = { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power", preserveDrawingBuffer: true };
      var gl = glCanvasEl.getContext("webgl2", opts) || glCanvasEl.getContext("webgl", opts);
      if (!gl) { glFailed = true; return false; }

      function compile(type, src) {
        var sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          gl.deleteShader(sh);
          return null;
        }
        return sh;
      }
      var vs = compile(gl.VERTEX_SHADER, GL_VERT_SRC);
      var fs = compile(gl.FRAGMENT_SHADER, GL_FRAG_SRC);
      if (!vs || !fs) { glFailed = true; return false; }
      var prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        glFailed = true;
        return false;
      }

      var vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      glCtx = gl;
      glProg = prog;
      glVbo = vbo;
      glTexArt = createGlTexture(gl);
      glTexMask = createGlTexture(gl);
      // 占位 1x1 黑遮罩，确保遮罩未就绪时也不发生未绑定纹理警告
      gl.bindTexture(gl.TEXTURE_2D, glTexMask);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      glLocs = {
        aPos: gl.getAttribLocation(prog, "aPos"),
        uArt: gl.getUniformLocation(prog, "uArt"),
        uMask: gl.getUniformLocation(prog, "uMask"),
        uCover: gl.getUniformLocation(prog, "uCover"),
        uReading: gl.getUniformLocation(prog, "uReading"),
        uSidebar: gl.getUniformLocation(prog, "uSidebar"),
        uTime: gl.getUniformLocation(prog, "uTime"),
        uWaterAmp: gl.getUniformLocation(prog, "uWaterAmp"),
        uWindAmp: gl.getUniformLocation(prog, "uWindAmp"),
        uFlowVec: gl.getUniformLocation(prog, "uFlowVec"),
        uFlowKind: gl.getUniformLocation(prog, "uFlowKind"),
        uSparkle: gl.getUniformLocation(prog, "uSparkle"),
        uDarkMode: gl.getUniformLocation(prog, "uDarkMode"),
        uNightCfg: gl.getUniformLocation(prog, "uNightCfg"),
        uNightMix: gl.getUniformLocation(prog, "uNightMix"),
        uBoatMode: gl.getUniformLocation(prog, "uBoatMode"),
        uBamboo: gl.getUniformLocation(prog, "uBamboo"),
        uLandscape: gl.getUniformLocation(prog, "uLandscape"),
        uSceneDetail: gl.getUniformLocation(prog, "uSceneDetail"),
        uHasRipples: gl.getUniformLocation(prog, "uHasRipples"),
        uRipples: gl.getUniformLocation(prog, "uRipples[0]")
      };
      glStateDirty = true;
      return true;
    } catch (e) {
      glFailed = true;
      return false;
    }
  }

  // 高分屏等比限制渲染像素，避免宽高分别截断后，山水画与前景精灵错位。
  function syncGlCanvasSize(w, h) {
    if (!glCanvasEl) return;
    var vw = Math.max(320, w || window.innerWidth || 1280);
    var vh = Math.max(240, h || window.innerHeight || 800);
    var maxPixels = state.gentle ? 1600 * 900 : 3840 * 2160;
    var glDpr = Math.min(state.gentle ? 1 : 3, window.devicePixelRatio || 1,
      Math.sqrt(maxPixels / (vw * vh)), 4096 / Math.max(vw, vh));
    var tw = Math.max(1, Math.round(vw * glDpr));
    var th = Math.max(1, Math.round(vh * glDpr));
    if (glCanvasEl.width !== tw || glCanvasEl.height !== th) {
      glCanvasEl.width = tw;
      glCanvasEl.height = th;
      glStateDirty = true;
    }
  }

  function uploadGlImage(url, isMask) {
    if (!url || !ensureGlEngine()) return;
    var seq = ++glLoadSeq;
    var img = new window.Image();
    img.decoding = "async";
    img.onload = function () {
      if (destroyed || !glCtx || !glCanvasEl) return;
      if (isMask && url !== glMaskUrl) return;
      if (!isMask && url !== glArtUrl) return;
      try {
        var gl = glCtx;
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        gl.bindTexture(gl.TEXTURE_2D, isMask ? glTexMask : glTexArt);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        if (isMask) {
          glMaskReady = true;
        } else {
          glArtReady = true;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            glArtDims = [img.naturalWidth, img.naturalHeight];
          }
          syncGlCanvasSize(window.innerWidth || 1280, window.innerHeight || 800);
        }
        if (glActive && glArtReady) {
          glStateDirty = true;
          glCanvasEl.classList.add("show");
          if (artImgEl) artImgEl.style.visibility = "hidden";
          drawGlFrame(fxElapsed);
        }
        if (glPreset === "ink-koi" && glMaskReady) {
          rebuildKoiLeafOverlay();
        }
      } catch (e) { /* ignore */ }
      void seq;
    };
    img.src = url;
    if (isMask) glMaskImgObj = img;
    else { glArtImgObj = img; egretTile = null; }
  }

  // 每个场景一次只处理自己的局部细节，位置用原画坐标表示。
  var SCENE_DETAIL = {
    "ginkgo-bell": 1, "celadon-tea": 2, "autumn-egret": 3, "wisteria-courtyard": 4,
    "suzhou-garden": 5, "pine-moon": 6, "persimmon-eaves": 7, "osmanthus-moon": 8,
    "ink-koi": 9, "plum-snow": 10, "orchid-pavilion": 11, "cloud-terrace": 12,
    "bamboo-wind": 13, "peach-blossom": 14, "rain-ripple": 15, "ink-wash": 16
  };

  // 18 秒内完成一次回首、两次顺羽和抬头。头的偏航与俯仰分别投影，喙转向正面时自然缩短。
  function egretPose(seconds) {
    var t = seconds % 18 - 2;
    if (t <= 0 || t >= 6.6) return null;
    function ease(x) {
      x = Math.min(1, Math.max(0, x));
      return x * x * (3 - 2 * x);
    }
    var turn = ease((t - 0.25) / 1.85) * ease((6.35 - t) / 1.85);
    var contact = ease((t - 1.9) / 0.43) * ease((4.7 - t) / 0.36);
    var sweep = Math.PI * 2 * (t - 2.25) / 1.10;
    var stroke = contact * (0.5 - 0.5 * Math.cos(sweep));
    var yaw = Math.PI * turn, pitch = 0.334 + 0.57 * turn + 0.095 * contact;
    return {
      alpha: ease(t / 0.25) * ease((6.6 - t) / 0.25),
      turn: turn, facing: -Math.cos(yaw),
      x: 429 + 63 * turn - 20 * Math.sin(yaw) + 44 * stroke,
      y: 184 - 25 * Math.sin(yaw) - 15 * turn + 19 * contact + 26 * stroke + 8 * contact * Math.sin(sweep),
      dx: -208 * Math.cos(pitch) * Math.cos(yaw), dy: 208 * Math.sin(pitch),
      blink: contact * ease((stroke - 0.55) / 0.34)
    };
  }

  // 以 4K 原画中 (2640,940) 为局部原点。两条颈线从固定胸骨弯向枕部，保留原画的翅、腿和倒影。
  function paintEgret(g, pose, night) {
    var x = pose.x, y = pose.y, side = pose.facing;
    var back = -side, arch = Math.sin(pose.turn * Math.PI);
    var edge = night ? "#dbb98b" : "#80725e";
    var shade = night ? "#23394e" : "#e3d7c4";
    var plumage = night ? "#43576b" : "#fffdf5";
    var light = night ? "#978c7e" : "#ffffff";
    var nape = x + (45 + pose.turn * 5) * back, bend = 412 - 15 * pose.turn - 9 * arch;
    var neck = g.createLinearGradient(0, y - 14, 0, 387);
    neck.addColorStop(0, night ? "#36475b" : "#f3eee3");
    neck.addColorStop(0.24, night ? "#344860" : "#f1e9db");
    neck.addColorStop(0.57, night ? "#46596a" : "#fffdf4");
    neck.addColorStop(0.87, night ? "#3c5064" : "#eee6d9");
    neck.addColorStop(1, night ? "#33435400" : "#e6d8c800");
    g.lineCap = "round";
    g.lineWidth = 3.2;
    var ink = g.createLinearGradient(0, 345, 0, 387);
    ink.addColorStop(0, edge); ink.addColorStop(1, edge + "00");
    g.strokeStyle = ink;
    g.fillStyle = neck;
    g.beginPath();
    g.moveTo(383, 382);
    g.bezierCurveTo(bend - 26, 286, nape - 24, y + 97, nape - 27, y + 51);
    g.bezierCurveTo(nape - 28, y - 10 - 28 * pose.turn, x - 56, y - 10 - 21 * pose.turn, x - 15, y - 9);
    g.lineTo(x + 15, y - 9);
    g.bezierCurveTo(x + 40, y - 8, nape + 25, y + 9, nape + 27, y + 51);
    g.bezierCurveTo(nape + 27, y + 101, bend + 34, 294, 448, 361);
    g.quadraticCurveTo(449, 372, 457, 376);
    g.stroke();
    g.lineTo(446, 390);
    g.lineTo(390, 391);
    g.fill();
    // 羽丝顺着颈部收拢，前胸保留底图笔触。
    for (var k = -6; k <= 6; k++) {
      g.strokeStyle = k % 2 ? (night ? "#c9b59726" : "#b4a48929") : (night ? "#152c413a" : "#ffffff9e");
      g.lineWidth = 1.1 + (k + 6) % 3 * 0.62;
      g.beginPath();
      g.moveTo(417 + 4.6 * k, 369 - 11 * Math.sin(k * 5));
      g.bezierCurveTo(bend + k * 4.5, 287, nape + k * 4, y + 98, nape + k * 3.9, y + 34 + 12 * Math.cos(k * 7));
      g.stroke();
    }

    g.save();
    g.translate(x, y);
    // 侧脸是原画上独立的刚性部件，绕枕部转动，保留工笔眼线、额羽与喙部明暗。
    // 正对观者时用正面投影，避免翻面瞬间头和喙消失。
    if (Math.abs(side) >= 0.74) {
      var r = glArtImgObj.naturalWidth / 3840;
      var offset = night ? -5 : 0;
      // 转向观者时侧脸和喙一起缩短，与正面投影在相同的喙尖位置交接。
      g.scale(-side, 1);
      g.rotate(0.334 - Math.asin(pose.dy / 208));
      g.translate(-429, -184 - offset);
      g.save();
      g.beginPath();
      g.moveTo(227, 259 + offset);
      g.quadraticCurveTo(245, 237 + offset, 353, 183 + offset);
      g.bezierCurveTo(398, 124 + offset, 478, 131 + offset, 500, 201 + offset);
      g.lineTo(500, 213 + offset);
      g.bezierCurveTo(488, 230 + offset, 468, 213 + offset, 446, 230 + offset);
      g.quadraticCurveTo(439, 216 + offset, 402, 221 + offset);
      g.lineTo(363, 220 + offset); g.closePath(); g.clip();
      g.drawImage(glArtImgObj, 2850 * r, 1050 * r, 311 * r, 163 * r, 210, 110, 311, 163);
      g.restore();
      for (var plume = 0; plume < 3; plume++) {
        g.lineWidth = 1.7 - plume * 0.3; g.strokeStyle = edge;
        g.beginPath(); g.moveTo(458, 153 + offset + plume * 7);
        g.bezierCurveTo(493, 162 + plume * 6, 526, 215 + plume * 11, 578 - plume * 16, 221 + plume * 19);
        g.stroke();
      }
      if (pose.blink > 0.04) {
        g.globalAlpha = pose.blink;
        g.fillStyle = night ? "#354656" : "#f7efe0";
        g.beginPath(); g.ellipse(400, 185 + offset, 13, 11, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#292623"; g.lineWidth = 2.8;
        g.beginPath(); g.moveTo(388, 185 + offset); g.quadraticCurveTo(401, 191 + offset, 412, 181 + offset); g.stroke();
      }
      g.restore();
      return;
    }
    var crown = g.createLinearGradient(-9, -39, 6, 34);
    crown.addColorStop(0, light);
    crown.addColorStop(0.54, plumage);
    crown.addColorStop(1, shade);
    var radius = 39 + 28 * side * side;
    g.fillStyle = crown;
    g.strokeStyle = edge;
    g.lineWidth = 2.4;
    g.beginPath();
    g.ellipse(0, 0, radius, 38, side * 0.26, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = edge;
    g.beginPath();
    g.ellipse(0, 0, radius, 38, side * 0.26, Math.PI, 2 * Math.PI);
    g.stroke();
    for (var line = 0; line < 6; line++) {
      g.strokeStyle = line % 2 ? (night ? "#e8dbb359" : "#af947754") : (night ? "#101e3140" : "#ffffffbc");
      g.beginPath();
      g.moveTo(-radius * 0.84, line * 3 - 6);
      g.quadraticCurveTo(side * 13, line * 4 - 35, radius * 0.80, line * 3 - 6);
      g.stroke();
    }
    for (var i = 0; i < 3; i++) {
      g.lineWidth = 1.6 - i * 0.32;
      g.beginPath();
      g.moveTo(back * 23, -30 + i * 9);
      g.bezierCurveTo(back * 83, -12, back * 91, 42 + i * 10, back * (146 - i * 12), 57 + i * 14);
      g.stroke();
    }
    // 喙基随头部转动。喙尖沿折翼上缘向后划过，两次轻啄之间略微离开羽毛。
    var bx = side * 47, by = 22;
    var dx = pose.dx - bx, dy = pose.dy - by;
    var length = Math.hypot(dx, dy);
    g.save();
    g.translate(bx, by);
    g.rotate(Math.atan2(dy, dx));
    g.fillStyle = night ? "#111e2b" : "#393529";
    g.strokeStyle = night ? "#b09268" : "#211e1b";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-12, -8);
    g.quadraticCurveTo(length * 0.53, -11, length, 0);
    g.quadraticCurveTo(length * 0.78, 6, -12, 8);
    g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-8, -2);
    g.quadraticCurveTo(length * 0.44, -4, length * 0.95, 0);
    g.strokeStyle = "#d8c6a1"; g.stroke();
    g.restore();
    for (var eye = -1; eye <= 1; eye += 2) {
      var ex = side * 30 + eye * 24 * (1 - Math.abs(side));
      if (eye * side < -0.25) continue;
      var openness = 1 - pose.blink * 0.94;
      g.strokeStyle = "#25241e"; g.fillStyle = "#d6ae69"; g.lineWidth = 2.6;
      g.beginPath(); g.ellipse(ex, 0, 9, 8 * openness, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(ex, 0, 5.6, 6 * openness, 0, 0, Math.PI * 2);
      g.fillStyle = "#14191d"; g.fill();
      if (openness > 0.35) {
        g.fillStyle = "#fff"; g.beginPath(); g.arc(ex - 1.7, -2.5, 1.9, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
  }

  // 只更新头颈所在的小块纹理。画笔层与底图一起采样，不会受输入时粒子淡出影响而出现重影。
  var egretTile = null;
  function updateEgret(gl, time) {
    var pose = egretPose(time);
    if (!pose && !egretTile) return;
    var img = glArtImgObj;
    if (!img || img.naturalWidth < 2560 || glDarkMode > 1) return;
    var scale = img.naturalWidth / 3840;
    var left = 2784 * scale, top = 996 * scale;
    var w = 630 * scale, h = 426 * scale;
    if (!egretTile) {
      var tile = document.createElement("canvas");
      tile.width = w; tile.height = h;
      egretTile = tile.getContext("2d");
    }
    var g = egretTile;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(img, left, top, w, h, 0, 0, w, h);
    if (pose) {
      g.save();
      g.setTransform(scale, 0, 0, scale, -144 * scale, -56 * scale);
      // 取同一水平线的空白宣纸，避开右侧芦花和肩背轮廓。
      g.save();
      g.beginPath();
      g.moveTo(180, 108); g.lineTo(590, 108); g.lineTo(590, 288);
      g.lineTo(480, 317); g.lineTo(453, 345); g.lineTo(441, 347);
      g.lineTo(390, 347); g.lineTo(378, 345); g.lineTo(180, 278); g.closePath(); g.clip();
      g.drawImage(img, left - 540 * scale, top, w, h, 144, 56, 630, 426);
      g.restore();
      paintEgret(g, pose, glDarkMode === 1);
      // 在胸口逐行接回原画，不让颈部笔触在肩线上突然截断。
      for (var y = 339; y < 390; y += 3) {
        var blend = (y - 339) / 51;
        g.globalAlpha = blend * blend * (3 - 2 * blend);
        g.drawImage(img, 3000 * scale, (940 + y) * scale, 117 * scale, 3 * scale, 360, y, 117, 3);
      }
      g.restore();
      if (pose.alpha < 1) {
        g.globalAlpha = 1 - pose.alpha;
        g.drawImage(img, left, top, w, h, 0, 0, w, h);
        g.globalAlpha = 1;
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, glTexArt);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, left, top, gl.RGBA, gl.UNSIGNED_BYTE, g.canvas);
    if (!pose) egretTile = null;
  }

  function drawGlFrame(timeSec) {
    if (!glActive || !glCtx || !glProg || !glArtReady || !glCanvasEl) return;
    var gl = glCtx;
    var wasDirty = glStateDirty;
    if (glStateDirty) {
      glStateDirty = false;
      var cw = glCanvasEl.width || 1;
      var ch = glCanvasEl.height || 1;
      var cfg = GL_PRESET_CFG[glPreset] || GL_PRESET_CFG["rain-ripple"];
      var cov = computeCoverUv(cw, ch, glArtDims[0], glArtDims[1]);

      gl.viewport(0, 0, cw, ch);
      gl.useProgram(glProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, glVbo);
      gl.enableVertexAttribArray(glLocs.aPos);
      gl.vertexAttribPointer(glLocs.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, glTexArt);
      gl.uniform1i(glLocs.uArt, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, glTexMask);
      gl.uniform1i(glLocs.uMask, 1);

      gl.uniform4f(glLocs.uCover, cov.sx, cov.sy, cov.ox, cov.oy);
      var box = readingBox;
      var vw = window.innerWidth || 1280, vh = window.innerHeight || 800;
      gl.uniform4f(glLocs.uReading, box ? box.left / vw : 0.28, box ? box.right / vw : 0.72,
        box ? box.top / vh : 0.82, box ? box.bottom / vh : 0.94);
      gl.uniform1f(glLocs.uSidebar, lastSideW > 0 ? lastSideW / vw : -1);
      gl.uniform1f(glLocs.uWaterAmp, glMaskReady ? cfg[0] : 0.0);
      gl.uniform1f(glLocs.uWindAmp, glMaskReady ? cfg[1] : 0.0);
      gl.uniform3f(glLocs.uFlowVec, cfg[2], cfg[3], glMaskReady ? cfg[4] : 0.0);
      if (glLocs.uFlowKind) gl.uniform1f(glLocs.uFlowKind, GL_FLOW_KIND[glPreset] || 0.0);
      gl.uniform1f(glLocs.uSparkle, glMaskReady ? cfg[5] : 0.0);
      gl.uniform1f(glLocs.uDarkMode, glDarkMode);
      if (glLocs.uNightCfg) {
        var ncfg = NIGHT_PRESET_CFG[glPreset] || [0.35, 0.46, 0.16, 0.60];
        gl.uniform4f(glLocs.uNightCfg, ncfg[0], ncfg[1], ncfg[2], ncfg[3]);
      }
      gl.uniform1f(glLocs.uBoatMode, glPreset === "rain-ripple" && glMaskReady ? 1.0 : 0.0);
      gl.uniform1f(glLocs.uBamboo, glPreset === "bamboo-wind" ? 1 : 0);
      gl.uniform1f(glLocs.uLandscape, glPreset === "ink-wash" && glMaskReady ? 1 : 0);
      gl.uniform1f(glLocs.uSceneDetail, SCENE_DETAIL[glPreset] || 0);
    }

    if (glPreset === "autumn-egret") updateEgret(gl, timeSec);
    gl.uniform1f(glLocs.uTime, timeSec);
    // 真·宣纸柔夜 420ms 平滑插值（无过渡时直接固定值，零额外循环）
    if (glLocs.uNightMix) {
      var curMix = glNightTarget;
      if (glNightStartAt > 0 && Math.abs(glNightMix - glNightTarget) > 0.001) {
        var nowMs = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
        var tN = Math.min(1, Math.max(0, (nowMs - glNightStartAt) / 420));
        var easedN = tN * tN * (3 - 2 * tN);
        curMix = glNightStart + (glNightTarget - glNightStart) * easedN;
        if (tN >= 1) { curMix = glNightTarget; glNightStartAt = 0; }
      }
      if (wasDirty || Math.abs(curMix - glNightMix) > 0.0005) {
        glNightMix = curMix;
        gl.uniform1f(glLocs.uNightMix, glNightMix);
      }
    }
    // 零耦合判定本帧是否存在活跃实景涟漪：无涟漪时完全跳过着色器 4 圈折射循环与 uniform4fv 传输
    var hasRip = false;
    for (var ri = 0; ri < 16; ri += 4) {
      if (glRippleBuf[ri + 3] > 0.001 && glRippleBuf[ri + 2] > 0.001 && glRippleBuf[ri + 2] < 0.999) {
        hasRip = true;
        break;
      }
    }
    if (glLocs.uHasRipples && (wasDirty || hasRip !== glHasRipples)) {
      gl.uniform1f(glLocs.uHasRipples, hasRip ? 1.0 : 0.0);
    }
    if (glLocs.uRipples && (hasRip || glHasRipples)) {
      gl.uniform4fv(glLocs.uRipples, glRippleBuf);
    }
    glHasRipples = hasRip;

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function syncGlLayer(w, h, preset, dark, artInfo, filterCss, blurScaleCss) {
    if (!glCanvasEl) return;
    var wantGl = Boolean(
      state.enabled && !previewPreset &&
      state.animated &&
      artInfo &&
      preset !== "star-symphony" && ART_PRESET_SET[preset] &&
      ensureGlEngine()
    );
    if (!wantGl) {
      glActive = false;
      glRippleBuf.fill(0);
      glHasRipples = false;
      glCanvasEl.classList.remove("show");
      if (artImgEl) artImgEl.style.visibility = "";
      return;
    }

    var nextDarkMode = artInfo.synthDark ? 2.0 : (dark ? 1.0 : 0.0);
    var wantPaperNight = Boolean(artInfo.paperNight && dark);
    var nextNightTarget = wantPaperNight ? 1.0 : 0.0;
    if (glPreset !== preset) {
      glRippleBuf.fill(0);
      glHasRipples = false;
      // 切换场景时立即清空旧遮罩并重置为 1×1 黑占位，杜绝上一套遮罩串入新场景
      glMaskUrl = "";
      glMaskReady = false;
      if (glCtx && glTexMask) {
        try {
          glCtx.bindTexture(glCtx.TEXTURE_2D, glTexMask);
          glCtx.texImage2D(glCtx.TEXTURE_2D, 0, glCtx.RGBA, 1, 1, 0, glCtx.RGBA, glCtx.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
        } catch (e) { /* ignore */ }
      }
      glNightTarget = nextNightTarget;
      glNightMix = nextNightTarget;
      glNightStart = nextNightTarget;
      glNightStartAt = 0;
      glNightPreset = preset;
      glStateDirty = true;
    } else {
      if (glDarkMode !== nextDarkMode || !glActive) glStateDirty = true;
      if (nextNightTarget !== glNightTarget) {
        glNightStart = glNightMix;
        glNightTarget = nextNightTarget;
        if (artInfo.url !== glArtUrl || prefersReducedMotion() || document.visibilityState === "hidden" || glNightPreset !== preset) {
          glNightMix = nextNightTarget;
          glNightStartAt = 0;
        } else {
          glNightStartAt = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
        }
        glNightPreset = preset;
        glStateDirty = true;
      }
    }
    glActive = true;
    glPreset = preset;
    glDarkMode = nextDarkMode;
    if (glCanvasEl.style.filter !== filterCss) glCanvasEl.style.filter = filterCss;
    if (glCanvasEl.style.transform !== blurScaleCss) glCanvasEl.style.transform = blurScaleCss;

    syncGlCanvasSize(w, h);

    if (artInfo.url !== glArtUrl) {
      glArtUrl = artInfo.url;
      glArtReady = false;
      glStateDirty = true;
      if (artImgEl) artImgEl.style.visibility = "";
      uploadGlImage(artInfo.url, false);
    }
    var maskUrl = resolveChineseMask(preset);
    if (maskUrl && maskUrl !== glMaskUrl) {
      glMaskUrl = maskUrl;
      glMaskReady = false;
      glStateDirty = true;
      uploadGlImage(maskUrl, true);
    }

    if (glArtReady) {
      glCanvasEl.classList.add("show");
      if (artImgEl) artImgEl.style.visibility = "hidden";
      drawGlFrame(fxElapsed);
      if (preset === "ink-koi" && glMaskReady) rebuildKoiLeafOverlay();
    } else {
      glCanvasEl.classList.remove("show");
      if (artImgEl) artImgEl.style.visibility = "";
    }
  }

  function destroyGlEngine() {
    glActive = false;
    glArtReady = false;
    glMaskReady = false;
    glStateDirty = true;
    glHasRipples = false;
    glRippleBuf.fill(0);
    glArtUrl = "";
    glMaskUrl = "";
    glArtImgObj = null;
    egretTile = null;
    glMaskImgObj = null;
    if (glCtx) {
      try {
        if (glTexArt) glCtx.deleteTexture(glTexArt);
        if (glTexMask) glCtx.deleteTexture(glTexMask);
        if (glVbo) glCtx.deleteBuffer(glVbo);
        if (glProg) glCtx.deleteProgram(glProg);
      } catch (e) { /* ignore */ }
    }
    glCtx = glProg = glVbo = glLocs = glTexArt = glTexMask = null;
  }

  /** 优先独立昼夜原画。悬停预览只用已加载的原画和面板小图，不请求高清资源。 */
  function resolveChineseArt(preset, dark) {
    if (!ART_PRESET_SET[preset]) return null;
    var key = preset + (dark ? ":dark" : ":light");
    var dayKey = preset + ":light";
    var inline = window.__AGP_WP_INLINE_ART__ || {};
    // 按 cover 后所需的物理像素选档。省电模式不拉取 4K，悬停不请求任何高清图。
    var uhdKey = key + "-4k";
    var useUhd = wantsUhdArt(preset) &&
      (!artBridgeMiss[uhdKey] || Date.now() - artBridgeMiss[uhdKey] >= 15000);
    var preferred = useUhd ? uhdKey : key;
    if (!previewPreset && !artBlobUrls[preferred]) requestBridgeArt(preset, dark, useUhd);
    // 窗口跨屏切换时复用已解码的同主题图，直到目标档位加载完成。
    var loaded = artBlobUrls[preferred] || artBlobUrls[key] || artBlobUrls[uhdKey];
    if (loaded) return { url: loaded, source: "bridge", key: key, synthDark: false, paperNight: false };
    // 独立夜景加载期间使用内嵌夜景。旧版桥确实不支持夜景时，才用高清日景合成柔夜。
    var useDay = dark && !previewPreset && PAPER_NIGHT_FALLBACK[preset] && artBridgeMiss[key] &&
      bridgeAssets && bridgeAssets.indexOf(key) < 0 && artBlobUrls[dayKey];
    var url = !useDay && inline[key];
    if (url) return { url: url, source: "inline", key: key, synthDark: false, paperNight: false };
    if (!dark) return null;
    var day = artBlobUrls[dayKey] || inline[dayKey];
    if (!day) return null;
    var paper = Boolean(PAPER_NIGHT_FALLBACK[preset]);
    return { url: day, key: key, synthDark: true, paperNight: paper,
      source: paper ? (artBlobUrls[dayKey] ? "bridge-paper-night" : "inline-paper-night") : "inline-dark-synth" };
  }

  function loadCustomImageFromBridge() {
    if (destroyed) return Promise.resolve(false);
    return bridgeCall("/v1/wallpaper/image", { method: "GET", raw: true }).then(function (res) {
      if (destroyed || !res || !res.ok || !res.blob) return false;
      setCustomObjectUrl(URL.createObjectURL(res.blob));
      state.hasCustom = true;
      renderWallpaper(true);
      return true;
    }).catch(function () { return false; });
  }

  function hydrateFromBridge() {
    if (destroyed) return Promise.resolve();
    var myGen = artGen;
    lastHydrateTry = Date.now();
    return bridgeCall("/v1/wallpaper", { method: "GET" }).then(function (res) {
      if (destroyed || myGen !== artGen || !res || !res.ok || !res.json) return;
      bridgeHydrated = true;
      artBridgeMiss = {};

      var data = res.json;
      bridgeAssets = Array.isArray(data.availableAssets) ? data.availableAssets : null;
      if (!userTouched && data.config && typeof data.config === "object") {
        // 刷新时本地选择可能领先于桌面桥，避免用旧配置覆盖刚选中的场景。
        var ck = ckRead();
        if (ck && (!data.updatedAt || ck.changedAt > data.updatedAt)) {
          saveConfig();
        } else {
          state.enabled = typeof data.config.enabled === "boolean" ? data.config.enabled : state.enabled;
          if (data.config.preset) state.preset = data.config.preset;
          state.opacity = clamp(data.config.opacity, 0.05, 0.95, state.opacity);
          state.blur = clamp(data.config.blur, 0, 20, state.blur);
          state.mode = data.config.mode === "clear" ? "clear" : "blend";
          state.fit = data.config.fit === "contain" ? "contain" : "cover";
          if (typeof data.config.gentle === "boolean") state.gentle = data.config.gentle;
          if (typeof data.config.animated === "boolean") state.animated = data.config.animated;
          ckWrite();
        }
      }
      if (!userTouched || !state.customUrl) {
        state.hasCustom = Boolean(data.hasCustom);
        state.customName = data.customName || "";
      }
      if (state.hasCustom && !state.customUrl) {
        return loadCustomImageFromBridge().then(function () {
          if (destroyed) return;
          renderWallpaper(true);
          refreshOpenMenu();
        });
      }
      renderWallpaper(true);
      refreshOpenMenu();
    }).catch(function () {});
  }

  /* ---------------- 通用绘图工具与中式古画装裱辅助 ---------------- */

  function makeRand(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function drawEdgeVignette(g, w, h, innerRgba, midRgba, outerRgba) {
    var bg = g.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.14, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, innerRgba);
    bg.addColorStop(0.62, midRgba);
    bg.addColorStop(1, outerRgba);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
  }

  function drawPaperGrain(g, w, h, dark) {
    // 极轻暖宣纸 / 月夜绢底微渐变，四角轻微压韵，中央保持通透留白
    var bg = g.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.12, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    if (!dark) {
      bg.addColorStop(0, "rgba(252,250,244,0.16)");
      bg.addColorStop(0.62, "rgba(243,237,224,0.44)");
      bg.addColorStop(1, "rgba(224,214,194,0.74)");
    } else {
      bg.addColorStop(0, "rgba(20,26,36,0.04)");
      bg.addColorStop(0.62, "rgba(38,52,70,0.22)");
      bg.addColorStop(1, "rgba(58,82,110,0.40)");
    }
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // 边缘极细宣纸暗纹纤维（仅分布在四周，不入正文阅读区）
    var rnd = makeRand(20260888);
    g.strokeStyle = dark ? "rgba(180,206,232,0.06)" : "rgba(148,132,104,0.10)";
    g.lineWidth = 0.8;
    for (var fi = 0; fi < 46; fi++) {
      var fx = rnd() * w, fy = rnd() * h;
      if (fx > w * 0.20 && fx < w * 0.80 && fy > h * 0.15 && fy < h * 0.82) continue;
      var fl = 14 + rnd() * 26;
      var fa = (rnd() - 0.5) * 0.5;
      g.beginPath();
      g.moveTo(fx, fy);
      g.lineTo(fx + Math.cos(fa) * fl, fy + Math.sin(fa) * fl);
      g.stroke();
    }
  }

  /** 古画手卷极细双线装裱与四角回纹角花 */
  function drawChineseFrame(g, w, h, rgb, dark, sc) {
    var k = sc || 1;
    var pad = Math.round(14 * k), inner = Math.round(19 * k), arm = Math.round(24 * k);
    var m1 = 6 * k, m2 = 14 * k, m3 = 11 * k, m4 = 10 * k;
    g.save();
    g.strokeStyle = "rgba(" + rgb + "," + (dark ? 0.24 : 0.22) + ")";
    g.lineWidth = 1;
    g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    g.strokeStyle = "rgba(" + rgb + "," + (dark ? 0.14 : 0.13) + ")";
    g.strokeRect(inner, inner, w - inner * 2, h - inner * 2);

    // 四角经典回纹角花
    g.strokeStyle = "rgba(" + rgb + "," + (dark ? 0.42 : 0.38) + ")";
    g.lineWidth = Math.max(1, 1.4 * k);
    var corners = [
      [pad, pad, 1, 1], [w - pad, pad, -1, 1],
      [pad, h - pad, 1, -1], [w - pad, h - pad, -1, -1]
    ];
    for (var i = 0; i < corners.length; i++) {
      var x = corners[i][0], y = corners[i][1], dx = corners[i][2], dy = corners[i][3];
      g.beginPath();
      g.moveTo(x + dx * arm, y); g.lineTo(x, y); g.lineTo(x, y + dy * arm);
      g.moveTo(x + dx * m1, y + dy * m2); g.lineTo(x + dx * m1, y + dy * m1); g.lineTo(x + dx * m2, y + dy * m1);
      g.lineTo(x + dx * m2, y + dy * m3); g.lineTo(x + dx * m4, y + dy * m3);
      g.stroke();
    }
    g.restore();
  }

  /** 精致朱砂方印或引首椭圆闲章 */
  function drawSeal(g, x, y, ch, sealRgb, oval, sc) {
    var k = sc || 1;
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.fillStyle = "rgba(" + sealRgb + ",0.82)";
    if (oval) {
      g.beginPath();
      g.ellipse(0, 0, 9, 15, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(255,248,240,0.88)";
      g.lineWidth = 1.1;
      g.beginPath();
      g.ellipse(0, 0, 6.8, 12.6, 0, 0, Math.PI * 2);
      g.stroke();
    } else {
      g.fillRect(-13, -13, 26, 26);
      g.strokeStyle = "rgba(255,248,240,0.88)";
      g.lineWidth = 1.3;
      g.strokeRect(-10, -10, 20, 20);
    }
    g.fillStyle = "rgba(255,248,240,0.94)";
    g.font = (oval ? '700 11px ' : '700 13px ') + '"KaiTi","STKaiti","Songti SC","SimSun",serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(ch, 0, 0.5);
    g.restore();
  }

  /** 中式飞檐八角亭剪影 */
  function drawPavilion(g, x, y, scale, rgb, alpha) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    g.fillStyle = "rgba(" + rgb + "," + alpha + ")";
    // 顶宝珠
    g.beginPath(); g.arc(0, -40, 2.2, 0, Math.PI * 2); g.fill();
    // 上层攒尖飞檐
    g.beginPath();
    g.moveTo(0, -38);
    g.quadraticCurveTo(-12, -26, -24, -24);
    g.lineTo(-15, -20);
    g.lineTo(15, -20);
    g.lineTo(24, -24);
    g.quadraticCurveTo(12, -26, 0, -38);
    g.closePath();
    g.fill();
    // 下层重檐
    g.beginPath();
    g.moveTo(-16, -18);
    g.quadraticCurveTo(-24, -12, -32, -11);
    g.lineTo(-22, -7);
    g.lineTo(22, -7);
    g.lineTo(32, -11);
    g.quadraticCurveTo(24, -12, 16, -18);
    g.closePath();
    g.fill();
    // 四根亭柱与美人靠栏杆
    g.fillRect(-15, -7, 2.4, 18);
    g.fillRect(-6, -7, 2.2, 18);
    g.fillRect(4, -7, 2.2, 18);
    g.fillRect(13, -7, 2.4, 18);
    g.fillRect(-18, 4, 36, 2.4);
    // 台基
    g.fillRect(-22, 11, 44, 5);
    g.restore();
  }

  /* ---------------- 5 套丰富中式意境画卷绘制（2x HiDPI 按需静态渲染，0 持续开销） ---------------- */

  /** 1. 水墨丹青 · 淡墨山水卷（装裱回纹 · 轻云淡月 · 悬崖亭松 · 玉带飞瀑 · 三缕流岚 · 孤舟帆影 · 群雁题跋） */
  /** 宋韵和雅韵在无数据桥时的典雅熟宣渐层兜底（重启后自动无缝切换高清 WebP 原画） */
  function drawSongPlaceholder(g, w, h, preset, dark) {
    var palettes = {
      "plum-snow": dark
        ? ["#161d28", "#1d2635", "#242e3f", "206,102,112"]
        : ["#f6f2eb", "#edf2f5", "#e5ecf1", "196,74,88"],
      "celadon-tea": dark
        ? ["#161f24", "#1d2a30", "#223238", "146,192,188"]
        : ["#f7f3ea", "#edf4f2", "#e2eeeb", "114,162,158"],
      "orchid-pavilion": dark
        ? ["#16201f", "#1c2b29", "#213430", "168,204,158"]
        : ["#f7f4ec", "#eff5ee", "#e4efe4", "112,164,126"],
      "autumn-egret": dark
        ? ["#1f1c1a", "#2a2420", "#322b26", "218,142,96"]
        : ["#f7f2e9", "#f4ece2", "#ede1d3", "202,114,68"],
      "pine-moon": dark
        ? ["#151d26", "#1a2733", "#20303e", "140,192,190"]
        : ["#f5f4ee", "#eaf1f0", "#dee9e8", "96,150,148"],
      "suzhou-garden": dark
        ? ["#161f22", "#1c292d", "#213236", "146,192,174"]
        : ["#f6f3ec", "#ebf2ef", "#e1ece9", "124,161,131"],
      "wisteria-courtyard": dark
        ? ["#1b1826", "#221e31", "#28233a", "192,164,224"]
        : ["#f7f4ee", "#f1edf6", "#eae4f2", "181,148,214"],
      "ginkgo-bell": dark
        ? ["#1f1c16", "#28231a", "#30291e", "232,192,102"]
        : ["#f8f5ec", "#f5eedc", "#f0e6cc", "230,184,76"],
      "persimmon-eaves": dark
        ? ["#201918", "#2a201e", "#322622", "230,118,74"]
        : ["#f7f4ec", "#f5ece3", "#efe3d6", "226,102,52"],
      "cloud-terrace": dark
        ? ["#151e24", "#1b2830", "#21313a", "122,188,174"]
        : ["#f9f4e8", "#eef4f2", "#e3eeec", "92,160,142"],
      "osmanthus-moon": dark
        ? ["#1f1c16", "#29241b", "#312b20", "234,192,94"]
        : ["#f8f4ea", "#f4eedc", "#eee5ce", "232,185,68"]
    };
    var pal = palettes[preset] || palettes["plum-snow"];
    var bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, pal[0]);
    bg.addColorStop(0.55, pal[1]);
    bg.addColorStop(1, pal[2]);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 两侧轻淡宣纸云晕，中央大面积留白护眼
    var rL = g.createRadialGradient(w * 0.12, h * 0.78, 10, w * 0.12, h * 0.78, Math.max(w, h) * 0.42);
    rL.addColorStop(0, "rgba(" + pal[3] + "," + (dark ? "0.14" : "0.10") + ")");
    rL.addColorStop(1, "rgba(" + pal[3] + ",0)");
    g.fillStyle = rL;
    g.fillRect(0, 0, w, h);
    var rR = g.createRadialGradient(w * 0.88, h * 0.24, 10, w * 0.88, h * 0.24, Math.max(w, h) * 0.45);
    rR.addColorStop(0, "rgba(" + pal[3] + "," + (dark ? "0.16" : "0.12") + ")");
    rR.addColorStop(1, "rgba(" + pal[3] + ",0)");
    g.fillStyle = rR;
    g.fillRect(0, 0, w, h);
  }

  function drawInkWashScroll(g, w, h, dark) {
    var sc = wpScale(w, h);
    drawPaperGrain(g, w, h, dark);
    var cFar = dark ? "118,150,182" : "88,108,122";
    var cMid = dark ? "148,182,212" : "56,74,88";
    var cNear = dark ? "188,214,238" : "30,42,52";
    var cMist = dark ? "172,202,228" : "248,244,235";
    var cGold = dark ? "236,198,118" : "186,144,72";
    var cSeal = dark ? "232,86,74" : "194,42,36";

    drawChineseFrame(g, w, h, cMid, dark, sc);

    // 右上淡月与轻云掩月
    var mx = w * 0.81, my = h * 0.19, mr = Math.min(w, h) * 0.074;
    var mg = g.createRadialGradient(mx, my, mr * 0.15, mx, my, mr * 2.4);
    mg.addColorStop(0, "rgba(" + cGold + "," + (dark ? 0.44 : 0.30) + ")");
    mg.addColorStop(0.42, "rgba(" + cGold + "," + (dark ? 0.18 : 0.12) + ")");
    mg.addColorStop(1, "rgba(" + cGold + ",0)");
    g.fillStyle = mg;
    g.beginPath(); g.arc(mx, my, mr * 2.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(" + (dark ? "248,234,198" : "244,228,194") + "," + (dark ? 0.54 : 0.62) + ")";
    g.beginPath(); g.arc(mx, my, mr * 0.60, 0, Math.PI * 2); g.fill();
    // 掩月薄云带
    var mc = g.createLinearGradient(mx - mr * 1.6, my, mx + mr * 1.4, my);
    mc.addColorStop(0, "rgba(" + cFar + ",0)");
    mc.addColorStop(0.5, "rgba(" + cFar + ",0.28)");
    mc.addColorStop(1, "rgba(" + cFar + ",0)");
    g.fillStyle = mc;
    g.beginPath();
    g.ellipse(mx - mr * 0.15, my + mr * 0.25, mr * 1.5, mr * 0.22, -0.08, 0, Math.PI * 2);
    g.fill();

    // 左侧古风竖排抽象题画墨痕 + 引首椭圆闲章
    g.save();
    g.strokeStyle = "rgba(" + cMid + ",0.28)";
    g.lineCap = "round";
    var cols = [[0.048, 0.10, 6], [0.068, 0.12, 4]];
    for (var ti = 0; ti < cols.length; ti++) {
      var tx = w * cols[ti][0], ty = h * cols[ti][1], cnt = cols[ti][2];
      for (var k = 0; k < cnt; k++) {
        var cy = ty + k * 19 * sc;
        g.lineWidth = Math.max(1.1, 1.6 * sc);
        g.beginPath();
        g.moveTo(tx - 4 * sc, cy); g.quadraticCurveTo(tx + 1 * sc, cy - 2 * sc, tx + 5 * sc, cy + 1 * sc);
        g.moveTo(tx, cy - 3 * sc); g.lineTo(tx - 1 * sc, cy + 7 * sc);
        g.moveTo(tx - 3 * sc, cy + 5 * sc); g.lineTo(tx + 4 * sc, cy + 4 * sc);
        g.stroke();
      }
    }
    drawSeal(g, w * 0.058, h * 0.28, "山", cSeal, true, sc);
    g.restore();

    // 三层连绵山水（远山 + 流岚 + 中峰 + 瀑布 + 近岸悬崖）
    var layers = [
      { col: cFar, a0: 0.36, a1: 0.05, peaks: [[0, 0.72], [0.12, 0.50], [0.28, 0.66], [0.50, 0.62], [0.72, 0.44], [0.86, 0.38], [0.95, 0.50], [1, 0.58]] },
      { col: cMid, a0: 0.48, a1: 0.10, peaks: [[0, 0.80], [0.14, 0.60], [0.28, 0.78], [0.46, 0.76], [0.68, 0.64], [0.82, 0.48], [0.93, 0.56], [1, 0.64]] },
      { col: cNear, a0: 0.62, a1: 0.18, peaks: [[0, 0.68], [0.09, 0.66], [0.17, 0.74], [0.25, 0.91], [0.66, 0.92], [0.80, 0.74], [0.91, 0.64], [1, 0.70]] }
    ];
    for (var li = 0; li < layers.length; li++) {
      var ly = layers[li];
      var lg = g.createLinearGradient(0, h * 0.36, 0, h);
      lg.addColorStop(0, "rgba(" + ly.col + "," + ly.a0 + ")");
      lg.addColorStop(0.75, "rgba(" + ly.col + "," + (ly.a0 * 0.46) + ")");
      lg.addColorStop(1, "rgba(" + ly.col + "," + ly.a1 + ")");
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(0, h);
      var pts = ly.peaks;
      g.lineTo(pts[0][0] * w, pts[0][1] * h);
      for (var i = 1; i < pts.length; i++) {
        var px0 = pts[i - 1][0] * w, py0 = pts[i - 1][1] * h;
        var px1 = pts[i][0] * w, py1 = pts[i][1] * h;
        var cx = (px0 + px1) * 0.5;
        g.bezierCurveTo(cx, py0, cx, py1, px1, py1);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fill();

      // 在远山与中峰之间穿插柔和山岚流云带
      if (li === 0 || li === 1) {
        var myBand = h * (li === 0 ? 0.60 : 0.72);
        var clg = g.createLinearGradient(0, myBand - 24, 0, myBand + 24);
        clg.addColorStop(0, "rgba(" + cMist + ",0)");
        clg.addColorStop(0.5, "rgba(" + cMist + "," + (dark ? 0.16 : 0.52) + ")");
        clg.addColorStop(1, "rgba(" + cMist + ",0)");
        g.fillStyle = clg;
        g.beginPath();
        g.ellipse(w * (li === 0 ? 0.78 : 0.18), myBand, w * 0.24, 22, 0, 0, Math.PI * 2);
        g.fill();
      }
    }

    // 右侧主峰悬垂玉带飞瀑（含底部水汽白雾）
    var wfx = w * 0.84, wfy0 = h * 0.50, wfy1 = h * 0.78;
    var wfg = g.createLinearGradient(wfx, wfy0, wfx, wfy1);
    wfg.addColorStop(0, "rgba(" + (dark ? "226,242,255" : "255,253,248") + ",0.74)");
    wfg.addColorStop(0.85, "rgba(" + (dark ? "196,226,248" : "248,246,240") + ",0.58)");
    wfg.addColorStop(1, "rgba(" + (dark ? "196,226,248" : "248,246,240") + ",0)");
    g.strokeStyle = wfg;
    g.lineWidth = 6.5;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(wfx, wfy0);
    g.bezierCurveTo(wfx - 8, wfy0 + (wfy1 - wfy0) * 0.35, wfx + 9, wfy0 + (wfy1 - wfy0) * 0.7, wfx - 2, wfy1);
    g.stroke();
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(wfx + 8, wfy0 + 14);
    g.bezierCurveTo(wfx + 4, wfy0 + (wfy1 - wfy0) * 0.5, wfx + 14, wfy0 + (wfy1 - wfy0) * 0.78, wfx + 6, wfy1);
    g.stroke();

    // 左侧半山悬崖飞檐凉亭 + 迎客古松
    drawPavilion(g, w * 0.105, h * 0.655, 0.92 * sc, cNear, 0.74);
    g.save();
    g.strokeStyle = "rgba(" + cNear + ",0.64)";
    g.lineCap = "round";
    g.lineWidth = 5 * sc;
    g.beginPath();
    g.moveTo(w * 0.04, h * 0.67);
    g.quadraticCurveTo(w * 0.055, h * 0.59, w * 0.09, h * 0.58);
    g.stroke();
    g.lineWidth = 2.6 * sc;
    g.beginPath();
    g.moveTo(w * 0.055, h * 0.61);
    g.quadraticCurveTo(w * 0.025, h * 0.57, w * 0.015, h * 0.56);
    g.stroke();
    g.fillStyle = "rgba(" + cNear + ",0.58)";
    var lpads = [[0.09, 0.575, 28, 8], [0.055, 0.555, 24, 7], [0.022, 0.555, 20, 6]];
    for (var lp = 0; lp < lpads.length; lp++) {
      g.beginPath(); g.ellipse(w * lpads[lp][0], h * lpads[lp][1], lpads[lp][2] * sc, lpads[lp][3] * sc, 0.08, 0, Math.PI * 2); g.fill();
    }
    g.restore();

    // 右上斜逸苍松主枝与层叠松针簇
    g.save();
    g.strokeStyle = "rgba(" + cNear + ",0.58)";
    g.lineCap = "round";
    g.lineWidth = 7 * sc;
    g.beginPath();
    g.moveTo(w + 10, h * 0.13);
    g.quadraticCurveTo(w * 0.90, h * 0.22, w * 0.76, h * 0.18);
    g.stroke();
    g.lineWidth = 3.5 * sc;
    g.beginPath();
    g.moveTo(w * 0.89, h * 0.185);
    g.quadraticCurveTo(w * 0.83, h * 0.27, w * 0.73, h * 0.26);
    g.moveTo(w * 0.94, h * 0.16);
    g.quadraticCurveTo(w * 0.91, h * 0.28, w * 0.86, h * 0.33);
    g.stroke();
    g.fillStyle = "rgba(" + cNear + ",0.56)";
    var pads = [
      [0.76, 0.175, 38, 10], [0.84, 0.145, 44, 11], [0.73, 0.255, 32, 9],
      [0.92, 0.215, 36, 10], [0.86, 0.325, 28, 8], [0.96, 0.125, 34, 9]
    ];
    for (var pi = 0; pi < pads.length; pi++) {
      g.beginPath();
      g.ellipse(w * pads[pi][0], h * pads[pi][1], pads[pi][2] * sc, pads[pi][3] * sc, -0.1, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // 烟波江面水平细纹 + 左下孤舟蓑笠翁 + 远方小帆影 + 岸边芦苇
    var by = h * 0.865, bx = w * 0.25;
    g.strokeStyle = "rgba(" + cMid + ",0.30)";
    g.lineWidth = 1.2;
    for (var wi = 0; wi < 8; wi++) {
      var wy = h * (0.81 + wi * 0.020);
      g.beginPath();
      g.moveTo(w * (0.14 + (wi % 3) * 0.04), wy);
      g.lineTo(w * (0.44 + (wi % 4) * 0.06), wy);
      g.stroke();
    }
    // 远方淡墨帆影
    var fx = w * 0.62, fy = h * 0.83;
    g.save();
    g.translate(fx, fy); g.scale(sc, sc);
    g.fillStyle = "rgba(" + cMid + ",0.42)";
    g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(10, -10, 7, 0); g.lineTo(0, 0); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-8, 1); g.lineTo(12, 1); g.lineTo(8, 4); g.lineTo(-5, 4); g.closePath(); g.fill();
    g.restore();

    // 写意孤舟、船篷、蓑笠翁与长篙 + 船底水波倒影
    g.save();
    g.translate(bx, by); g.scale(sc, sc);
    g.fillStyle = "rgba(" + cNear + ",0.72)";
    g.beginPath();
    g.moveTo(-38, 0);
    g.quadraticCurveTo(0, 9, 42, -2);
    g.quadraticCurveTo(28, 13, -25, 12);
    g.closePath();
    g.fill();
    g.beginPath(); g.arc(-3, 1, 13, Math.PI, 0); g.fill();
    g.beginPath(); g.moveTo(14, -7); g.lineTo(25, -7); g.lineTo(19.5, -13); g.closePath(); g.fill();
    g.fillRect(18, -7, 3, 7);
    g.strokeStyle = "rgba(" + cNear + ",0.58)";
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(21, -5); g.lineTo(36, 14); g.stroke();
    g.fillStyle = "rgba(" + cMid + ",0.22)";
    g.beginPath(); g.ellipse(2, 17, 30, 3.2, 0, 0, Math.PI * 2); g.fill();
    g.restore();

    // 左下岸边芦苇草丛
    g.strokeStyle = "rgba(" + cNear + ",0.48)";
    g.lineWidth = 1.5 * sc;
    var reeds = [[0.03, 78, 12], [0.05, 92, 18], [0.07, 68, 10], [0.09, 54, 16], [0.12, 46, 12]];
    for (var rdi = 0; rdi < reeds.length; rdi++) {
      var rx0 = w * reeds[rdi][0], rlen = reeds[rdi][1] * sc, rb = reeds[rdi][2] * sc;
      g.beginPath(); g.moveTo(rx0, h); g.quadraticCurveTo(rx0 + rb * 0.5, h - rlen * 0.6, rx0 + rb, h - rlen); g.stroke();
    }

    // 远空人字南飞群雁（9 只）
    g.strokeStyle = "rgba(" + cNear + ",0.58)";
    g.lineWidth = Math.max(1.1, 1.6 * sc);
    var birds = [
      [0.64, 0.22, 11], [0.68, 0.19, 9.5], [0.71, 0.23, 8.5], [0.60, 0.26, 8],
      [0.56, 0.29, 7], [0.74, 0.20, 7.5], [0.66, 0.27, 6.5], [0.22, 0.18, 9], [0.26, 0.21, 7]
    ];
    for (var bi = 0; bi < birds.length; bi++) {
      var brx = w * birds[bi][0], bry = h * birds[bi][1], sp = birds[bi][2] * sc;
      g.beginPath();
      g.moveTo(brx - sp, bry - 3 * sc);
      g.quadraticCurveTo(brx - sp * 0.4, bry - 7.5 * sc, brx, bry);
      g.quadraticCurveTo(brx + sp * 0.4, bry - 7.5 * sc, brx + sp, bry - 3 * sc);
      g.stroke();
    }

    // 右下角朱砂「墨」方印
    drawSeal(g, w - 54 * sc, h - 88 * sc, "墨", cSeal, false, sc);
  }

  /** 2. 墨池锦鲤 · 清池荷影（11 片翻卷荷叶 · 4 朵盛荷与 3 支花苞 · 青翠莲蓬 · 6 尾三色锦鲤 · 工笔蜻蜓与浮萍） */
  function drawInkKoiScroll(g, w, h, dark) {
    var sc = wpScale(w, h);
    drawPaperGrain(g, w, h, dark);
    var cWater = dark ? "72,162,172" : "56,130,138";
    var cPad = dark ? "62,156,118" : "48,114,82";
    var cPadDark = dark ? "44,118,88" : "34,86,62";
    var cVein = dark ? "156,228,192" : "146,196,162";
    var cLotus = dark ? "246,132,172" : "228,102,140";
    var cLotusIn = dark ? "255,204,224" : "252,186,208";
    var cRed = dark ? "246,92,68" : "216,54,38";
    var cGold = dark ? "246,192,76" : "214,152,32";
    var cInk = dark ? "188,210,228" : "38,52,64";
    var cSeal = dark ? "232,86,74" : "194,42,36";

    drawChineseFrame(g, w, h, cWater, dark, sc);

    // 7 组清池同心水波涟漪
    var rings = [
      [0.14, 0.78, 98], [0.84, 0.22, 90], [0.82, 0.82, 114], [0.16, 0.22, 78],
      [0.06, 0.46, 56], [0.92, 0.54, 62], [0.30, 0.90, 52]
    ];
    for (var ri = 0; ri < rings.length; ri++) {
      var rx = w * rings[ri][0], ry = h * rings[ri][1], rr = rings[ri][2] * sc;
      for (var k = 1; k <= 3; k++) {
        g.strokeStyle = "rgba(" + cWater + "," + (0.30 - k * 0.065).toFixed(3) + ")";
        g.lineWidth = 1.35;
        g.beginPath(); g.arc(rx, ry, rr * (k * 0.35), 0, Math.PI * 2); g.stroke();
      }
    }

    // 14 片零星翠绿浮萍小叶
    var duckweeds = [
      [0.24, 0.76, 6], [0.26, 0.78, 4.5], [0.22, 0.82, 5], [0.76, 0.22, 6], [0.74, 0.25, 4.5],
      [0.86, 0.38, 5.5], [0.89, 0.40, 4], [0.12, 0.40, 5], [0.15, 0.43, 4], [0.72, 0.74, 5.5],
      [0.68, 0.88, 5], [0.32, 0.14, 5], [0.29, 0.16, 4], [0.93, 0.66, 5]
    ];
    for (var dwi = 0; dwi < duckweeds.length; dwi++) {
      g.fillStyle = "rgba(" + cPad + ",0.52)";
      g.beginPath(); g.ellipse(w * duckweeds[dwi][0], h * duckweeds[dwi][1], duckweeds[dwi][2], duckweeds[dwi][2] * 0.75, dwi * 0.6, 0, Math.PI * 2); g.fill();
    }

    function drawPad(x, y, r, rot, deep) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = "rgba(" + (deep ? cPadDark : cPad) + ",0.52)";
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r, 0.18, Math.PI * 2 - 0.18);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(" + cVein + ",0.52)";
      g.lineWidth = 1.2;
      for (var v = 0; v < 8; v++) {
        var a = 0.50 + v * 0.74;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); g.stroke();
      }
      g.restore();
    }

    function drawLotus(x, y, r) {
      g.save();
      g.translate(x, y);
      for (var i = 0; i < 10; i++) {
        g.save(); g.rotate((i * Math.PI * 2) / 10);
        g.fillStyle = "rgba(" + cLotus + ",0.76)";
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-r * 0.34, -r * 0.52, 0, -r); g.quadraticCurveTo(r * 0.34, -r * 0.52, 0, 0); g.fill();
        g.restore();
      }
      for (var j = 0; j < 7; j++) {
        g.save(); g.rotate((j * Math.PI * 2) / 7 + 0.25);
        g.fillStyle = "rgba(" + cLotusIn + ",0.86)";
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-r * 0.23, -r * 0.36, 0, -r * 0.68); g.quadraticCurveTo(r * 0.23, -r * 0.36, 0, 0); g.fill();
        g.restore();
      }
      g.fillStyle = "rgba(" + cGold + ",0.92)";
      g.beginPath(); g.arc(0, 0, r * 0.21, 0, Math.PI * 2); g.fill();
      g.restore();
    }

    function drawBud(x, y, r, rot) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.strokeStyle = "rgba(" + cPadDark + ",0.60)";
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(4, r * 1.1, -2, r * 2.1); g.stroke();
      g.fillStyle = "rgba(" + cLotus + ",0.80)";
      g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(-r * 0.52, 0, 0, r * 0.35); g.quadraticCurveTo(r * 0.52, 0, 0, -r); g.fill();
      g.fillStyle = "rgba(" + cLotusIn + ",0.74)";
      g.beginPath(); g.moveTo(0, -r * 0.76); g.quadraticCurveTo(-r * 0.25, -r * 0.05, 0, r * 0.24); g.quadraticCurveTo(r * 0.25, -r * 0.05, 0, -r * 0.76); g.fill();
      g.restore();
    }

    function drawSeedPod(x, y, r, rot) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.strokeStyle = "rgba(" + cPadDark + ",0.58)";
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(-4, r * 2.4); g.stroke();
      g.fillStyle = "rgba(" + cPad + ",0.78)";
      g.beginPath(); g.ellipse(0, 0, r, r * 0.58, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(" + cGold + ",0.82)";
      var seeds = [[0, 0], [-0.45, -0.1], [0.45, -0.1], [-0.24, 0.24], [0.24, 0.24]];
      for (var si = 0; si < seeds.length; si++) {
        g.beginPath(); g.arc(seeds[si][0] * r, seeds[si][1] * r, r * 0.12, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }

    // 四角繁茂荷塘（11 片荷叶 + 4 朵盛荷 + 3 支花苞 + 2 颗莲蓬，按 sc 自适应缩放）
    drawPad(w * 0.07, h * 0.86, 92 * sc, -0.4, false);
    drawPad(w * 0.19, h * 0.93, 66 * sc, 1.2, true);
    drawPad(w * 0.04, h * 0.67, 54 * sc, 0.6, false);
    drawPad(w * 0.14, h * 0.71, 38 * sc, -1.1, true);
    drawLotus(w * 0.13, h * 0.81, 36 * sc);
    drawBud(w * 0.21, h * 0.74, 15 * sc, 0.25);
    drawSeedPod(w * 0.07, h * 0.75, 13 * sc, -0.25);

    drawPad(w * 0.92, h * 0.15, 84 * sc, 2.2, false);
    drawPad(w * 0.82, h * 0.09, 58 * sc, 0.9, true);
    drawPad(w * 0.95, h * 0.31, 46 * sc, -0.8, false);
    drawLotus(w * 0.88, h * 0.20, 30 * sc);
    drawBud(w * 0.79, h * 0.17, 13 * sc, -0.35);
    drawSeedPod(w * 0.93, h * 0.24, 11 * sc, 0.3);

    drawPad(w * 0.05, h * 0.12, 58 * sc, 1.4, true);
    drawPad(w * 0.13, h * 0.07, 42 * sc, -0.5, false);
    drawLotus(w * 0.08, h * 0.15, 22 * sc);

    drawPad(w * 0.94, h * 0.90, 68 * sc, -2.4, true);
    drawPad(w * 0.86, h * 0.96, 46 * sc, 0.4, false);
    drawLotus(w * 0.91, h * 0.86, 24 * sc);
    drawBud(w * 0.84, h * 0.89, 12 * sc, -0.2);

    // 6 尾灵动三色/丹顶/玄金锦鲤绕池成群嬉戏（带水泡）
    function drawInkFish(x, y, scale, rot, col, spotCol, accentCol) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.scale(scale, scale);
      g.fillStyle = "rgba(" + col + ",0.68)";
      g.beginPath();
      g.moveTo(42, 0);
      g.bezierCurveTo(28, -14, -6, -15, -36, -3);
      g.quadraticCurveTo(-52, -18, -66, -15);
      g.quadraticCurveTo(-51, 0, -66, 15);
      g.quadraticCurveTo(-52, 18, -36, 3);
      g.bezierCurveTo(-6, 15, 28, 14, 42, 0);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(" + col + ",0.36)";
      g.beginPath(); g.ellipse(12, -15, 17, 6, -0.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(12, 15, 17, 6, 0.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(" + spotCol + ",0.78)";
      g.beginPath(); g.ellipse(14, 0, 12, 7, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(-10, 1, 6, 0, Math.PI * 2); g.fill();
      if (accentCol) {
        g.fillStyle = "rgba(" + accentCol + ",0.72)";
        g.beginPath(); g.arc(28, 0, 5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(-22, -2, 7, 4, 0.2, 0, Math.PI * 2); g.fill();
      }
      // 灵动吐泡
      g.strokeStyle = "rgba(" + cWater + ",0.55)";
      g.lineWidth = 1.1;
      g.beginPath(); g.arc(52, -5, 3, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(59, -11, 2, 0, Math.PI * 2); g.stroke();
      g.restore();
    }
    drawInkFish(w * 0.80, h * 0.75, 1.12 * sc, -2.35, cRed, "252,240,230", cInk);
    drawInkFish(w * 0.72, h * 0.85, 0.90 * sc, -2.65, cInk, cGold, cRed);
    drawInkFish(w * 0.88, h * 0.64, 0.76 * sc, -1.95, cGold, "255,248,236", cRed);
    drawInkFish(w * 0.19, h * 0.22, 0.92 * sc, 0.62, cRed, "252,240,230", null);
    drawInkFish(w * 0.11, h * 0.32, 0.74 * sc, 0.95, cInk, cGold, null);
    drawInkFish(w * 0.28, h * 0.86, 0.72 * sc, -0.35, cGold, "255,248,236", cRed);

    // 2 只工笔透明薄翼小蜻蜓
    drawDragonfly(g, w * 0.22, h * 0.65, 0.95 * sc, -0.52, dark, 1);
    drawDragonfly(g, w * 0.78, h * 0.28, 0.82 * sc, 2.55, dark, 1);

    // 右上朱砂「清」字闲章
    drawSeal(g, w - 50 * sc, h * 0.44, "清", cSeal, true, sc);
  }

  function drawDragonfly(g, x, y, s, rot, dark, wing) {
    var cWater = dark ? "144,208,216" : "56,130,138";
    var cRed = dark ? "246,92,68" : "216,54,38";
    var cInk = dark ? "188,210,228" : "38,52,64";
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(s, s * wing);
    g.fillStyle = "rgba(" + cWater + ",0.32)";
    g.strokeStyle = "rgba(" + cWater + ",0.62)";
    g.lineWidth = 0.9;
    var wings = [[-4, -14, 15, 3.6, -0.35], [-4, 14, 15, 3.6, 0.35], [-10, -11, 12, 3.0, -0.55], [-10, 11, 12, 3.0, 0.55]];
    for (var wi = 0; wi < wings.length; wi++) {
      g.beginPath(); g.ellipse(wings[wi][0], wings[wi][1], wings[wi][2], wings[wi][3], wings[wi][4], 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.strokeStyle = "rgba(" + cRed + ",0.78)";
    g.lineWidth = 2.4;
    g.lineCap = "round";
    g.beginPath(); g.moveTo(8, 0); g.lineTo(-28, 0); g.stroke();
    g.fillStyle = "rgba(" + cInk + ",0.84)";
    g.beginPath(); g.arc(9, 0, 3, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  /** 3. 竹影清风 · 潇湘竹影（青辉圆月 · 10 竿浓淡墨竹 · 太湖赏石与春笋 · 幽兰叶丛 · 枝头翠雀与飘飞竹叶） */
  function drawBambooScroll(g, w, h, dark) {
    var sc = wpScale(w, h);
    drawPaperGrain(g, w, h, dark);
    var cFar = dark ? "72,144,102" : "92,146,108";
    var cMid = dark ? "96,178,128" : "58,122,78";
    var cNear = dark ? "126,216,158" : "32,88,52";
    var cNode = dark ? "188,248,208" : "18,56,32";
    var cRock = dark ? "96,126,118" : "76,94,86";
    var cSeal = dark ? "232,86,74" : "194,42,36";

    drawChineseFrame(g, w, h, cMid, dark, sc);

    // 斜射书房窗棂柔光
    g.save();
    var sun = g.createLinearGradient(w * 0.65, 0, w * 0.15, h);
    sun.addColorStop(0, "rgba(" + (dark ? "150,210,174" : "220,238,220") + "," + (dark ? 0.14 : 0.35) + ")");
    sun.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = sun;
    g.fillRect(0, 0, w, h);
    g.restore();

    // 左上青辉圆月（竹影横斜映月前）
    var mx = w * 0.15, my = h * 0.19, mr = Math.min(w, h) * 0.068;
    var mg = g.createRadialGradient(mx, my, mr * 0.15, mx, my, mr * 2.3);
    mg.addColorStop(0, "rgba(" + (dark ? "186,238,206" : "184,218,192") + "," + (dark ? 0.36 : 0.38) + ")");
    mg.addColorStop(1, "rgba(" + cFar + ",0)");
    g.fillStyle = mg;
    g.beginPath(); g.arc(mx, my, mr * 2.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(" + (dark ? "230,250,238" : "248,252,246") + "," + (dark ? 0.50 : 0.68) + ")";
    g.beginPath(); g.arc(mx, my, mr * 0.64, 0, Math.PI * 2); g.fill();

    function drawLeaf(x, y, len, ang, col, a) {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.fillStyle = "rgba(" + col + "," + a + ")";
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.36, -len * 0.16, len, 0);
      g.quadraticCurveTo(len * 0.36, len * 0.16, 0, 0);
      g.closePath();
      g.fill();
      g.restore();
    }

    function drawCulm(x0, y0, len, ang, segs, lw, col, a, dir) {
      var seg = len / segs;
      var cx = x0, cy = y0;
      g.save();
      g.lineCap = "round";
      for (var i = 0; i < segs; i++) {
        var curAng = ang + dir * i * 0.042;
        var nx = cx + Math.cos(curAng) * seg;
        var ny = cy + Math.sin(curAng) * seg;
        g.strokeStyle = "rgba(" + col + "," + a + ")";
        g.lineWidth = lw * (1 - i * 0.075);
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(nx, ny); g.stroke();

        // 竹节双细环
        var px = -Math.sin(curAng), py = Math.cos(curAng);
        g.strokeStyle = "rgba(" + cNode + "," + Math.min(0.95, a * 1.18) + ")";
        g.lineWidth = 2.0;
        g.beginPath();
        g.moveTo(nx - px * (lw * 0.8 + 2), ny - py * (lw * 0.8 + 2));
        g.lineTo(nx + px * (lw * 0.8 + 2), ny + py * (lw * 0.8 + 2));
        g.stroke();

        // 侧生细竹枝 + 舒展「个字/介字」叶簇
        if (i >= 1) {
          var baseLeafAng = dir < 0 ? Math.PI : 0;
          var brAng = baseLeafAng + (dir < 0 ? 0.38 : -0.38);
          var bx1 = nx + Math.cos(brAng) * (24 + i * 5);
          var by1 = ny + Math.sin(brAng) * (24 + i * 5);
          g.strokeStyle = "rgba(" + col + "," + (a * 0.72) + ")";
          g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(nx, ny); g.lineTo(bx1, by1); g.stroke();

          var offsets = [-0.62, -0.22, 0.18, 0.56, 0.90];
          for (var li = 0; li < offsets.length; li++) {
            var llen = (40 + ((i + li) % 3) * 16) * (lw / 7.2) * sc;
            var ox = li < 2 ? nx : bx1;
            var oy = li < 2 ? ny : by1;
            drawLeaf(ox, oy, llen, baseLeafAng + offsets[li] * (dir < 0 ? -1 : 1), col, a * (0.95 - li * 0.07));
          }
        }
        cx = nx; cy = ny;
      }
      g.restore();
    }

    // 远中近三层共 10 竿错落墨竹（右 6 竿 + 左 4 竿，并斜探映月）
    drawCulm(w * 0.99, h + 10, h * 0.82, -1.56, 6, 6.2 * sc, cFar, 0.34, -1);
    drawCulm(w * 0.83, h + 10, h * 0.68, -1.78, 5, 5.4 * sc, cFar, 0.30, -1);
    drawCulm(w * 0.91, h + 10, h * 0.90, -1.70, 7, 7.6 * sc, cMid, 0.46, -1);
    drawCulm(w * 0.95, h + 10, h * 0.98, -1.65, 7, 9.8 * sc, cNear, 0.60, -1);
    drawCulm(w * 0.87, h + 10, h * 0.78, -1.74, 6, 7.0 * sc, cNear, 0.50, -1);
    drawCulm(w * 0.77, h + 10, h * 0.48, -1.82, 4, 4.8 * sc, cFar, 0.28, -1);

    drawCulm(w * 0.03, h + 10, h * 0.86, -1.44, 7, 8.2 * sc, cNear, 0.52, 1);
    drawCulm(w * 0.08, h + 10, h * 0.68, -1.36, 5, 6.8 * sc, cMid, 0.44, 1);
    drawCulm(w * 0.14, h + 10, h * 0.50, -1.26, 4, 5.2 * sc, cFar, 0.30, 1);
    drawCulm(w * 0.00, h * 0.42, h * 0.36, -0.52, 3, 4.6 * sc, cMid, 0.42, 1); // 探过左上圆月的竹梢

    // 竹下嶙峋太湖赏石（使用 evenodd 奇偶规则真正镂空石孔，适配任意背景模式）
    function drawTaihuRock(x, y, s, flip) {
      g.save();
      g.translate(x, y);
      g.scale(s * flip, s);
      g.fillStyle = "rgba(" + cRock + ",0.58)";
      g.beginPath();
      g.moveTo(-48, 20);
      g.bezierCurveTo(-52, -16, -32, -46, -10, -48);
      g.bezierCurveTo(6, -50, 18, -32, 34, -26);
      g.bezierCurveTo(50, -18, 48, 4, 42, 20);
      g.closePath();
      g.moveTo(-1, -18);
      g.ellipse(-10, -18, 9, 6, -0.3, 0, Math.PI * 2);
      g.moveTo(22, -6);
      g.ellipse(16, -6, 6, 4.5, 0.4, 0, Math.PI * 2);
      g.fill("evenodd");
      g.restore();
    }
    drawTaihuRock(w * 0.90, h * 0.94, 1.15 * sc, 1);
    drawTaihuRock(w * 0.10, h * 0.95, 0.92 * sc, -1);

    // 3 株破土鲜嫩春笋
    function drawShoot(x, y, sh) {
      g.save();
      g.translate(x, y);
      g.fillStyle = "rgba(" + cMid + ",0.68)";
      g.beginPath(); g.moveTo(0, -sh); g.quadraticCurveTo(-sh * 0.24, -sh * 0.3, -sh * 0.28, 0); g.lineTo(sh * 0.28, 0); g.quadraticCurveTo(sh * 0.24, -sh * 0.3, 0, -sh); g.fill();
      g.strokeStyle = "rgba(" + cNode + ",0.65)";
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-sh * 0.20, -sh * 0.25); g.lineTo(sh * 0.14, -sh * 0.45); g.moveTo(sh * 0.18, -sh * 0.22); g.lineTo(-sh * 0.12, -sh * 0.56); g.stroke();
      g.restore();
    }
    drawShoot(w * 0.81, h * 0.98, 52 * sc);
    drawShoot(w * 0.78, h * 0.99, 36 * sc);
    drawShoot(w * 0.17, h * 0.99, 42 * sc);

    // 石畔幽兰叶丛
    g.strokeStyle = "rgba(" + cNear + ",0.62)";
    g.lineWidth = Math.max(1.2, 2.0 * sc);
    var orchids = [
      [0.85, 1.0, -56, -72], [0.85, 1.0, -34, -88], [0.85, 1.0, 28, -68],
      [0.14, 1.0, 52, -68], [0.14, 1.0, 26, -80], [0.14, 1.0, -24, -58]
    ];
    for (var oi = 0; oi < orchids.length; oi++) {
      var ox = w * orchids[oi][0], oy = h * orchids[oi][1], odx = orchids[oi][2] * sc, ody = orchids[oi][3] * sc;
      g.beginPath(); g.moveTo(ox, oy); g.quadraticCurveTo(ox + odx * 0.35, oy + ody * 0.85, ox + odx, oy + ody); g.stroke();
    }

    // 停立竹梢的墨雀 + 左上飞掠雀影
    function drawSparrow(x, y, s, flip) {
      g.save();
      g.translate(x, y);
      g.scale(s * flip, s);
      g.fillStyle = "rgba(" + cNode + ",0.78)";
      g.beginPath(); g.ellipse(0, 0, 12, 7.5, -0.25, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(10, -6, 5.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(15, -7); g.lineTo(20, -5); g.lineTo(15, -4); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-10, 2); g.lineTo(-24, 9); g.lineTo(-21, 12); g.lineTo(-8, 6); g.closePath(); g.fill();
      g.restore();
    }
    drawSparrow(w * 0.835, h * 0.36, 0.95 * sc, -1);

    // 16 片清风斜飘竹叶（分布在左右与顶部边缘）
    var drift = [
      [0.72, 0.16, 26, 2.6], [0.66, 0.24, 22, 2.9], [0.75, 0.32, 24, 2.4], [0.68, 0.44, 20, 2.7],
      [0.76, 0.56, 23, 2.5], [0.71, 0.68, 19, 3.0], [0.63, 0.18, 18, 2.8], [0.79, 0.46, 22, 2.3],
      [0.24, 0.22, 22, 0.4], [0.28, 0.34, 19, 0.6], [0.21, 0.46, 24, 0.3], [0.26, 0.60, 20, 0.5],
      [0.19, 0.72, 21, 0.4], [0.32, 0.14, 17, 0.7], [0.24, 0.82, 18, 0.5], [0.73, 0.80, 21, 2.6]
    ];
    for (var df = 0; df < drift.length; df++) {
      drawLeaf(w * drift[df][0], h * drift[df][1], drift[df][2] * sc, drift[df][3], df % 2 === 0 ? cNear : cMid, 0.54);
    }

    // 左下朱砂「竹」字闲章
    drawSeal(g, 52 * sc, h * 0.44, "竹", cSeal, true, sc);
  }

  /** 4. 桃源落英 · 十里桃源（三面繁花桃林 · 22 朵盛放桃花与花苞嫩叶 · 远山小亭 · 翩跹彩蝶 · 宫灯流苏 · 26 片落英） */
  function drawPeachScroll(g, w, h, dark) {
    var sc = wpScale(w, h);
    drawPaperGrain(g, w, h, dark);
    var cBranch = dark ? "162,126,122" : "82,52,48";
    var cLight = dark ? "255,216,230" : "248,162,190";
    var cMid = dark ? "246,150,184" : "232,96,138";
    var cDeep = dark ? "226,90,136" : "196,56,100";
    var cStamen = dark ? "252,210,92" : "232,164,36";
    var cLeaf = dark ? "118,196,144" : "68,132,88";
    var cHill = dark ? "152,118,144" : "188,138,156";
    var cLantern = dark ? "248,112,92" : "212,56,48";
    var cSeal = dark ? "232,86,74" : "194,42,36";

    drawChineseFrame(g, w, h, cMid, dark, sc);

    // 右上与左下柔美粉霞微晕
    var gl = g.createRadialGradient(w * 0.88, h * 0.14, 10, w * 0.88, h * 0.14, Math.max(w, h) * 0.48);
    gl.addColorStop(0, "rgba(" + cMid + "," + (dark ? 0.26 : 0.22) + ")");
    gl.addColorStop(1, "rgba(" + cMid + ",0)");
    g.fillStyle = gl; g.fillRect(0, 0, w, h);

    var gl2 = g.createRadialGradient(w * 0.12, h * 0.86, 10, w * 0.12, h * 0.86, Math.max(w, h) * 0.42);
    gl2.addColorStop(0, "rgba(" + cLight + "," + (dark ? 0.18 : 0.24) + ")");
    gl2.addColorStop(1, "rgba(" + cLight + ",0)");
    g.fillStyle = gl2; g.fillRect(0, 0, w, h);

    // 底部左右淡粉远山与桃源小亭剪影（中央留白）
    var hg = g.createLinearGradient(0, h * 0.68, 0, h);
    hg.addColorStop(0, "rgba(" + cHill + ",0.32)");
    hg.addColorStop(1, "rgba(" + cHill + ",0.06)");
    g.fillStyle = hg;
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(0, h * 0.80);
    g.bezierCurveTo(w * 0.14, h * 0.70, w * 0.28, h * 0.88, w * 0.46, h * 0.90);
    g.bezierCurveTo(w * 0.66, h * 0.92, w * 0.82, h * 0.72, w, h * 0.78);
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    drawPavilion(g, w * 0.89, h * 0.77, 0.72 * sc, cBranch, 0.56);

    function drawPetal(x, y, r, rot, col, a) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = "rgba(" + col + "," + a + ")";
      g.beginPath();
      g.moveTo(0, r * 0.85);
      g.bezierCurveTo(-r * 0.95, r * 0.35, -r * 0.9, -r * 0.75, -r * 0.16, -r * 0.92);
      g.quadraticCurveTo(0, -r * 0.60, r * 0.16, -r * 0.92);
      g.bezierCurveTo(r * 0.9, -r * 0.75, r * 0.95, r * 0.35, 0, r * 0.85);
      g.closePath();
      g.fill();
      g.restore();
    }

    function drawPeachLeaf(x, y, len, ang, a) {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.fillStyle = "rgba(" + cLeaf + "," + a + ")";
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.42, -len * 0.24, len, 0);
      g.quadraticCurveTo(len * 0.42, len * 0.24, 0, 0);
      g.closePath();
      g.fill();
      g.restore();
    }

    function drawFlower(x, y, rad, rot, a) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      for (var i = 0; i < 5; i++) {
        g.save(); g.rotate((i * Math.PI * 2) / 5); g.translate(0, -rad * 0.62);
        drawPetal(0, 0, rad * 0.56, 0, i % 2 === 0 ? cLight : cMid, a);
        g.restore();
      }
      g.fillStyle = "rgba(" + cDeep + "," + (a * 0.88) + ")";
      g.beginPath(); g.arc(0, 0, rad * 0.26, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(" + cStamen + "," + a + ")";
      g.beginPath(); g.arc(0, 0, rad * 0.14, 0, Math.PI * 2); g.fill();
      g.restore();
    }

    function drawPeachBud(x, y, r, rot) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = "rgba(" + cDeep + ",0.82)";
      g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(-r * 0.75, 0, 0, r * 0.6); g.quadraticCurveTo(r * 0.75, 0, 0, -r); g.fill();
      g.fillStyle = "rgba(" + cLeaf + ",0.78)";
      g.beginPath(); g.arc(0, r * 0.55, r * 0.36, 0, Math.PI); g.fill();
      g.restore();
    }

    // 三面繁茂老桃枝（右上主枝 + 左上垂枝 + 左下呼应枝）
    g.save();
    g.strokeStyle = "rgba(" + cBranch + ",0.74)";
    g.lineCap = "round";
    // 右上主枝
    g.lineWidth = 8;
    g.beginPath(); g.moveTo(w + 10, h * 0.08); g.quadraticCurveTo(w * 0.86, h * 0.18, w * 0.68, h * 0.15); g.stroke();
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(w * 0.86, h * 0.15); g.quadraticCurveTo(w * 0.79, h * 0.27, w * 0.66, h * 0.31);
    g.moveTo(w * 0.91, h * 0.12); g.quadraticCurveTo(w * 0.93, h * 0.30, w * 0.84, h * 0.42);
    g.moveTo(w * 0.78, h * 0.16); g.quadraticCurveTo(w * 0.74, h * 0.09, w * 0.64, h * 0.08);
    g.stroke();
    // 左上垂枝
    g.lineWidth = 5.5;
    g.beginPath(); g.moveTo(-10, h * 0.12); g.quadraticCurveTo(w * 0.11, h * 0.14, w * 0.21, h * 0.22); g.stroke();
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(w * 0.09, h * 0.14); g.quadraticCurveTo(w * 0.15, h * 0.08, w * 0.25, h * 0.09); g.stroke();
    // 左下呼应枝
    g.lineWidth = 6.5;
    g.beginPath(); g.moveTo(-10, h * 0.90); g.quadraticCurveTo(w * 0.12, h * 0.77, w * 0.26, h * 0.82); g.stroke();
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(w * 0.10, h * 0.82); g.quadraticCurveTo(w * 0.14, h * 0.66, w * 0.24, h * 0.62);
    g.moveTo(w * 0.04, h * 0.85); g.quadraticCurveTo(w * 0.06, h * 0.68, w * 0.11, h * 0.56);
    g.stroke();
    g.restore();

    // 枝头悬挂一盏雅致古风朱红宫灯流苏（挂于右上枝梢，按 sc 缩放）
    var lx = w * 0.92, ly = h * 0.29;
    g.save();
    g.translate(lx, ly); g.scale(sc, sc);
    g.strokeStyle = "rgba(" + cStamen + ",0.76)";
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, -24); g.lineTo(0, -10); g.stroke();
    var lgg = g.createRadialGradient(0, 4, 2, 0, 4, 34);
    lgg.addColorStop(0, "rgba(" + cStamen + ",0.44)");
    lgg.addColorStop(1, "rgba(" + cLantern + ",0)");
    g.fillStyle = lgg;
    g.beginPath(); g.arc(0, 4, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(" + cLantern + ",0.78)";
    g.beginPath(); g.ellipse(0, 4, 11, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(" + cStamen + ",0.90)";
    g.fillRect(-7, -11, 14, 3);
    g.fillRect(-7, 17, 14, 3);
    g.strokeStyle = "rgba(" + cLantern + ",0.72)";
    g.beginPath(); g.moveTo(0, 20); g.lineTo(0, 36); g.moveTo(-2, 22); g.lineTo(-3, 34); g.moveTo(2, 22); g.lineTo(3, 34); g.stroke();
    g.restore();

    // 翠绿嫩桃叶点缀（绿叶衬红花）
    var leaves = [
      [0.85, 0.14, 26, -0.5], [0.76, 0.16, 22, -2.4], [0.70, 0.28, 24, 2.5], [0.87, 0.35, 22, 0.8],
      [0.65, 0.08, 20, -2.6], [0.10, 0.13, 22, -0.4], [0.19, 0.20, 20, 0.6], [0.14, 0.80, 26, -0.6],
      [0.21, 0.65, 22, -0.9], [0.09, 0.60, 24, -1.2], [0.25, 0.82, 20, 0.3]
    ];
    for (var lvi = 0; lvi < leaves.length; lvi++) {
      drawPeachLeaf(w * leaves[lvi][0], h * leaves[lvi][1], leaves[lvi][2] * sc, leaves[lvi][3], 0.62);
    }

    // 22 朵盛放桃花簇
    var flowers = [
      [0.88, 0.15, 23, 0.2], [0.80, 0.17, 20, 1.1], [0.72, 0.16, 17, -0.4], [0.65, 0.09, 14, 0.7],
      [0.78, 0.25, 19, 0.8], [0.70, 0.29, 16, 1.9], [0.89, 0.24, 18, -0.6], [0.84, 0.37, 17, 0.4],
      [0.86, 0.42, 13, 1.2], [0.95, 0.11, 19, 0.5],
      [0.06, 0.13, 19, 0.4], [0.13, 0.15, 16, 1.3], [0.20, 0.21, 15, -0.3], [0.18, 0.09, 13, 0.9],
      [0.09, 0.82, 22, 0.3], [0.17, 0.80, 18, 1.4], [0.25, 0.82, 15, -0.2], [0.16, 0.70, 19, 0.9],
      [0.23, 0.63, 15, 2.0], [0.10, 0.58, 16, -0.5], [0.04, 0.74, 17, 1.1], [0.14, 0.88, 14, 0.6]
    ];
    for (var fi = 0; fi < flowers.length; fi++) {
      drawFlower(w * flowers[fi][0], h * flowers[fi][1], flowers[fi][2] * sc, flowers[fi][3], 0.86);
    }

    // 14 颗深粉嫩花苞
    var buds = [
      [0.67, 0.15, 6.5, -1.2], [0.64, 0.32, 6, -1.5], [0.82, 0.44, 6, 2.6], [0.74, 0.10, 5.5, -0.8],
      [0.94, 0.20, 6.5, 0.9], [0.24, 0.24, 6, 1.2], [0.26, 0.09, 5.5, 0.6], [0.04, 0.20, 6, 2.1],
      [0.27, 0.61, 6, 0.7], [0.12, 0.53, 6, -0.2], [0.28, 0.84, 6.5, 1.3], [0.06, 0.66, 5.5, -0.6],
      [0.81, 0.21, 5.5, 0.4], [0.19, 0.74, 5.5, 0.8]
    ];
    for (var bdi = 0; bdi < buds.length; bdi++) {
      drawPeachBud(w * buds[bdi][0], h * buds[bdi][1], buds[bdi][2] * sc, buds[bdi][3]);
    }

    // 2 只翩跹起舞的金粉彩蝶
    function drawButterfly(x, y, s, rot) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.scale(s, s);
      g.fillStyle = "rgba(" + cStamen + ",0.72)";
      g.beginPath(); g.ellipse(-7, -6, 9, 6, -0.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(7, -6, 9, 6, 0.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(" + cMid + ",0.76)";
      g.beginPath(); g.ellipse(-5, 5, 6.5, 4.5, 0.4, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(5, 5, 6.5, 4.5, -0.4, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(" + cBranch + ",0.84)";
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, -7); g.lineTo(0, 8); g.stroke();
      g.restore();
    }
    drawButterfly(w * 0.68, h * 0.39, 0.95 * sc, -0.4);
    drawButterfly(w * 0.27, h * 0.54, 0.82 * sc, 0.45);

    // 26 片四周环绕翻飞的落英花瓣（中央留白护眼）
    var loose = [
      [0.62, 0.22, 8.5, 0.5], [0.58, 0.33, 6.5, 1.7], [0.76, 0.48, 8, -0.8], [0.92, 0.52, 8.5, 2.1],
      [0.86, 0.62, 7, 0.9], [0.95, 0.68, 7.5, -0.4], [0.80, 0.72, 6.5, 1.5], [0.74, 0.84, 7.5, 0.3],
      [0.32, 0.72, 8, 0.9], [0.28, 0.56, 6.5, -1.2], [0.08, 0.44, 8, 1.4], [0.16, 0.36, 7, 0.2],
      [0.24, 0.32, 6.5, 2.2], [0.05, 0.30, 7.5, -0.7], [0.34, 0.16, 6.5, 1.1], [0.44, 0.10, 6, 0.6],
      [0.54, 0.12, 6.5, -0.9], [0.36, 0.88, 7, 1.8], [0.48, 0.92, 6.5, 0.4], [0.62, 0.90, 7.5, -1.1],
      [0.89, 0.44, 6.5, 1.3], [0.78, 0.58, 7, -0.3], [0.14, 0.48, 6.5, 0.8], [0.22, 0.68, 7, -1.4],
      [0.70, 0.22, 6, 0.7], [0.94, 0.38, 7, 2.4]
    ];
    for (var li = 0; li < loose.length; li++) {
      drawPetal(w * loose[li][0], h * loose[li][1], loose[li][2] * sc, loose[li][3], li % 3 === 0 ? cDeep : (li % 2 === 0 ? cMid : cLight), 0.74);
    }

    // 左上朱砂「桃」字椭圆闲章
    drawSeal(g, 50 * sc, h * 0.36, "桃", cSeal, true, sc);
  }

  /** 5. 微雨涟漪 · 烟雨江南（双侧垂柳长丝 · 粉墙黛瓦街巷与红灯笼 · 石拱桥与油纸伞行者 · 柳荫乌篷船 · 剪尾春燕 · 烟雨涟漪） */
  function drawRainRippleScroll(g, w, h, dark) {
    var sc = wpScale(w, h);
    drawEdgeVignette(
      g, w, h,
      dark ? "rgba(18,32,38,0.04)" : "rgba(246,250,249,0.16)",
      dark ? "rgba(38,68,80,0.22)" : "rgba(218,234,234,0.44)",
      dark ? "rgba(62,108,118,0.42)" : "rgba(174,202,208,0.70)"
    );
    var cMist = dark ? "132,180,196" : "92,132,144";
    var cHill = dark ? "98,148,162" : "74,110,122";
    var cTile = dark ? "162,204,218" : "42,62,72";
    var cWall = dark ? "120,158,172" : "238,242,240";
    var cWillow = dark ? "128,208,168" : "60,122,92";
    var cRain = dark ? "192,226,238" : "82,122,140";
    var cRed = dark ? "244,104,88" : "208,52,44";
    var cWarm = dark ? "255,212,118" : "240,174,62";

    drawChineseFrame(g, w, h, cMist, dark, sc);

    // 远雾叠山与薄岚
    var hg = g.createLinearGradient(0, h * 0.52, 0, h);
    hg.addColorStop(0, "rgba(" + cHill + ",0.38)");
    hg.addColorStop(1, "rgba(" + cHill + ",0.08)");
    g.fillStyle = hg;
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(0, h * 0.72);
    g.bezierCurveTo(w * 0.14, h * 0.56, w * 0.30, h * 0.76, w * 0.50, h * 0.76);
    g.bezierCurveTo(w * 0.70, h * 0.76, w * 0.85, h * 0.54, w, h * 0.66);
    g.lineTo(w, h);
    g.closePath();
    g.fill();

    // 左下完整江南水乡：3 栋高低马头墙白墙黛瓦 + 花格木窗 + 屋檐暖红灯笼
    var houses = [
      [0.01, 0.72, 0.055, 0.20],
      [0.06, 0.68, 0.060, 0.24],
      [0.115, 0.75, 0.052, 0.17]
    ];
    for (var hi = 0; hi < houses.length; hi++) {
      var hx = w * houses[hi][0], hy = h * houses[hi][1], hw = w * houses[hi][2], hh = h * houses[hi][3];
      // 粉墙
      g.fillStyle = "rgba(" + cWall + "," + (dark ? 0.34 : 0.72) + ")";
      g.fillRect(hx, hy, hw, hh);
      g.strokeStyle = "rgba(" + cTile + ",0.58)";
      g.lineWidth = 1.4;
      g.strokeRect(hx, hy, hw, hh);
      // 黛瓦飞檐与阶梯马头墙
      g.fillStyle = "rgba(" + cTile + ",0.72)";
      g.beginPath();
      g.moveTo(hx - 6, hy + 4);
      g.quadraticCurveTo(hx + hw * 0.5, hy - 14, hx + hw + 6, hy + 4);
      g.lineTo(hx + hw + 2, hy + 10);
      g.lineTo(hx - 2, hy + 10);
      g.closePath();
      g.fill();
      // 小花格木窗
      g.fillStyle = "rgba(" + cWarm + "," + (dark ? 0.66 : 0.42) + ")";
      g.fillRect(hx + hw * 0.34, hy + 24, hw * 0.32, 16);
      g.strokeStyle = "rgba(" + cTile + ",0.72)";
      g.lineWidth = 1;
      g.strokeRect(hx + hw * 0.34, hy + 24, hw * 0.32, 16);
    }
    // 檐下 2 盏暖红微光灯笼
    var lanterns = [[0.062, 0.725], [0.120, 0.790]];
    for (var lti = 0; lti < lanterns.length; lti++) {
      var lnx = w * lanterns[lti][0], lny = h * lanterns[lti][1];
      var lg2 = g.createRadialGradient(lnx, lny, 1, lnx, lny, 18);
      lg2.addColorStop(0, "rgba(" + cWarm + ",0.54)");
      lg2.addColorStop(1, "rgba(" + cRed + ",0)");
      g.fillStyle = lg2; g.beginPath(); g.arc(lnx, lny, 18, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(" + cRed + ",0.86)";
      g.beginPath(); g.ellipse(lnx, lny, 4.5, 6.5, 0, 0, Math.PI * 2); g.fill();
    }

    // 精美单孔小石拱桥 + 桥栏 + 撑朱红油纸伞行者剪影（按 sc 自适应缩放）
    var bx = w * 0.21, by = h * 0.87;
    g.save();
    g.translate(bx, by); g.scale(sc, sc);
    g.fillStyle = "rgba(" + cTile + ",0.62)";
    g.beginPath();
    g.moveTo(-52, 22);
    g.quadraticCurveTo(24, -36, 100, 22);
    g.lineTo(72, 22);
    g.arc(24, 24, 30, 0, Math.PI, true);
    g.lineTo(-52, 22);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(" + cTile + ",0.24)";
    g.lineWidth = 2;
    g.beginPath(); g.arc(24, 25, 29, 0, Math.PI); g.stroke();
    g.fillStyle = "rgba(" + cTile + ",0.78)";
    g.fillRect(17.8, -23, 4.4, 15);
    g.beginPath(); g.arc(20, -25, 2.8, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(" + cRed + ",0.84)";
    g.beginPath(); g.moveTo(4, -28); g.quadraticCurveTo(20, -41, 36, -28); g.closePath(); g.fill();
    g.restore();

    // 右下柳荫泊岸江南乌篷船（竹编船篷 + 船头小灯 + 船桨 + 岸边芦苇）
    var ox = w * 0.84, oy = h * 0.85;
    g.save();
    g.translate(ox, oy); g.scale(sc, sc);
    g.fillStyle = "rgba(" + cTile + ",0.68)";
    g.beginPath();
    g.moveTo(-46, 0);
    g.quadraticCurveTo(0, 12, 50, -2);
    g.quadraticCurveTo(32, 16, -32, 15);
    g.closePath();
    g.fill();
    g.beginPath(); g.ellipse(-4, -2, 20, 13, 0, Math.PI, 0); g.fill();
    var bg3 = g.createRadialGradient(34, -5, 1, 34, -5, 16);
    bg3.addColorStop(0, "rgba(" + cWarm + ",0.72)");
    bg3.addColorStop(1, "rgba(" + cWarm + ",0)");
    g.fillStyle = bg3; g.beginPath(); g.arc(34, -5, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(" + cWarm + ",0.92)";
    g.beginPath(); g.arc(34, -5, 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(" + cTile + ",0.58)";
    g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-28, 2); g.lineTo(-48, 18); g.stroke();
    g.restore();

    g.strokeStyle = "rgba(" + cTile + ",0.58)";
    g.lineWidth = 1.6 * sc;
    var rReeds = [[0.94, 88, -14], [0.96, 104, -20], [0.98, 76, -12], [0.92, 62, -16]];
    for (var rr = 0; rr < rReeds.length; rr++) {
      var rx1 = w * rReeds[rr][0], rl1 = rReeds[rr][1] * sc, rb1 = rReeds[rr][2] * sc;
      g.beginPath(); g.moveTo(rx1, h); g.quadraticCurveTo(rx1 + rb1 * 0.5, h - rl1 * 0.6, rx1 + rb1, h - rl1); g.stroke();
    }

    // 右上 10 条 + 左上 4 条拂风垂柳长丝与柳叶
    function drawWillowGroup(startX, startY, endX, endY, strands, sway) {
      g.save();
      g.strokeStyle = "rgba(" + cTile + ",0.62)";
      g.lineCap = "round";
      g.lineWidth = 6 * sc;
      g.beginPath();
      g.moveTo(startX, startY);
      g.quadraticCurveTo((startX + endX) * 0.5, startY + 34 * sc, endX, endY);
      g.stroke();
      for (var si = 0; si < strands.length; si++) {
        var sx0 = w * strands[si][0], sy0 = h * strands[si][1], slen = strands[si][2] * sc;
        var sw = sway * sc;
        g.strokeStyle = "rgba(" + cWillow + ",0.50)";
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(sx0, sy0);
        g.quadraticCurveTo(sx0 + sw * 0.55, sy0 + slen * 0.55, sx0 + sw, sy0 + slen);
        g.stroke();
        for (var k = 1; k <= 8; k++) {
          var t = k / 9;
          var lx = (1 - t) * (1 - t) * sx0 + 2 * (1 - t) * t * (sx0 + sw * 0.55) + t * t * (sx0 + sw);
          var ly = (1 - t) * (1 - t) * sy0 + 2 * (1 - t) * t * (sy0 + slen * 0.55) + t * t * (sy0 + slen);
          var side = k % 2 === 0 ? 1 : -1;
          g.save();
          g.translate(lx, ly);
          g.rotate(1.15 + side * 0.48);
          g.fillStyle = "rgba(" + cWillow + ",0.58)";
          g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(5 * sc, -2.6 * sc, 13.5 * sc, 0); g.quadraticCurveTo(5 * sc, 2.6 * sc, 0, 0); g.fill();
          g.restore();
        }
      }
      g.restore();
    }
    drawWillowGroup(w + 10, h * 0.05, w * 0.71, h * 0.11, [
      [0.72, 0.11, 120], [0.75, 0.11, 165], [0.79, 0.12, 210], [0.82, 0.12, 245], [0.85, 0.12, 275],
      [0.88, 0.11, 250], [0.91, 0.10, 290], [0.94, 0.09, 230], [0.97, 0.08, 180], [0.99, 0.08, 140]
    ], -34);
    drawWillowGroup(-10, h * 0.06, w * 0.17, h * 0.12, [
      [0.03, 0.09, 175], [0.07, 0.10, 210], [0.11, 0.11, 165], [0.15, 0.12, 125]
    ], 24);

    // 4 只剪尾翻飞的江南春燕
    function drawSwallow(x, y, s, rot) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.scale(s, s);
      g.fillStyle = "rgba(" + cTile + ",0.76)";
      g.beginPath();
      g.moveTo(10, 0);
      g.quadraticCurveTo(2, -3, -2, -13);
      g.quadraticCurveTo(-5, -3, -9, -1);
      g.lineTo(-18, -5); g.lineTo(-12, 0); g.lineTo(-18, 5); g.lineTo(-9, 1);
      g.quadraticCurveTo(-4, 4, 2, 11);
      g.quadraticCurveTo(5, 2, 10, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
    drawSwallow(w * 0.66, h * 0.24, 0.92 * sc, -0.35);
    drawSwallow(w * 0.72, h * 0.30, 0.76 * sc, -0.20);
    drawSwallow(w * 0.24, h * 0.24, 0.85 * sc, 0.30);
    drawSwallow(w * 0.19, h * 0.32, 0.70 * sc, 0.18);

    // 四周斜织江南细雨（避开中央 24%~76% 核心阅读区）
    var rnd = makeRand(20260401);
    g.strokeStyle = "rgba(" + cRain + ",0.36)";
    g.lineWidth = 1.1;
    for (var ri = 0; ri < 68; ri++) {
      var rx = rnd() * w;
      var ry = rnd() * h;
      if (rx > w * 0.24 && rx < w * 0.76 && ry > h * 0.16 && ry < h * 0.78) continue;
      var rlen = (22 + rnd() * 32) * sc;
      g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - rlen * 0.26, ry + rlen); g.stroke();
    }

    // 江面 7 组同心椭圆水波涟漪
    var ripples = [
      [0.32, 0.90, 56], [0.74, 0.88, 68], [0.88, 0.93, 46], [0.14, 0.94, 42],
      [0.64, 0.92, 48], [0.42, 0.94, 40], [0.80, 0.95, 36]
    ];
    for (var wi = 0; wi < ripples.length; wi++) {
      var wx = w * ripples[wi][0], wy = h * ripples[wi][1], wr = ripples[wi][2] * sc;
      for (var rk = 1; rk <= 3; rk++) {
        g.strokeStyle = "rgba(" + cMist + "," + (0.46 - rk * 0.10).toFixed(3) + ")";
        g.lineWidth = 1.3;
        g.beginPath(); g.ellipse(wx, wy, wr * (rk * 0.36), wr * (rk * 0.11), 0, 0, Math.PI * 2); g.stroke();
      }
    }

    // 左上朱砂「雨」字方印
    drawSeal(g, 52 * sc, h * 0.44, "雨", cRed, false, sc);
  }

  /* ---------------- 其余 6 套原生皮肤专属全屏壁纸（深浅双主题 · 中央留白护眼） ---------------- */

  /** 6. 初雪 · 雪霁松林（冰蓝霜韵 · 覆雪矮山与北欧雪松 · 寒月星芒 · 六瓣晶雪） */
  function drawFirstSnowScroll(g, w, h, dark) {
    var sc = wpScale(w, h);
    drawEdgeVignette(
      g, w, h,
      dark ? "rgba(18,28,44,0.04)" : "rgba(248,252,255,0.12)",
      dark ? "rgba(44,78,122,0.22)" : "rgba(218,236,252,0.44)",
      dark ? "rgba(74,126,184,0.42)" : "rgba(166,204,242,0.72)"
    );
    var cFar = dark ? "104,158,214" : "108,154,198";
    var cMid = dark ? "138,190,238" : "76,122,168";
    var cPine = dark ? "166,214,252" : "46,84,124";
    var cIce = dark ? "226,244,255" : "86,144,204";
    var cMoon = dark ? "236,248,255" : "138,184,232";

    // 右上寒月与霜晕
    var mx = w * 0.84, my = h * 0.18, mr = Math.min(w, h) * 0.062;
    var mg = g.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 2.4);
    mg.addColorStop(0, "rgba(" + cMoon + "," + (dark ? 0.45 : 0.34) + ")");
    mg.addColorStop(0.45, "rgba(" + cIce + "," + (dark ? 0.18 : 0.14) + ")");
    mg.addColorStop(1, "rgba(" + cIce + ",0)");
    g.fillStyle = mg;
    g.beginPath(); g.arc(mx, my, mr * 2.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(" + (dark ? "244,250,255" : "255,255,255") + "," + (dark ? 0.62 : 0.72) + ")";
    g.beginPath(); g.arc(mx, my, mr * 0.58, 0, Math.PI * 2); g.fill();

    // 底部两侧覆雪起伏丘陵（中央低缓留白）
    var hills = [
      { col: cFar, a: 0.32, pts: [[0, 0.76], [0.18, 0.66], [0.42, 0.84], [0.68, 0.82], [0.86, 0.64], [1, 0.72]] },
      { col: cMid, a: 0.44, pts: [[0, 0.84], [0.15, 0.75], [0.32, 0.90], [0.72, 0.90], [0.88, 0.74], [1, 0.80]] }
    ];
    for (var hi = 0; hi < hills.length; hi++) {
      var hl = hills[hi];
      var lg = g.createLinearGradient(0, h * 0.60, 0, h);
      lg.addColorStop(0, "rgba(" + hl.col + "," + hl.a + ")");
      lg.addColorStop(1, "rgba(" + hl.col + "," + (hl.a * 0.28) + ")");
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(hl.pts[0][0] * w, hl.pts[0][1] * h);
      for (var i = 1; i < hl.pts.length; i++) {
        var x0 = hl.pts[i - 1][0] * w, y0 = hl.pts[i - 1][1] * h;
        var x1 = hl.pts[i][0] * w, y1 = hl.pts[i][1] * h;
        var cx = (x0 + x1) * 0.5;
        g.bezierCurveTo(cx, y0, cx, y1, x1, y1);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fill();
    }

    // 两侧北欧尖顶雪松
    function drawPine(x, baseY, treeH, alpha) {
      g.save();
      g.fillStyle = "rgba(" + cPine + "," + alpha + ")";
      var tiers = 3;
      for (var t = 0; t < tiers; t++) {
        var topY = baseY - treeH * (1 - t * 0.24);
        var botY = baseY - treeH * (0.52 - t * 0.22);
        var hw = treeH * (0.20 + t * 0.09);
        g.beginPath();
        g.moveTo(x, topY);
        g.lineTo(x - hw, botY);
        g.lineTo(x + hw, botY);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
    var pines = [
      [0.04, 0.94, 130, 0.58], [0.09, 0.96, 102, 0.50], [0.14, 0.95, 78, 0.40], [0.19, 0.97, 58, 0.32],
      [0.95, 0.94, 140, 0.58], [0.90, 0.95, 110, 0.50], [0.85, 0.96, 84, 0.42], [0.80, 0.97, 64, 0.34]
    ];
    for (var pi = 0; pi < pines.length; pi++) {
      drawPine(w * pines[pi][0], h * pines[pi][1], pines[pi][2] * sc, pines[pi][3]);
    }

    // 精致六瓣冰晶雪花（分布在四周留白区域）
    function drawCrystal(x, y, r, rot, alpha) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.strokeStyle = "rgba(" + cIce + "," + alpha + ")";
      g.lineWidth = Math.max(1.1, r * 0.075);
      g.lineCap = "round";
      for (var k = 0; k < 6; k++) {
        g.save();
        g.rotate((k * Math.PI) / 3);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -r);
        g.moveTo(0, -r * 0.52); g.lineTo(-r * 0.24, -r * 0.72);
        g.moveTo(0, -r * 0.52); g.lineTo(r * 0.24, -r * 0.72);
        g.moveTo(0, -r * 0.78); g.lineTo(-r * 0.16, -r * 0.92);
        g.moveTo(0, -r * 0.78); g.lineTo(r * 0.16, -r * 0.92);
        g.stroke();
        g.restore();
      }
      g.restore();
    }
    var crystals = [
      [0.09, 0.16, 24, 0.2, 0.56], [0.17, 0.28, 15, 0.5, 0.44], [0.06, 0.42, 18, 0.9, 0.46],
      [0.14, 0.58, 13, 0.3, 0.38], [0.74, 0.14, 16, 0.4, 0.45], [0.92, 0.32, 26, 0.1, 0.56],
      [0.86, 0.48, 15, 0.7, 0.42], [0.94, 0.62, 19, 0.3, 0.46], [0.24, 0.12, 12, 0.8, 0.38],
      [0.68, 0.26, 11, 0.2, 0.34]
    ];
    for (var ci = 0; ci < crystals.length; ci++) {
      drawCrystal(w * crystals[ci][0], h * crystals[ci][1], crystals[ci][2] * sc, crystals[ci][3], crystals[ci][4]);
    }

    // 四周微霜雪尘点
    var rnd = makeRand(20261201);
    for (var di = 0; di < 30; di++) {
      var dx = rnd() * w, dy = rnd() * h;
      if (dx > w * 0.24 && dx < w * 0.76 && dy > h * 0.18 && dy < h * 0.76) continue;
      g.fillStyle = "rgba(" + cIce + "," + (0.25 + rnd() * 0.35).toFixed(3) + ")";
      g.beginPath(); g.arc(dx, dy, 1.5 + rnd() * 2.5, 0, Math.PI * 2); g.fill();
    }
  }

  /** 7. 萤火 · 夏夜萤林（弯月微星 · 两侧芦苇蕨草 · 发光流萤与轻盈轨迹） */
  function drawFireflyScroll(g, w, h, dark) {
    var sc = wpScale(w, h);
    drawEdgeVignette(
      g, w, h,
      dark ? "rgba(12,30,26,0.04)" : "rgba(248,253,245,0.14)",
      dark ? "rgba(28,74,62,0.22)" : "rgba(218,242,226,0.44)",
      dark ? "rgba(44,116,96,0.40)" : "rgba(166,216,192,0.68)"
    );
    var cGrass = dark ? "98,196,158" : "42,108,82";
    var cGrassDeep = dark ? "66,154,122" : "28,82,62";
    var cGlow = dark ? "226,252,146" : "136,188,46";
    var cMint = dark ? "116,238,188" : "48,162,126";

    // 右上弦月
    var mx = w * 0.86, my = h * 0.16, mr = 24;
    g.save();
    g.fillStyle = "rgba(" + cGlow + "," + (dark ? 0.74 : 0.62) + ")";
    g.beginPath();
    g.arc(mx, my, mr, 0.3, Math.PI * 1.72);
    g.quadraticCurveTo(mx - mr * 0.15, my, mx + Math.cos(0.3) * mr, my + Math.sin(0.3) * mr);
    g.closePath();
    g.fill();
    g.restore();

    // 左右下角弯曲芦苇与草穗剪影
    function drawBlade(x0, y0, len, bend, lw, col, alpha) {
      g.strokeStyle = "rgba(" + col + "," + alpha + ")";
      g.lineWidth = lw;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x0 + bend * 0.55, y0 - len * 0.55, x0 + bend, y0 - len);
      g.stroke();
    }
    var blades = [
      [0.02, 1.02, 220, 48, 3.6], [0.05, 1.02, 190, 62, 3.0], [0.08, 1.02, 155, -24, 2.6],
      [0.12, 1.02, 175, 42, 2.8], [0.16, 1.02, 128, 36, 2.2], [0.20, 1.02, 95, 22, 1.8],
      [0.98, 1.02, 235, -52, 3.6], [0.95, 1.02, 200, -68, 3.0], [0.91, 1.02, 165, 26, 2.6],
      [0.87, 1.02, 180, -45, 2.8], [0.83, 1.02, 134, -34, 2.2], [0.79, 1.02, 96, -24, 1.8]
    ];
    for (var bi = 0; bi < blades.length; bi++) {
      drawBlade(
        w * blades[bi][0], h * blades[bi][1], blades[bi][2] * sc, blades[bi][3] * sc, blades[bi][4] * sc,
        bi % 2 === 0 ? cGrass : cGrassDeep, bi % 2 === 0 ? 0.56 : 0.42
      );
    }

    // 16 枚发光流萤（双层柔光晕 + 中心核心 + 虚弧尾迹）
    var flies = [
      [0.09, 0.72, 16, true], [0.16, 0.80, 13, false], [0.07, 0.54, 14, false], [0.21, 0.64, 11, true],
      [0.13, 0.34, 15, true], [0.06, 0.22, 12, false], [0.22, 0.20, 10, true], [0.18, 0.88, 12, false],
      [0.91, 0.70, 17, true], [0.84, 0.78, 13, false], [0.93, 0.52, 14, true], [0.80, 0.62, 11, false],
      [0.88, 0.36, 16, false], [0.94, 0.28, 11, true], [0.76, 0.24, 12, true], [0.85, 0.88, 13, false]
    ];
    for (var fi = 0; fi < flies.length; fi++) {
      var fx = w * flies[fi][0], fy = h * flies[fi][1], fr = flies[fi][2] * sc, warm = flies[fi][3];
      var col = warm ? cGlow : cMint;
      // 柔和飞行尾迹
      g.strokeStyle = "rgba(" + col + ",0.30)";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(fx, fy);
      var dir = fx < w * 0.5 ? -1 : 1;
      g.quadraticCurveTo(fx + dir * fr * 1.4, fy + fr * 0.9, fx + dir * fr * 2.4, fy + fr * 0.2);
      g.stroke();
      // 外晕
      var fg = g.createRadialGradient(fx, fy, 0, fx, fy, fr * 2.1);
      fg.addColorStop(0, "rgba(" + col + "," + (dark ? 0.92 : 0.78) + ")");
      fg.addColorStop(0.32, "rgba(" + col + "," + (dark ? 0.38 : 0.32) + ")");
      fg.addColorStop(1, "rgba(" + col + ",0)");
      g.fillStyle = fg;
      g.beginPath(); g.arc(fx, fy, fr * 2.1, 0, Math.PI * 2); g.fill();
      // 中心亮核
      g.fillStyle = "rgba(255,255,235," + (dark ? 0.95 : 0.82) + ")";
      g.beginPath(); g.arc(fx, fy, Math.max(2, fr * 0.18), 0, Math.PI * 2); g.fill();
    }
  }

  /** 8. 极光呼吸 · 极夜光幕（三层丝绸极光帷幕 + 垂直光柱 + 冰川尖峰 + 湖面倒影） */
  function drawAuroraScroll(g, w, h, dark) {
    drawEdgeVignette(
      g, w, h,
      dark ? "rgba(14,22,38,0.04)" : "rgba(246,250,255,0.12)",
      dark ? "rgba(38,56,98,0.22)" : "rgba(222,238,252,0.38)",
      dark ? "rgba(68,72,138,0.38)" : "rgba(182,210,248,0.62)"
    );
    var cTeal = dark ? "56,226,198" : "24,168,148";
    var cBlue = dark ? "98,162,255" : "58,118,224";
    var cViolet = dark ? "174,136,255" : "126,88,216";
    var cPeak = dark ? "118,164,218" : "54,82,118";

    // 三层北欧丝绸极光帷幕（集中在顶部与两侧上空）
    function drawRibbon(y0, y1, y2, y3, bandH, colA, colB, alpha) {
      var rg = g.createLinearGradient(0, Math.min(y0, y1, y2, y3) - bandH, 0, Math.max(y0, y1, y2, y3) + 20);
      rg.addColorStop(0, "rgba(" + colB + ",0)");
      rg.addColorStop(0.42, "rgba(" + colB + "," + (alpha * 0.65).toFixed(3) + ")");
      rg.addColorStop(0.84, "rgba(" + colA + "," + alpha.toFixed(3) + ")");
      rg.addColorStop(1, "rgba(" + colA + ",0)");
      g.fillStyle = rg;
      g.beginPath();
      g.moveTo(0, y0);
      g.bezierCurveTo(w * 0.32, y1, w * 0.68, y2, w, y3);
      g.lineTo(w, y3 - bandH);
      g.bezierCurveTo(w * 0.68, y2 - bandH * 1.15, w * 0.32, y1 - bandH * 0.85, 0, y0 - bandH);
      g.closePath();
      g.fill();

      // 垂直极光光柱细丝
      for (var i = 1; i < 20; i++) {
        var t = i / 20;
        var bx = w * t;
        var by = Math.pow(1 - t, 3) * y0 + 3 * Math.pow(1 - t, 2) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t * y3;
        var sg = g.createLinearGradient(bx, by, bx, by - bandH * 0.92);
        sg.addColorStop(0, "rgba(" + colA + "," + (alpha * 0.55).toFixed(3) + ")");
        sg.addColorStop(1, "rgba(" + colB + ",0)");
        g.strokeStyle = sg;
        g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by - bandH * 0.92); g.stroke();
      }
    }
    drawRibbon(h * 0.24, h * 0.14, h * 0.30, h * 0.18, h * 0.22, cTeal, cViolet, dark ? 0.52 : 0.40);
    drawRibbon(h * 0.34, h * 0.26, h * 0.14, h * 0.28, h * 0.18, cBlue, cTeal, dark ? 0.44 : 0.34);
    drawRibbon(h * 0.16, h * 0.28, h * 0.20, h * 0.12, h * 0.14, cViolet, cBlue, dark ? 0.38 : 0.28);

    // 星空微点与北极星十字芒
    var stars = [[0.14, 0.12, 8], [0.82, 0.10, 10], [0.90, 0.26, 7]];
    g.strokeStyle = "rgba(" + (dark ? "238,248,255" : "76,126,204") + ",0.72)";
    g.lineWidth = 1.3;
    for (var si = 0; si < stars.length; si++) {
      var sx = w * stars[si][0], sy = h * stars[si][1], sr = stars[si][2];
      g.beginPath();
      g.moveTo(sx - sr, sy); g.lineTo(sx + sr, sy);
      g.moveTo(sx, sy - sr); g.lineTo(sx, sy + sr);
      g.stroke();
    }

    // 底部两侧峻峭冰川尖峰（中央留出湖面空白）
    function drawPeak(pts, alpha) {
      g.fillStyle = "rgba(" + cPeak + "," + alpha + ")";
      g.beginPath();
      g.moveTo(pts[0][0] * w, pts[0][1] * h);
      for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0] * w, pts[i][1] * h);
      g.closePath();
      g.fill();
    }
    drawPeak([[0, 1], [0, 0.72], [0.09, 0.62], [0.18, 0.78], [0.25, 0.70], [0.36, 0.92], [0.36, 1]], 0.46);
    drawPeak([[0.64, 1], [0.64, 0.92], [0.76, 0.72], [0.84, 0.80], [0.92, 0.60], [1, 0.74], [1, 1]], 0.48);

    // 极地湖面淡淡极光倒影水纹
    for (var wi = 0; wi < 5; wi++) {
      var wy = h * (0.91 + wi * 0.018);
      var wg = g.createLinearGradient(w * 0.25, wy, w * 0.75, wy);
      wg.addColorStop(0, "rgba(" + cTeal + ",0)");
      wg.addColorStop(0.35, "rgba(" + cTeal + ",0.28)");
      wg.addColorStop(0.65, "rgba(" + cViolet + ",0.24)");
      wg.addColorStop(1, "rgba(" + cViolet + ",0)");
      g.strokeStyle = wg;
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(w * 0.24, wy); g.lineTo(w * 0.76, wy); g.stroke();
    }
  }

  /** 9. 万圣夜语 · 月夜古堡（琥珀圆月与飞蝠 · 哥特尖塔古堡 · 发光南瓜灯与害羞小幽灵） */
  function drawHalloweenScroll(g, w, h, dark) {
    var sc = wpScale(w, h);
    drawEdgeVignette(
      g, w, h,
      dark ? "rgba(24,18,38,0.04)" : "rgba(252,248,255,0.14)",
      dark ? "rgba(66,42,108,0.22)" : "rgba(232,220,248,0.40)",
      dark ? "rgba(116,66,154,0.38)" : "rgba(196,174,232,0.66)"
    );
    var cOrange = dark ? "252,166,64" : "224,122,28";
    var cPurple = dark ? "158,118,246" : "92,58,156";
    var cCastle = dark ? "128,108,176" : "58,42,88";
    var cGhost = dark ? "244,240,255" : "124,104,166";

    // 右上硕大暖橙满月
    var mx = w * 0.85, my = h * 0.19, mr = Math.min(w, h) * 0.082;
    var mg = g.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 2.2);
    mg.addColorStop(0, "rgba(" + cOrange + "," + (dark ? 0.62 : 0.48) + ")");
    mg.addColorStop(0.5, "rgba(" + cOrange + "," + (dark ? 0.22 : 0.18) + ")");
    mg.addColorStop(1, "rgba(" + cOrange + ",0)");
    g.fillStyle = mg;
    g.beginPath(); g.arc(mx, my, mr * 2.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(" + (dark ? "255,212,126" : "248,184,88") + ",0.76)";
    g.beginPath(); g.arc(mx, my, mr * 0.72, 0, Math.PI * 2); g.fill();

    // 展翅剪影蝙蝠
    function drawBat(x, y, s, rot) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = "rgba(" + cCastle + ",0.74)";
      g.beginPath();
      g.moveTo(0, -s * 0.22);
      g.quadraticCurveTo(-s * 0.55, -s * 0.85, -s, -s * 0.15);
      g.quadraticCurveTo(-s * 0.62, s * 0.05, -s * 0.42, s * 0.26);
      g.quadraticCurveTo(-s * 0.18, s * 0.05, 0, s * 0.28);
      g.quadraticCurveTo(s * 0.18, s * 0.05, s * 0.42, s * 0.26);
      g.quadraticCurveTo(s * 0.62, s * 0.05, s, -s * 0.15);
      g.quadraticCurveTo(s * 0.55, -s * 0.85, 0, -s * 0.22);
      g.closePath();
      g.fill();
      g.restore();
    }
    var bats = [[0.81, 0.16, 17, -0.18], [0.89, 0.22, 14, 0.15], [0.75, 0.24, 12, -0.1], [0.14, 0.20, 15, 0.2], [0.20, 0.15, 11, 0.1]];
    for (var bi = 0; bi < bats.length; bi++) drawBat(w * bats[bi][0], h * bats[bi][1], bats[bi][2] * sc, bats[bi][3]);

    // 左下哥特尖顶古堡剪影 + 暖橙亮窗
    var cx = w * 0.09, cy = h * 0.94;
    g.save();
    g.translate(cx, cy); g.scale(sc, sc);
    g.fillStyle = "rgba(" + cCastle + ",0.62)";
    g.fillRect(-56, -88, 112, 92);
    var towers = [[-46, 142, 24], [0, 178, 30], [44, 132, 22]];
    for (var ti = 0; ti < towers.length; ti++) {
      var tx = towers[ti][0], th = towers[ti][1], tw = towers[ti][2];
      g.fillStyle = "rgba(" + cCastle + ",0.68)";
      g.fillRect(tx - tw * 0.45, -th * 0.72, tw * 0.9, th * 0.72);
      g.beginPath(); g.moveTo(tx - tw * 0.6, -th * 0.72); g.lineTo(tx, -th); g.lineTo(tx + tw * 0.6, -th * 0.72); g.closePath(); g.fill();
      g.fillStyle = "rgba(" + cOrange + ",0.88)";
      g.fillRect(tx - 3.5, -th * 0.56, 7, 13);
    }
    g.restore();

    // 右下发光微笑南瓜灯
    var px = w * 0.89, py = h * 0.88, pr = 30 * sc;
    var pg = g.createRadialGradient(px, py, 4 * sc, px, py, pr * 2.1);
    pg.addColorStop(0, "rgba(" + cOrange + ",0.42)");
    pg.addColorStop(1, "rgba(" + cOrange + ",0)");
    g.fillStyle = pg;
    g.beginPath(); g.arc(px, py, pr * 2.1, 0, Math.PI * 2); g.fill();
    g.save();
    g.translate(px, py); g.scale(sc, sc);
    g.fillStyle = "rgba(" + cOrange + ",0.82)";
    g.beginPath(); g.ellipse(-11, 0, 18.6, 22.8, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(11, 0, 18.6, 22.8, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(0, 0, 20.4, 24.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(" + cPurple + ",0.82)";
    g.fillRect(-3, -29.4, 6, 10);
    g.fillStyle = "rgba(" + (dark ? "255,244,184" : "66,34,20") + ",0.88)";
    g.beginPath(); g.moveTo(-12, -5); g.lineTo(-5, -11); g.lineTo(-3, -4); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(12, -5); g.lineTo(5, -11); g.lineTo(3, -4); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, 3, 12, 0.15, Math.PI - 0.15); g.closePath(); g.fill();
    g.restore();

    // 两只软萌害羞飘浮小幽灵
    function drawGhost(gx, gy, gr) {
      g.save();
      g.translate(gx, gy);
      g.fillStyle = "rgba(" + cGhost + "," + (dark ? 0.56 : 0.42) + ")";
      g.beginPath();
      g.arc(0, -gr * 0.25, gr * 0.68, Math.PI, 0);
      g.lineTo(gr * 0.68, gr * 0.62);
      g.quadraticCurveTo(gr * 0.35, gr * 0.35, 0, gr * 0.62);
      g.quadraticCurveTo(-gr * 0.35, gr * 0.35, -gr * 0.68, gr * 0.62);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(" + cCastle + ",0.85)";
      g.beginPath(); g.arc(-gr * 0.22, -gr * 0.22, gr * 0.10, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(gr * 0.22, -gr * 0.22, gr * 0.10, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(244,114,182,0.65)";
      g.beginPath(); g.ellipse(-gr * 0.38, -gr * 0.04, gr * 0.12, gr * 0.07, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(gr * 0.38, -gr * 0.04, gr * 0.12, gr * 0.07, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    drawGhost(w * 0.81, h * 0.74, 22 * sc);
    drawGhost(w * 0.18, h * 0.72, 16 * sc);
  }

  /** 10. 矩阵代码雨 · 母体终端（左右边缘数字雨幕 · 透视底格 · 四角精密终端框） */
  function drawMatrixScroll(g, w, h, dark) {
    drawEdgeVignette(
      g, w, h,
      dark ? "rgba(8,22,14,0.03)" : "rgba(246,253,248,0.12)",
      dark ? "rgba(18,64,36,0.18)" : "rgba(218,244,226,0.36)",
      dark ? "rgba(34,128,68,0.34)" : "rgba(164,220,184,0.60)"
    );
    var cMain = dark ? "46,224,112" : "20,128,62";
    var cHead = dark ? "204,255,222" : "10,88,42";
    var cGrid = dark ? "46,196,102" : "34,136,74";

    // 底部极克制透视科技地格
    g.save();
    g.strokeStyle = "rgba(" + cGrid + ",0.16)";
    g.lineWidth = 1;
    var horizon = h * 0.82;
    for (var gi = 0; gi <= 5; gi++) {
      var gy = horizon + (h - horizon) * Math.pow(gi / 5, 1.45);
      g.beginPath(); g.moveTo(0, gy); g.lineTo(w, gy); g.stroke();
    }
    for (var vx = -6; vx <= 6; vx++) {
      g.beginPath();
      g.moveTo(w * 0.5 + vx * (w * 0.04), horizon);
      g.lineTo(w * 0.5 + vx * (w * 0.14), h);
      g.stroke();
    }
    g.restore();

    // 左右边缘静态数字雨列（严格停留在最左 14% 与最右 14%，中央阅读区零干扰）
    var glyphs = "0123456789ABCDEFｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉ";
    var rnd = makeRand(20260521);
    var cols = [0.025, 0.055, 0.085, 0.115, 0.885, 0.915, 0.945, 0.975];
    g.save();
    g.font = '600 12px "Cascadia Code", Consolas, monospace';
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (var ci = 0; ci < cols.length; ci++) {
      var cx = w * cols[ci];
      var rows = 10 + Math.floor(rnd() * 14);
      var startY = h * (0.06 + rnd() * 0.20);
      var stepY = 17;
      for (var r = 0; r < rows; r++) {
        var cy = startY + r * stepY;
        if (cy > h - 24) break;
        var ch = glyphs[Math.floor(rnd() * glyphs.length)];
        var isTip = r === rows - 1;
        var a = isTip ? 0.86 : (0.14 + (r / rows) * 0.50);
        g.fillStyle = "rgba(" + (isTip ? cHead : cMain) + "," + a.toFixed(3) + ")";
        g.fillText(ch, cx, cy);
      }
    }
    g.restore();

    // 四角精密终端框线与遥测角标
    g.save();
    g.strokeStyle = "rgba(" + cMain + ",0.52)";
    g.lineWidth = 1.6;
    var pad = 20, arm = 30;
    var corners = [
      [pad, pad, 1, 1], [w - pad, pad, -1, 1],
      [pad, h - pad, 1, -1], [w - pad, h - pad, -1, -1]
    ];
    for (var ki = 0; ki < corners.length; ki++) {
      var x = corners[ki][0], y = corners[ki][1], dx = corners[ki][2], dy = corners[ki][3];
      g.beginPath();
      g.moveTo(x + dx * arm, y); g.lineTo(x, y); g.lineTo(x, y + dy * arm);
      g.stroke();
    }
    g.font = '600 10px "Cascadia Code", Consolas, monospace';
    g.fillStyle = "rgba(" + cMain + ",0.58)";
    g.fillText("SYS://MATRIX_CORE", pad + 10, pad + 16);
    g.fillText("LINK:OK [0x7F]", w - pad - 102, h - pad - 10);
    g.restore();
  }

  /** 11. 夜之城 2077 · 夜城天际线（左右巨构摩天楼群 · 霓虹全息竖牌 · 飞行车光轨 · 四角 HUD 切角） */
  function drawCyberpunkScroll(g, w, h, dark) {
    // 对角青/洋红赛博氛围微晕（中央保持通透）
    var g1 = g.createRadialGradient(w * 0.08, h * 0.14, 10, w * 0.08, h * 0.14, Math.max(w, h) * 0.45);
    g1.addColorStop(0, "rgba(0,224,255," + (dark ? 0.24 : 0.18) + ")");
    g1.addColorStop(1, "rgba(0,224,255,0)");
    g.fillStyle = g1; g.fillRect(0, 0, w, h);

    var g2 = g.createRadialGradient(w * 0.92, h * 0.16, 10, w * 0.92, h * 0.16, Math.max(w, h) * 0.45);
    g2.addColorStop(0, "rgba(255,42,133," + (dark ? 0.24 : 0.18) + ")");
    g2.addColorStop(1, "rgba(255,42,133,0)");
    g.fillStyle = g2; g.fillRect(0, 0, w, h);

    var cCyan = dark ? "0,240,255" : "0,148,186";
    var cYellow = dark ? "252,238,10" : "206,148,0";
    var cMag = dark ? "255,42,133" : "214,34,108";
    var cBld = dark ? "72,96,134" : "50,64,84";

    // 高空飞行车霓虹尾灯斜轨
    function drawTrail(x0, y0, x1, y1, col) {
      var tg = g.createLinearGradient(x0, y0, x1, y1);
      tg.addColorStop(0, "rgba(" + col + ",0)");
      tg.addColorStop(0.75, "rgba(" + col + ",0.52)");
      tg.addColorStop(1, "rgba(" + col + ",0.88)");
      g.strokeStyle = tg;
      g.lineWidth = 2.0;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    drawTrail(w * 0.06, h * 0.26, w * 0.28, h * 0.18, cCyan);
    drawTrail(w * 0.94, h * 0.24, w * 0.72, h * 0.30, cMag);

    // 左右巨构摩天楼群天际线（中央 28%~72% 留出开阔低空）
    var buildings = [
      [0.00, 0.06, 0.34, cCyan], [0.055, 0.05, 0.44, cYellow], [0.10, 0.065, 0.28, cMag],
      [0.16, 0.05, 0.22, cCyan], [0.205, 0.045, 0.14, cYellow],
      [0.94, 0.065, 0.38, cMag], [0.885, 0.06, 0.48, cCyan], [0.835, 0.055, 0.32, cYellow],
      [0.785, 0.055, 0.24, cMag], [0.745, 0.045, 0.15, cCyan]
    ];
    for (var bi = 0; bi < buildings.length; bi++) {
      var bx = w * buildings[bi][0], bw = w * buildings[bi][1], bh = h * buildings[bi][2], neon = buildings[bi][3];
      var by = h - bh;
      g.fillStyle = "rgba(" + cBld + ",0.54)";
      g.beginPath();
      g.moveTo(bx, h);
      g.lineTo(bx, by + 10);
      g.lineTo(bx + 10, by);
      g.lineTo(bx + bw, by);
      g.lineTo(bx + bw, h);
      g.closePath();
      g.fill();
      // 屋顶霓虹边线
      g.strokeStyle = "rgba(" + neon + ",0.72)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(bx, by + 10); g.lineTo(bx + 10, by); g.lineTo(bx + bw, by);
      g.stroke();
      // 稀疏亮窗点阵
      g.fillStyle = "rgba(" + neon + ",0.46)";
      for (var wy = by + 18; wy < h - 14; wy += 16) {
        for (var wx = bx + 8; wx < bx + bw - 8; wx += 12) {
          if (((Math.round(wx + wy) + bi) % 3) === 0) g.fillRect(wx, wy, 5, 3);
        }
      }
    }

    // 两块侧边霓虹全息竖条牌
    g.fillStyle = "rgba(" + cYellow + ",0.74)";
    g.fillRect(w * 0.082, h * 0.60, 4, 52);
    g.fillStyle = "rgba(" + cCyan + ",0.76)";
    g.fillRect(w * 0.912, h * 0.56, 4, 60);
    g.fillStyle = "rgba(" + cMag + ",0.76)";
    g.fillRect(w * 0.922, h * 0.60, 2.5, 42);

    // 四角 2077 精密 HUD 切角支架与遥测标
    g.save();
    var p = 18, cut = 10, arm = 28;
    g.lineWidth = 1.8;
    // 左上（青）
    g.strokeStyle = "rgba(" + cCyan + ",0.74)";
    g.beginPath(); g.moveTo(p, p + arm); g.lineTo(p, p + cut); g.lineTo(p + cut, p); g.lineTo(p + arm + 16, p); g.stroke();
    // 右上（黄）
    g.strokeStyle = "rgba(" + cYellow + ",0.82)";
    g.beginPath(); g.moveTo(w - p - arm - 16, p); g.lineTo(w - p - cut, p); g.lineTo(w - p, p + cut); g.lineTo(w - p, p + arm); g.stroke();
    // 左下（洋红）
    g.strokeStyle = "rgba(" + cMag + ",0.72)";
    g.beginPath(); g.moveTo(p, h - p - arm); g.lineTo(p, h - p - cut); g.lineTo(p + cut, h - p); g.lineTo(p + arm, h - p); g.stroke();
    // 右下（青）
    g.strokeStyle = "rgba(" + cCyan + ",0.72)";
    g.beginPath(); g.moveTo(w - p - arm, h - p); g.lineTo(w - p - cut, h - p); g.lineTo(w - p, h - p - cut); g.lineTo(w - p, h - p - arm); g.stroke();

    g.font = '700 10px "Cascadia Code", Consolas, monospace';
    g.fillStyle = "rgba(" + cYellow + ",0.76)";
    g.fillText("NC//2077", p + 12, p + 18);
    // 右上微型能量格
    for (var eb = 0; eb < 5; eb++) {
      g.fillStyle = "rgba(" + (eb === 4 ? cMag : cYellow) + "," + (0.45 + eb * 0.11).toFixed(2) + ")";
      g.fillRect(w - p - 56 + eb * 8, p + 10, 5, 4);
    }
    g.restore();
  }

  /* ---------------- 双层动静分离 · 壁纸专属轻量动态特效层（~30fps 省电节流） ---------------- */

  // 正文宽度跟随输入卡片，两侧和上下留渐变过渡，侧栏收起后自动恢复。
  function readingAlpha(x, y, w, h) {
    var box = readingBox;
    var dx = Math.max((box ? box.left : w * 0.28) - x, x - (box ? box.right : w * 0.72)) / w;
    var dy = Math.max(h * 0.13 - y, y - (box ? box.bottom : h * 0.94)) / h;
    var edge = Math.min(1, Math.max(0, dx, dy) / 0.075);
    var body = 0.025 + 0.075 * Math.min(1, Math.max(0, ((box ? box.top : h * 0.82) - y) / (h * 0.06)));
    var side = lastSideW > 0 ? Math.min(1, Math.max(0, (x - lastSideW) / (w * 0.06) + 0.5)) : 1;
    return (body + (1 - body) * edge * edge * (3 - 2 * edge)) * (0.38 + 0.62 * side);
  }

  // 其他主题沿用原来的中央淡出范围。
  function fxEdgeMask(x, y, w, h) {
    var nx = Math.abs((x / Math.max(1, w)) - 0.5) * 2; // 0(中心) .. 1(边缘)
    var ny = Math.abs((y / Math.max(1, h)) - 0.46) * 2;
    var edge = Math.max(nx, ny);
    if (edge >= 0.68) return 1;
    if (edge <= 0.44) return 0.16;
    return 0.16 + ((edge - 0.44) / 0.24) * 0.84;
  }

  function ensureFxMistSprite(rgb) {
    if (fxMistSprite && fxMistKey === rgb) return fxMistSprite;
    var c = document.createElement("canvas");
    c.width = 200;
    c.height = 200;
    var cx = c.getContext("2d");
    if (!cx) return null;
    var gr = cx.createRadialGradient(100, 100, 8, 100, 100, 100);
    gr.addColorStop(0, "rgba(" + rgb + ",0.32)");
    gr.addColorStop(0.55, "rgba(" + rgb + ",0.14)");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    cx.fillStyle = gr;
    cx.fillRect(0, 0, 200, 200);
    fxMistSprite = c;
    fxMistKey = rgb;
    return fxMistSprite;
  }

  function buildFxState(preset, w, h, dark) {
    var sc = wpScale(w, h);
    var rnd = makeRand(20269901 + preset.length * 131 + (dark ? 7 : 0));
    var st = { preset: preset, w: w, h: h, dark: dark, sc: sc, items: [], extra: [] };
    if (ART_PRESET_SET[preset]) {
      st.rnd = rnd;
      st.cover = computeCoverUv(w, h, glArtDims[0], glArtDims[1]);
    }
    if (preset === "rain-ripple" || preset === "peach-blossom" || preset === "ink-koi" ||
        preset === "plum-snow" || preset === "orchid-pavilion" || preset === "autumn-egret" ||
        preset === "suzhou-garden" || preset === "wisteria-courtyard") {
      st.rings = [];
    }

    if (preset === "star-symphony") {
      st.chord = 1;
      st.pulse = 0;
      // 窄窗口优先保留右侧角色，超宽窗口优先保留脸和头饰。
      st.cover = computeCoverUv(w, h, 1600, 900);
      st.cover.ox = (1 - st.cover.sx) * 0.93;
      st.cover.oy = (1 - st.cover.sy) * 0.20;
      st.lamps = [[0.057, 0.58, 32], [0.076, 0.451, 22], [0.153, 0.461, 26], [0.122, 0.654, 18],
        [0.819, 0.026, 27], [0.792, 0.176, 27], [0.930, 0.676, 33], [0.837, 0.317, 20]];
      for (var s = 0; s < 30; s++) {
        st.items.push({ x: (s % 2 ? 0.76 : 0.02) + rnd() * 0.22, phase: rnd(), speed: 0.022 + rnd() * 0.024 });
      }
    } else if (preset === "ink-wash") {
      // 右峰云谷常驻比翼丹顶双鹤（接管原画去静后的两只主鹤，一高一低振翅盘旋滑翔）
      st.peakCranes = [
        { cx: 0.858, cy: 0.304, rx: 0.068, ry: 0.038, speed: 0.21, phase: 1.12, size: 70, flapSpd: 3.6, flapPh: 0.0 },
        { cx: 0.844, cy: 0.332, rx: 0.064, ry: 0.036, speed: 0.21, phase: 1.48, size: 64, flapSpd: 3.9, flapPh: 1.85 }
      ];
      // 山谷流岚 + 远雁 + 飞瀑水珠 + 墨尘
      for (var i = 0; i < 3; i++) {
        st.items.push({ kind: "mist", x: w * (0.1 + i * 0.35), y: h * (0.58 + i * 0.08), vx: 4 + i * 5 + rnd() * 2, mw: (260 + rnd() * 140) * sc, mh: (46 + rnd() * 20) * sc, ph: rnd() * 6.28 });
      }
      for (var bi = 0; bi < 5; bi++) {
        st.items.push({ kind: "bird", x: w * (0.10 + bi * 0.066), y: h * (0.14 + Math.abs(2 - bi) * 0.034 + rnd() * 0.018), vx: 18 + rnd() * 2, span: (7 + rnd() * 3.5) * sc, ph: rnd() * 6.28, flap: 3.2 + rnd() * 1.4 });
      }
      for (var wi = 0; wi < 8; wi++) {
        st.items.push({ kind: "drop", t: rnd(), spd: 0.42 + rnd() * 0.3, r: (1.6 + rnd() * 1.6) * sc });
      }
      for (var mi = 0; mi < 12; mi++) {
        st.items.push({ kind: "mote", x: rnd() * w, y: h * (0.2 + rnd() * 0.75), vx: (rnd() - 0.35) * 8, vy: -(6 + rnd() * 9), r: (1.2 + rnd() * 1.8) * sc, ph: rnd() * 6.28 });
      }
    } else if (preset === "ink-koi") {
      // 分开安排巡游水域。角速度、摆尾相位及下一次尾流由每条鱼独立推进。
      st.dewTime = 0;
      st.dipTime = 0;
      st.fish = [
        [0, 0.445, 0.765, 0.089, 0.063,  0.22, 0.2, 128],
        [1, 0.665, 0.775, 0.090, 0.064, -0.19, 1.7, 121],
        [2, 0.555, 0.908, 0.124, 0.028,  0.17, 3.3, 110],
        [0, 0.865, 0.843, 0.058, 0.071, -0.23, 4.6, 116],
        [1, 0.842, 0.645, 0.063, 0.068,  0.20, 5.5, 100]
      ].map(function (f) {
        return { row: f[0], cx: f[1], cy: f[2], rx: f[3], ry: f[4], speed: f[5],
          angle: f[6], phase: f[6], length: f[7] * sc, nextWake: f[6], offset: 0, shiftX: 0, shiftY: 0 };
      });
      // 无原画时保留矢量鱼群。

      st.items.push({ kind: "koi", cx: w * 0.82, cy: h * 0.72, rx: 105 * sc, ry: 72 * sc, ang: 0.2, spd: 0.28, len: 38 * sc, col: dark ? "246,92,68" : "216,54,38", spot: "252,240,230", ph: 0 });
      st.items.push({ kind: "koi", cx: w * 0.17, cy: h * 0.28, rx: 88 * sc, ry: 60 * sc, ang: 2.6, spd: -0.24, len: 32 * sc, col: dark ? "188,210,228" : "38,52,64", spot: dark ? "246,192,76" : "214,152,32", ph: 2.1 });
      st.items.push({ kind: "koi", cx: w * 0.78, cy: h * 0.26, rx: 72 * sc, ry: 50 * sc, ang: 4.1, spd: 0.32, len: 28 * sc, col: dark ? "246,192,76" : "214,152,32", spot: "255,248,236", ph: 4.0 });
      var rpSpots = [[0.14, 0.78], [0.84, 0.22], [0.80, 0.80], [0.16, 0.24], [0.09, 0.50], [0.90, 0.54]];
      for (var ri = 0; ri < rpSpots.length; ri++) {
        st.extra.push({ x: w * rpSpots[ri][0], y: h * rpSpots[ri][1], life: rnd() * 3.5, max: 3.2 + rnd() * 1.4, maxR: (42 + rnd() * 34) * sc });
      }
    } else if (preset === "bamboo-wind") {
      // 18 片清风翻飞竹叶 + 12 颗斜光微尘
      for (var li = 0; li < 18; li++) {
        var rightSide = li < 11;
        st.items.push({
          kind: "leaf",
          x: rightSide ? w * (0.64 + rnd() * 0.36) : w * (rnd() * 0.34),
          y: rnd() * h,
          vx: -(9 + rnd() * 19),
          vy: 15 + rnd() * 15,
          len: (16 + rnd() * 12) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 1.8,
          ph: rnd() * 6.28,
          bright: li % 2 === 0
        });
      }
      for (var dm = 0; dm < 12; dm++) {
        st.items.push({ kind: "dust", x: rnd() * w, y: rnd() * h, vx: (rnd() - 0.5) * 6, vy: -(4 + rnd() * 6), r: (1.4 + rnd() * 1.6) * sc, ph: rnd() * 6.28 });
      }
    } else if (preset === "peach-blossom") {
      // 双侧花枝落英，近景花瓣下落更快。
      for (var pi = 0; pi < 24; pi++) {
        st.items.push({
          kind: "petal",
          x: rnd() * w,
          y: rnd() * h,
          vx: -(5 + rnd() * 9),
          vy: 17 + rnd() * 14,
          afloat: 0, age: 2,
          r: (5.2 + rnd() * 3.6) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 2.2,
          flip: rnd() * 6.28,
          flipSpd: 1.6 + rnd() * 2.0,
          ph: rnd() * 6.28,
          tone: pi % 3
        });
      }
      st.extra.push({ cx: w * 0.72, cy: h * 0.38, rx: 46 * sc, ry: 26 * sc, ph: 0, spd: 0.72, s: 0.92 * sc });
      st.extra.push({ cx: w * 0.24, cy: h * 0.56, rx: 40 * sc, ry: 24 * sc, ph: 3.1, spd: -0.64, s: 0.80 * sc });
    } else if (preset === "rain-ripple") {
      // 三层绵密江南斜雨（远景烟雨 + 中景斜丝 + 近景明线，共 126 条）。落水范围完整覆盖桥下至前景开阔江面。
      // 预分配 6 桶零 GC 扁平坐标缓冲（3 景深 × 2 透明档），每帧雨丝 stroke 从 126 次骤降至 <= 6 次
      st.rainBuckets = [
        new Float32Array(384), new Float32Array(384),
        new Float32Array(384), new Float32Array(384),
        new Float32Array(384), new Float32Array(384)
      ];
      st.rainCounts = [0, 0, 0, 0, 0, 0];
      // 预分配涟漪 4 档透明桶（高光/主波/次波/余波/溅珠合批），消除逐圈 stroke 与对象分配
      st.ringBuckets = [
        new Float32Array(128), new Float32Array(128),
        new Float32Array(128), new Float32Array(128)
      ];
      st.ringCounts = [0, 0, 0, 0];
      for (var rr = 0; rr < 126; rr++) {
        var depth = rr % 3;
        var rx0 = rnd() * (w + h * 0.24);
        var ru0 = st.cover ? (st.cover.ox + rx0 * st.cover.sx / w) : (rx0 / Math.max(1, w));
        var landV = (ru0 > 0.67 && ru0 < 0.92) ? (0.83 + rnd() * 0.15) : (ru0 >= 0.92 ? (0.74 + rnd() * 0.24) : (0.63 + rnd() * 0.35));
        st.items.push({ kind: "rain", x: rx0, y: rnd() * h, depth: depth,
          len: (16 + depth * 10 + rnd() * 10) * sc, spd: (265 + depth * 78 + rnd() * 68) * sc,
          landing: landV });
      }
      st.willow = { wait: 2.5, t: 0 };
      st.eaves = [{ u: 0.832, v: 0.445, wait: 0.8 }, { u: 0.849, v: 0.476, wait: 2.6 }];
      for (var sw = 0; sw < 3; sw++) {
        st.items.push({ kind: "swallow", x: w * (0.1 + sw * 0.32), y: h * (0.18 + sw * 0.08), vx: 36 + rnd() * 18, s: (0.72 + rnd() * 0.24) * sc, ph: rnd() * 6.28 });
      }
    } else if (preset === "first-snow") {
      // 32 颗远近景深飘雪 + 6 枚自转六瓣晶雪
      for (var sn = 0; sn < 32; sn++) {
        st.items.push({ kind: "flake", x: rnd() * w, y: rnd() * h, vx: (rnd() - 0.35) * 14, vy: 18 + rnd() * 26, r: (1.8 + rnd() * 2.8) * sc, ph: rnd() * 6.28 });
      }
      for (var cr = 0; cr < 6; cr++) {
        var leftS = cr < 3;
        st.extra.push({ x: leftS ? w * (0.04 + rnd() * 0.18) : w * (0.78 + rnd() * 0.18), y: rnd() * h * 0.76, r: (10 + rnd() * 8) * sc, vy: 10 + rnd() * 10, rot: rnd() * 6.28, spin: (rnd() - 0.5) * 0.7 });
      }
    } else if (preset === "firefly") {
      // 22 只有机漫游、独立明灭的流萤
      for (var ff = 0; ff < 22; ff++) {
        var onLeft = ff < 11;
        st.items.push({
          x: onLeft ? w * (0.02 + rnd() * 0.23) : w * (0.75 + rnd() * 0.23),
          y: h * (0.14 + rnd() * 0.80),
          vx: (rnd() - 0.5) * 16,
          vy: (rnd() - 0.5) * 14,
          r: (8 + rnd() * 8) * sc,
          ph: rnd() * 6.28,
          blinkSpd: 1.4 + rnd() * 1.8,
          warm: ff % 2 === 0,
          onLeft: onLeft
        });
      }
    } else if (preset === "aurora") {
      // 14 道动态流光极光柱 + 18 颗眨眼繁星 + 1 道流星
      for (var ac = 0; ac < 14; ac++) {
        st.items.push({ u: ac / 13, ph: rnd() * 6.28, spd: 0.45 + rnd() * 0.4, h: h * (0.15 + rnd() * 0.14), w: (28 + rnd() * 34) * sc, tone: ac % 3 });
      }
      for (var stc = 0; stc < 18; stc++) {
        st.extra.push({ x: rnd() * w, y: h * (0.03 + rnd() * 0.34), r: (1.0 + rnd() * 1.4) * sc, ph: rnd() * 6.28, spd: 1.5 + rnd() * 2.2 });
      }
      st.meteor = { active: false, cd: 2.5, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0.9 };
    } else if (preset === "halloween") {
      // 6 只绕月扇翅蝙蝠 + 12 颗魂火微尘
      for (var hb = 0; hb < 6; hb++) {
        var rightM = hb < 4;
        st.items.push({ kind: "bat", cx: rightM ? w * 0.83 : w * 0.15, cy: rightM ? h * 0.20 : h * 0.22, rx: (44 + rnd() * 58) * sc, ry: (20 + rnd() * 28) * sc, ang: rnd() * 6.28, spd: (rightM ? 0.55 : -0.48) + (rnd() - 0.5) * 0.2, s: (10 + rnd() * 6) * sc, flap: 9 + rnd() * 4, ph: rnd() * 6.28 });
      }
      for (var em = 0; em < 12; em++) {
        st.extra.push({ x: (em < 6 ? w * (0.04 + rnd() * 0.20) : w * (0.76 + rnd() * 0.20)), y: h * (0.65 + rnd() * 0.33), vy: -(12 + rnd() * 16), r: (2.0 + rnd() * 2.4) * sc, ph: rnd() * 6.28, orange: em % 2 === 0 });
      }
    } else if (preset === "matrix") {
      // 最左 14% 与最右 14% 共 10 列实时数字雨
      var mGlyphs = "0123456789ABCDEFｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ";
      var mCols = [0.02, 0.048, 0.076, 0.104, 0.130, 0.870, 0.896, 0.924, 0.952, 0.980];
      for (var mc = 0; mc < mCols.length; mc++) {
        var len = 7 + Math.floor(rnd() * 8);
        var chars = [];
        for (var ci = 0; ci < len; ci++) chars.push(mGlyphs[Math.floor(rnd() * mGlyphs.length)]);
        st.items.push({ x: w * mCols[mc], y: rnd() * h, vy: (42 + rnd() * 48) * sc, len: len, chars: chars, mutate: rnd() * 0.3, glyphs: mGlyphs });
      }
    } else if (preset === "cyberpunk") {
      // 4 道斜向穿梭飞行车尾灯霓虹光轨
      for (var cp = 0; cp < 4; cp++) {
        var goRight = cp % 2 === 0;
        st.items.push({
          x: rnd() * w,
          y: h * (0.12 + cp * 0.08),
          vx: (goRight ? 1 : -1) * (150 + rnd() * 120) * sc,
          vy: (goRight ? -18 : 16) * sc,
          len: (90 + rnd() * 80) * sc,
          col: cp === 0 ? (dark ? "0,240,255" : "0,148,186") : (cp === 1 ? (dark ? "255,42,133" : "214,34,108") : (dark ? "252,238,10" : "206,148,0"))
        });
      }
    } else if (preset === "plum-snow") {
      // 晴窗梅雪：30 远雪、14 中雪、4 近景柔雪、4 瓣红梅、梅枝落雪及融水。
      st.snowBufFar = new Float32Array(30 * 3);
      st.snowBufMid = new Float32Array(14 * 3);
      for (var ps0 = 0; ps0 < 48; ps0++) {
        var tier = ps0 < 30 ? 0 : (ps0 < 44 ? 1 : 2);
        st.items.push({
          kind: "snow",
          tier: tier,
          x: rnd() * w,
          y: rnd() * h,
          vx: -(6 + tier * 5 + rnd() * 8),
          vy: 14 + tier * 10 + rnd() * 11,
          r: (tier === 0 ? (1.1 + rnd() * 0.9) : (tier === 1 ? (2.0 + rnd() * 1.3) : (4.2 + rnd() * 2.2))) * sc,
          ph: rnd() * 6.28
        });
      }
      for (var mp = 0; mp < 4; mp++) {
        st.extra.push({
          x: w * (0.76 + rnd() * 0.22),
          y: h * (0.04 + rnd() * 0.42),
          vx: -(10 + rnd() * 10),
          vy: 14 + rnd() * 10,
          r: (4.4 + rnd() * 2.2) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 1.8,
          flip: rnd() * 6.28,
          flipSpd: 1.4 + rnd() * 1.6,
          ph: rnd() * 6.28,
          age: 1.5
        });
      }
      st.drip = { cd: 0.9, u: 0.325, v: 0.885 };
      st.snowShed = { wait: 3.6, u: 0.829, v: 0.222 };
    } else if (preset === "celadon-tea") {
      // 青瓷茶烟：茶盏口 (0.803, 0.680) 3 缕袅袅茶烟 + 4 团柔雾 + 10 粒书房浮尘 + 暖烛 (0.960, 0.486)
      st.teaCenter = [0.803, 0.680];
      st.candlePos = [0.960, 0.486];
      for (var tw = 0; tw < 3; tw++) {
        st.items.push({ kind: "wisp", idx: tw, ph: tw * 2.09 + rnd() * 0.8, amp: (7 + tw * 3.5) * sc, hLen: (108 + tw * 26) * sc });
      }
      for (var tp = 0; tp < 4; tp++) {
        st.extra.push({ life: tp * 0.25, spd: 0.14 + rnd() * 0.05, ox: (rnd() - 0.5) * 16 * sc, sway: (10 + rnd() * 10) * sc, ph: rnd() * 6.28, sz: (52 + rnd() * 26) * sc });
      }
      st.dustBuf = new Float32Array(10 * 3);
      for (var td = 0; td < 10; td++) {
        var onRightT = td < 7;
        st.items.push({
          kind: "dust",
          x: onRightT ? w * (0.68 + rnd() * 0.30) : w * (0.03 + rnd() * 0.22),
          y: h * (0.12 + rnd() * 0.78),
          vx: (rnd() - 0.5) * 5,
          vy: -(3 + rnd() * 5),
          r: (1.2 + rnd() * 1.4) * sc,
          ph: rnd() * 6.28
        });
      }
    } else if (preset === "orchid-pavilion") {
      // 兰亭听风：兰花丛 (0.84, 0.64) 2 只轻蝶 + 5 片鹅黄兰瓣（触曲水起涟漪）+ 10 粒轻絮 + 5 处溪光
      st.fluffBuf = new Float32Array(10 * 3);
      for (var op = 0; op < 5; op++) {
        st.items.push({
          kind: "orchid",
          x: w * (0.68 + rnd() * 0.28),
          y: h * (0.35 + rnd() * 0.38),
          vx: -(9 + rnd() * 8),
          vy: 11 + rnd() * 9,
          afloat: 0,
          age: 1.5,
          r: (4.6 + rnd() * 2.4) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 1.8,
          flip: rnd() * 6.28,
          flipSpd: 1.5 + rnd() * 1.4,
          ph: rnd() * 6.28
        });
      }
      for (var ofi = 0; ofi < 10; ofi++) {
        st.items.push({
          kind: "fluff",
          x: rnd() * w,
          y: h * (0.14 + rnd() * 0.78),
          vx: -(6 + rnd() * 8),
          vy: (rnd() - 0.4) * 6,
          r: (1.3 + rnd() * 1.5) * sc,
          ph: rnd() * 6.28
        });
      }
      st.butterflies = [
        { cu: 0.84, cv: 0.64, ru: 0.055, rv: 0.048, ph: 0.2, spd: 0.58, sz: 28 * sc, col: 2 },
        { cu: 0.79, cv: 0.69, ru: 0.046, rv: 0.040, ph: 3.1, spd: -0.49, sz: 24 * sc, col: 3 }
      ];
      st.glints = [
        [0.78, 0.50, 0.0], [0.68, 0.59, 1.3], [0.67, 0.72, 2.5], [0.55, 0.84, 3.8], [0.36, 0.93, 5.0]
      ];
      st.rippleTimer = 0.6;
    } else if (preset === "autumn-egret") {
      // 秋枫栖鹭：8 片三色秋枫落叶 (u:0.76..0.97, v:0.08..0.32 -> 落水 v:0.76..0.94 起涟漪) + 12 粒芦花飞絮 + 4 处秋水碎光
      st.fluffBuf = new Float32Array(12 * 3);
      for (var ml = 0; ml < 8; ml++) {
        st.items.push({
          kind: "maple",
          x: w * (0.74 + rnd() * 0.24),
          y: h * (0.04 + rnd() * 0.50),
          vx: -(12 + rnd() * 14),
          vy: 15 + rnd() * 12,
          afloat: 0,
          age: 1.5,
          r: (6.2 + rnd() * 3.4) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 2.0,
          flip: rnd() * 6.28,
          flipSpd: 1.5 + rnd() * 1.6,
          ph: rnd() * 6.28,
          tone: ml % 3
        });
      }
      for (var af = 0; af < 12; af++) {
        var leftReed = af < 7;
        st.items.push({
          kind: "fluff",
          x: leftReed ? w * (0.01 + rnd() * 0.24) : w * (0.78 + rnd() * 0.20),
          y: h * (0.45 + rnd() * 0.48),
          vx: leftReed ? (8 + rnd() * 10) : -(8 + rnd() * 9),
          vy: -(3 + rnd() * 6),
          r: (1.5 + rnd() * 1.6) * sc,
          ph: rnd() * 6.28
        });
      }
      st.glints = [
        [0.18, 0.82, 0.3], [0.42, 0.86, 1.8], [0.64, 0.84, 3.2], [0.85, 0.90, 4.7]
      ];
      st.rippleTimer = 0.8;
    } else if (preset === "pine-moon") {
      // 松风明月：3 层山腰薄岚 + 6 枚青松针 + 8 粒微尘 + 明月 (0.694, 0.202) 柔晕 + 水中月影 (0.695, 0.895) 碎光
      st.moonPos = [0.694, 0.202];
      st.reflectPos = [0.695, 0.895];
      st.dustBuf = new Float32Array(8 * 3);
      for (var pm0 = 0; pm0 < 3; pm0++) {
        st.extra.push({
          u: 0.14 + pm0 * 0.26,
          v: 0.58 + pm0 * 0.055,
          vx: 0.004 + pm0 * 0.0025,
          mw: (240 + pm0 * 70) * sc,
          mh: (46 + pm0 * 14) * sc,
          ph: pm0 * 2.1 + rnd()
        });
      }
      for (var pn = 0; pn < 6; pn++) {
        st.items.push({
          kind: "needle",
          x: w * (0.66 + rnd() * 0.28),
          y: h * (0.18 + rnd() * 0.34),
          vx: -(12 + rnd() * 12),
          vy: 14 + rnd() * 11,
          len: (12 + rnd() * 6) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 1.6,
          ph: rnd() * 6.28
        });
      }
      for (var pd = 0; pd < 8; pd++) {
        st.items.push({
          kind: "dust",
          x: (pd < 4 ? w * (0.03 + rnd() * 0.24) : w * (0.72 + rnd() * 0.25)),
          y: h * (0.14 + rnd() * 0.72),
          vx: (rnd() - 0.5) * 5,
          vy: -(3 + rnd() * 5),
          r: (1.2 + rnd() * 1.4) * sc,
          ph: rnd() * 6.28
        });
      }
    } else if (preset === "suzhou-garden") {
      // 姑苏曲园：水榭鹅黄暖灯 (0.662, 0.491) + 6 片海棠飘瓣（触澄池起涟漪）+ 2 只海棠白蝶 + 2 只远景轻燕 + 10 粒微尘 + 5 处池光
      st.lanternPos = [0.662, 0.491];
      st.dustBuf = new Float32Array(10 * 3);
      for (var sp0 = 0; sp0 < 6; sp0++) {
        st.items.push({
          kind: "crab",
          x: w * (0.25 + rnd() * 0.14),
          y: h * (0.38 + rnd() * 0.22),
          vx: 8 + rnd() * 10,
          vy: 12 + rnd() * 9,
          afloat: 0,
          age: 1.5,
          r: (4.2 + rnd() * 2.2) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 1.8,
          flip: rnd() * 6.28,
          flipSpd: 1.5 + rnd() * 1.5,
          ph: rnd() * 6.28,
          tone: sp0 % 2
        });
      }
      for (var sd = 0; sd < 10; sd++) {
        var rightW = sd < 5;
        st.items.push({
          kind: "dust",
          x: rightW ? w * (0.74 + rnd() * 0.24) : w * (0.03 + rnd() * 0.26),
          y: h * (0.14 + rnd() * 0.68),
          vx: (rnd() - 0.5) * 6,
          vy: -(3 + rnd() * 5),
          r: (1.2 + rnd() * 1.4) * sc,
          ph: rnd() * 6.28
        });
      }
      // 2 只工笔白蝶在海棠花梢至曲桥池畔轻盈漫游（避开中央文字区）
      st.butterflies = [
        { cu: 0.345, cv: 0.510, ru: 0.048, rv: 0.055, ph: 0.4, spd: 0.56, sz: 26 * sc, col: 2 },
        { cu: 0.315, cv: 0.585, ru: 0.042, rv: 0.046, ph: 3.4, spd: -0.48, sz: 22 * sc, col: 3 }
      ];
      // 2 只高空远景水墨轻燕（u:0.31..0.66, v:0.07..0.22 纯留白高空低频掠过）
      st.swallows = [
        { u: 0.24, v: 0.11, vu: 0.024, span: 6.2 * sc, ph: 0.0, flap: 4.0 },
        { u: 0.58, v: 0.16, vu: 0.020, span: 5.2 * sc, ph: 2.3, flap: 4.5 }
      ];
      st.glints = [
        [0.44, 0.83, 0.2], [0.54, 0.88, 1.5], [0.64, 0.82, 2.8], [0.76, 0.90, 4.1], [0.89, 0.87, 5.3]
      ];
      st.rippleTimer = 0.7;
    } else if (preset === "wisteria-courtyard") {
      // 紫藤清院：8 片双色淡藕紫/浅丁香落瓣（触清池起涟漪）+ 2 只轻蝶 + 4 处池光 + 10 粒微尘
      st.dustBuf = new Float32Array(10 * 3);
      for (var wp0 = 0; wp0 < 8; wp0++) {
        var leftW = wp0 % 2 === 0;
        st.items.push({
          kind: "wisteria",
          x: w * (leftW ? (0.04 + rnd() * 0.24) : (0.68 + rnd() * 0.28)),
          y: h * (0.10 + rnd() * 0.35),
          vx: leftW ? (7 + rnd() * 8) : -(7 + rnd() * 8),
          vy: 13 + rnd() * 10,
          afloat: 0,
          age: 1.5,
          r: (4.4 + rnd() * 2.4) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 1.9,
          flip: rnd() * 6.28,
          flipSpd: 1.5 + rnd() * 1.5,
          ph: rnd() * 6.28,
          tone: wp0 % 3
        });
      }
      for (var wd = 0; wd < 10; wd++) {
        st.items.push({
          kind: "dust",
          x: wd < 5 ? w * (0.04 + rnd() * 0.28) : w * (0.68 + rnd() * 0.28),
          y: h * (0.14 + rnd() * 0.66),
          vx: (rnd() - 0.5) * 6,
          vy: -(3 + rnd() * 5),
          r: (1.2 + rnd() * 1.4) * sc,
          ph: rnd() * 6.28
        });
      }
      st.butterflies = [
        { cu: 0.245, cv: 0.480, ru: 0.055, rv: 0.065, ph: 0.3, spd: 0.52, sz: 25 * sc, col: 2 },
        { cu: 0.750, cv: 0.450, ru: 0.052, rv: 0.060, ph: 3.2, spd: -0.46, sz: 23 * sc, col: 3 }
      ];
      st.glints = [
        [0.36, 0.89, 0.4], [0.48, 0.93, 1.8], [0.58, 0.88, 3.1], [0.66, 0.94, 4.6]
      ];
      st.rippleTimer = 0.7;
    } else if (preset === "ginkgo-bell") {
      // 银杏古刹：10 片三色扇形金杏落叶 + 古铜风铃 (0.693, 0.502) 微辉 + 12 粒斜阳金尘
      st.bellPos = [0.693, 0.502];
      st.dustBuf = new Float32Array(12 * 3);
      for (var gl0 = 0; gl0 < 10; gl0++) {
        var leftG = gl0 < 6;
        st.items.push({
          kind: "ginkgo",
          x: w * (leftG ? (0.04 + rnd() * 0.30) : (0.68 + rnd() * 0.30)),
          y: h * (0.02 + rnd() * 0.40),
          vx: leftG ? (1 + rnd() * 6) : -(1 + rnd() * 6),
          floorY: h * (0.87 + rnd() * 0.105),
          settled: 0,
          vy: 15 + rnd() * 12,
          age: 1.5,
          r: (8.5 + rnd() * 4.5) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 2.1,
          flip: rnd() * 6.28,
          flipSpd: 1.6 + rnd() * 1.5,
          ph: rnd() * 6.28,
          tone: gl0 % 3
        });
      }
      for (var gd = 0; gd < 12; gd++) {
        st.items.push({
          kind: "dust",
          x: gd < 6 ? w * (0.04 + rnd() * 0.32) : w * (0.64 + rnd() * 0.32),
          y: h * (0.12 + rnd() * 0.74),
          vx: (rnd() - 0.4) * 6,
          vy: -(3 + rnd() * 5),
          r: (1.3 + rnd() * 1.4) * sc,
          ph: rnd() * 6.28
        });
      }
    } else if (preset === "persimmon-eaves") {
      // 霜柿小院：7 片秋赭/金杏落叶 + 14 粒秋阳浮尘 + 3 处霜柿暖光柔晕
      st.dustBuf = new Float32Array(14 * 3);
      for (var pl0 = 0; pl0 < 7; pl0++) {
        var rightP = pl0 < 5;
        st.items.push({
          kind: "pleaf",
          x: w * (rightP ? (0.70 + rnd() * 0.26) : (0.08 + rnd() * 0.18)),
          y: h * (rightP ? (0.04 + rnd() * 0.54) : (0.48 + rnd() * 0.34)),
          vx: rightP ? -(9 + rnd() * 11) : (8 + rnd() * 9),
          vy: 14 + rnd() * 10,
          age: 1.5,
          r: (5.2 + rnd() * 2.6) * sc,
          rot: rnd() * 6.28,
          spin: (rnd() - 0.5) * 1.8,
          flip: rnd() * 6.28,
          flipSpd: 1.4 + rnd() * 1.5,
          ph: rnd() * 6.28,
          tone: pl0 % 2
        });
      }
      for (var pd2 = 0; pd2 < 14; pd2++) {
        st.items.push({
          kind: "dust",
          x: w * (0.16 + rnd() * 0.68),
          y: h * (0.12 + rnd() * 0.72),
          vx: (rnd() - 0.5) * 6,
          vy: -(3 + rnd() * 5),
          r: (1.2 + rnd() * 1.5) * sc,
          ph: rnd() * 6.28
        });
      }
      st.sunSpots = [[0.82, 0.57, 28, 0.4], [0.76, 0.08, 26, 2.1], [0.14, 0.68, 24, 4.0]];
    } else if (preset === "cloud-terrace") {
      // 云壑晨岚：2 只高空远鹤 + 3 层中谷翻涌云海柔雾 + 晨曦主/次柔晕 + 8 粒晨光金尘
      st.dustBuf = new Float32Array(8 * 3);
      st.dawnSpots = [[0.520, 0.435, 96, 0.0], [0.625, 0.385, 64, 2.1]];
      st.cranes = [
        { cu: 0.44, cv: 0.32, ru: 0.14, rv: 0.183, spd: 0.18, ph: 0.5, sz: 44 * sc, flap: 3.4 },
        { cu: 0.52, cv: 0.37, ru: 0.13, rv: 0.189, spd: 0.18, ph: 0.92, sz: 38 * sc, flap: 3.8 }
      ];
      for (var cm0 = 0; cm0 < 3; cm0++) {
        st.extra.push({
          u: 0.22 + cm0 * 0.22,
          v: 0.68 + cm0 * 0.08,
          vx: 0.0055 + cm0 * 0.0025,
          mw: (270 + cm0 * 75) * sc,
          mh: (56 + cm0 * 16) * sc,
          ph: cm0 * 2.1 + rnd()
        });
      }
      for (var cd0 = 0; cd0 < 8; cd0++) {
        st.items.push({
          kind: "dust",
          x: w * (0.20 + rnd() * 0.60),
          y: h * (0.16 + rnd() * 0.56),
          vx: (rnd() - 0.5) * 6,
          vy: -(3 + rnd() * 5),
          r: (1.3 + rnd() * 1.4) * sc,
          ph: rnd() * 6.28
        });
      }
    } else if (preset === "osmanthus-moon") {
      // 桂影圆窗：小铜香炉 (0.189, 0.758) 2 缕细烟 + 3 团淡雾 + 18 粒金桂花雨合批 + 圆窗柔辉 + 8 粒窗畔微尘
      st.censerPos = [0.189, 0.758];
      st.winGlowPos = [0.095, 0.370];
      st.floretBuf = new Float32Array(18 * 3);
      st.dustBuf = new Float32Array(8 * 3);
      for (var ow = 0; ow < 2; ow++) {
        st.items.push({ kind: "wisp", idx: ow, ph: ow * 2.6 + rnd(), amp: (5 + ow * 3) * sc, hLen: (92 + ow * 22) * sc });
      }
      for (var op0 = 0; op0 < 3; op0++) {
        st.extra.push({ life: op0 / 3, spd: 0.13 + rnd() * 0.04, ox: (rnd() - 0.5) * 8 * sc, sway: (7 + rnd() * 7) * sc, ph: rnd() * 6.28, sz: (34 + rnd() * 16) * sc });
      }
      for (var of0 = 0; of0 < 18; of0++) {
        st.items.push({
          kind: "floret",
          x: w * (0.60 + rnd() * 0.38),
          y: h * (0.04 + rnd() * 0.84),
          vx: -(6 + rnd() * 10),
          vy: 14 + rnd() * 12,
          r: (1.8 + rnd() * 1.5) * sc,
          ph: rnd() * 6.28,
          amber: of0 % 3 === 0
        });
      }
      for (var od0 = 0; od0 < 8; od0++) {
        st.items.push({
          kind: "dust",
          x: od0 < 4 ? w * (0.03 + rnd() * 0.24) : w * (0.66 + rnd() * 0.30),
          y: h * (0.14 + rnd() * 0.68),
          vx: (rnd() - 0.5) * 5,
          vy: -(3 + rnd() * 4),
          r: (1.2 + rnd() * 1.3) * sc,
          ph: rnd() * 6.28
        });
      }
    }
    return st;
  }

  // 记录触水瞬间的坐标，后续水纹留在水面，独立于鱼尾、雨丝和花瓣。
  function addRipple(st, x, y, radius, duration, priority) {
    // 暴雨时仍保留桨尖和柳梢两个落点，优先让它们进入前四圈水面折射。
    var limit = st.preset === "rain-ripple" ? (priority ? 28 : 26) : 8;
    if (st.rings.length >= limit) return;
    var ring = { x: x, y: y, radius: radius, duration: duration, age: 0 };
    if (priority) st.rings.unshift(ring);
    else st.rings.push(ring);
  }

  /** 离屏缓存 64×64 径向光晕精灵（按 RGB 键复用，彻底消灭动态帧每帧 createRadialGradient 分配） */
  function ensureGlowSprite(rgb) {
    var sp = fxGlowCache[rgb];
    if (sp) return sp;
    if (fxGlowCount >= 16) { fxGlowCache = {}; fxGlowCount = 0; }
    try {
      var c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      var cx = c.getContext("2d");
      if (!cx || !cx.createRadialGradient) return null;
      var gr = cx.createRadialGradient(32, 32, 0.5, 32, 32, 32);
      gr.addColorStop(0, "rgba(" + rgb + ",1)");
      gr.addColorStop(0.55, "rgba(" + rgb + ",0.36)");
      gr.addColorStop(1, "rgba(" + rgb + ",0)");
      cx.fillStyle = gr;
      cx.fillRect(0, 0, 64, 64);
      fxGlowCache[rgb] = c;
      fxGlowCount++;
      return c;
    } catch (e) { return null; }
  }

  function drawGlowDot(g, px, py, radius, rgb, alpha) {
    if (alpha <= 0.004 || radius <= 1) return;
    var sp = ensureGlowSprite(rgb);
    if (sp && typeof g.drawImage === "function") {
      var prevA = g.globalAlpha;
      g.globalAlpha = prevA * (alpha > 1 ? 1 : alpha);
      var d = radius * 2;
      g.drawImage(sp, px - radius, py - radius, d, d);
      g.globalAlpha = prevA;
      return;
    }
    var gr = g.createRadialGradient(px, py, 1, px, py, radius);
    gr.addColorStop(0, "rgba(" + rgb + "," + alpha.toFixed(3) + ")");
    gr.addColorStop(0.55, "rgba(" + rgb + "," + (alpha * 0.36).toFixed(3) + ")");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(px, py, radius, 0, Math.PI * 2);
    g.fill();
  }

  function renderFxFrame(g, st, dt, time) {
    var w = st.w, h = st.h, dark = st.dark, sc = st.sc, p = st.preset;
    var hasArt = Boolean(artActiveSource && artActiveSource !== "vector");
    g.clearRect(0, 0, w, h);

    if (p === "star-symphony") {
      var cover = st.cover;
      var aw = w / cover.sx, ah = h / cover.sy;
      var ox = -cover.ox * aw, oy = -cover.oy * ah;
      var gold = dark ? "255,211,128" : "203,136,44";
      var blue = dark ? "110,200,255" : "67,130,225";
      var chord = Math.sin(Math.PI * st.chord);
      st.chord = Math.min(1, st.chord + dt / 1.85);
      g.save();
      // 以 1600×900 原画坐标定位发丝、眼睑、指挥棒和裙纱，前景随同一裁切窗口移动。
      g.save();
      g.translate(ox, oy);
      g.scale(aw / 1600, ah / 900);
      var breath = Math.sin(time * 1.43);
      var breeze = Math.sin(time * 1.15) * 8 + Math.sin(time * 2.3) * 2;
      var pulse = st.pulse;
      st.pulse = Math.max(0, pulse - dt * 1.85);
      var tipX = dark ? 970 : 972, tipY = 129;
      var goldLight = "255,224,152";
      var strength = 0.32 + 0.68 * readingAlpha(ox + tipX * aw / 1600, oy + tipY * ah / 900, w, h);
      drawGlowDot(g, tipX, tipY, 23 + pulse * 24 + 29 * chord, goldLight, strength * (0.57 + pulse + chord));
      drawGlowDot(g, 1306, 300, 37 + breath * 7, "213,230,255", 0.12 + 0.06 * breath);
      g.lineCap = "round";
      for (var strand = 0; strand < 3; strand++) {
        var wind = breeze * (1 + strand * 0.22);
        g.strokeStyle = dark ? "rgba(166,201,255,0.55)" : "rgba(255,255,255,0.85)";
        g.lineWidth = 0.75 + strand * 0.28;
        g.beginPath();
        g.moveTo(1227, 231 + strand * 2);
        g.bezierCurveTo(1214, 260, 1163, 233 + wind, 1176 + wind, 214 + strand * 6);
        g.bezierCurveTo(1195, 183 + wind, 1122 + wind, 189, 1141, 151 + wind);
        g.stroke();
        // 裙纱的内外缘使用不同振幅，前端固定在腰侧，末端随风起伏。
        var drift = 17 * Math.sin(time * 1.09 + strand * 0.66);
        var hem = 672 + strand * 63;
        g.beginPath(); g.moveTo(1263, 424 + strand * 12);
        g.bezierCurveTo(1109, 447, 1141, 546 + drift, 952, hem - 109 + wind);
        g.bezierCurveTo(871, hem - 76 + drift, 870 + drift, hem + 33, 757, hem + wind);
        g.bezierCurveTo(867, hem + 65, 891 + drift, hem - 72 + drift, 956, hem - 97 + wind);
        g.bezierCurveTo(1160, 552 + drift, 1107, 458, 1263, 424 + strand * 12);
        g.fillStyle = dark ? "rgba(115,171,255,0.115)" : "rgba(255,255,255,0.24)";
        g.fill();
        g.strokeStyle = dark ? "rgba(158,206,255,0.26)" : "rgba(255,255,255,0.52)";
        g.stroke();
      }
      // 两版眼睛位置相差约一像素，按原画的倾角画闭眼时短暂可见的眼睑和睫毛。
      var blinkTime = time % 13.7;
      var blink = 1 - Math.min(1, Math.min(Math.abs(blinkTime - 2.75), Math.abs(blinkTime - 8.96)) / 0.115);
      if (blink > 0) {
        for (var eye = 0; eye < 2; eye++) {
          g.save();
          g.translate((eye ? 1250 : 1230) - (dark ? 1 : 0), eye ? 215.5 : 229.3);
          g.rotate(-0.53);
          g.globalAlpha = Math.min(1, blink * 1.8);
          g.fillStyle = dark ? "#b4879f" : "#dfb6bf";
          g.beginPath(); g.ellipse(0, -2 + blink * 1.45, 7.2, 4.2 * blink, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = dark ? "#251a36" : "#603b50";
          g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(0, -5 + blink * 10, 6.4, -0.2); g.stroke();
          g.restore();
        }
      }
      if (pulse > 0 || chord > 0.001) {
        // 发送时，星屑从指挥棒出发，沿头饰上方的弧线飞向弓琴。
        for (var ray = 0; ray < 9; ray++) {
          var u = Math.max(0, Math.min(1, st.chord * 1.19 - ray * 0.023));
          var ax = tipX + u * 501, ay = tipY + u * 182 - 161 * Math.sin(Math.PI * u);
          drawGlowDot(g, ax, ay, ray ? 8 : 20, ray % 2 ? blue : goldLight, chord * (1 - ray / 10));
          var a = time * 0.54 + ray * 0.698;
          var distance = 5 + (1 - pulse) * (19 + ray % 3 * 8);
          drawGlowDot(g, tipX + distance * Math.cos(a), tipY + distance * Math.sin(a), 4.3, goldLight, pulse * strength);
        }
      }
      g.restore();
      // 星仪上的行星沿金环运行，亮点与原画一起裁切。
      var cx = ox + 0.882 * aw, cy = oy + 0.255 * ah;
      var orbit = time * 0.26;
      for (var planet = 0; planet < 3; planet++) {
        var angle = orbit * (planet % 2 ? -1.24 : 1) + planet * 2.1;
        var radius = (0.026 + planet * 0.017) * aw;
        var x = cx + radius * Math.cos(angle), y = cy + radius * Math.sin(angle);
        var opacity = readingAlpha(x, y, w, h);
        g.globalAlpha = opacity;
        drawGlowDot(g, x, y, (13 + chord * 12) * sc, gold, 0.92);
        g.fillStyle = dark ? "#fff6c7" : "#fffdf1";
        g.beginPath(); g.arc(x, y, (2.1 + chord * 1.4) * sc, 0, 6.2832); g.fill();
        g.strokeStyle = "rgba(" + gold + ",0.68)";
        g.lineWidth = 1.2 * sc;
        g.beginPath(); g.arc(cx, cy, radius, angle - 0.37, angle); g.stroke();
      }
      // 尾柱到弦轴的光点，与输入框发送时的和弦同拍。
      for (var string = 0; string < 4; string++) {
        var phase = (time * 0.19 + string * 0.26 + st.chord * st.chord * (3 - 2 * st.chord)) % 1;
        var sx = ox + (0.912 + 0.007 * phase + string * (0.0085 - phase * 0.004)) * aw;
        var sy = oy + (0.605 - 0.263 * phase + string * 0.004) * ah;
        g.globalAlpha = Math.sin(phase * Math.PI) * (0.4 + 0.6 * readingAlpha(sx, sy, w, h));
        drawGlowDot(g, sx, sy, (18 + 20 * chord) * sc, string % 2 ? blue : gold, 0.85);
        g.strokeStyle = dark ? "#fff4d0" : "#fff";
        g.lineWidth = (1.25 + chord) * sc;
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - (0.007 - string * 0.004) * aw * 0.05, sy + ah * 0.013); g.stroke();
      }
      for (var iS = 0; iS < st.items.length; iS++) {
        var spark = st.items[iS];
        var v = (time * spark.speed + spark.phase) % 1;
        var px = spark.x * w + Math.sin(v * 6.28 + iS) * 19 * sc;
        var py = h * (1 - v);
        if (Math.abs(px - (ox + aw * 0.776)) < aw * 0.042 && Math.abs(py - (oy + ah * 0.245)) < ah * 0.064) continue;
        var twinkle = 0.5 + 0.5 * Math.sin(time * 1.6 + iS * 5);
        g.globalAlpha = Math.sin(v * Math.PI) * readingAlpha(px, py, w, h) * (0.45 + 0.55 * twinkle);
        g.fillStyle = g.strokeStyle = iS % 2 ? (dark ? "#ffdf9c" : "#bf8635") : (dark ? "#badaff" : "#4c84d6");
        g.save();
        g.translate(px, py);
        g.scale(sc, sc);
        if (iS % 5 === 0) {
          g.rotate(0.2 * Math.cos(time + iS));
          g.beginPath(); g.ellipse(0, 0, 4, 2.5, -0.46, 0, 6.2832); g.fill();
          g.lineWidth = 1.35;
          g.beginPath(); g.moveTo(3, 0); g.lineTo(3, -15); g.quadraticCurveTo(11, -10, 8, -7); g.stroke();
        } else {
          var r = (1.8 + twinkle * 3 + chord * 2);
          g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.38, 0); g.lineTo(0, r); g.lineTo(-r * 0.38, 0); g.fill();
        }
        g.restore();
      }
      g.globalAlpha = 1;
      for (var liS = 0; liS < st.lamps.length; liS++) {
        var light = st.lamps[liS];
        var lx = ox + aw * light[0], ly = oy + ah * light[1];
        var glow = 0.36 + 0.2 * Math.sin(time * 1.36 + liS * 1.8) + chord * 0.36;
        drawGlowDot(g, lx, ly, light[2] * sc, liS % 2 ? blue : gold, glow * readingAlpha(lx, ly, w, h));
      }
      g.restore();
    } else if (p === "ink-wash") {
      var cMist = dark ? "172,202,228" : "220,226,228";
      var cInk = dark ? "196,220,242" : "42,54,64";
      var cDrop = dark ? "226,242,255" : "255,253,248";
      var ms = ensureFxMistSprite(cMist);
      // 崖底飞瀑水雾升腾 + 右侧山谷云带缓移（对位真实原画）
      if (hasArt && ms) {
        var wp = imgToScreen(0.120, 0.655, w, h);
        g.save();
        g.globalAlpha = (dark ? 0.16 : 0.28) + 0.06 * Math.sin(time * 0.9);
        var spray = (time * 0.34) % 1;
        g.drawImage(ms, wp[0] - 90 * sc, wp[1] - 34 * sc - Math.sin(time * 0.7) * 6 * sc, 180 * sc, 68 * sc);
        g.globalAlpha = Math.sin(spray * Math.PI) * (dark ? 0.22 : 0.38);
        g.drawImage(ms, wp[0] - (38 + 50 * spray) * sc, wp[1] - (18 + 34 * spray) * sc, (76 + 100 * spray) * sc, 38 * sc);
        var vm = imgToScreen(0.82 + Math.sin(time * 0.05) * 0.06, 0.44, w, h);
        g.globalAlpha = dark ? 0.14 : 0.22;
        g.drawImage(ms, vm[0] - 150 * sc, vm[1] - 46 * sc, 300 * sc, 92 * sc);
        g.restore();

        // 鱼线入水点 [0.700, 0.850] 间歇小圈同心涟漪
        var frCycle = (time * 0.18 + 0.09 * Math.sin(time * 0.71)) % 1;
        if (frCycle < 0.72) {
          var fp = imgToScreen(0.700, 0.850, w, h);
          var fu = frCycle / 0.72;
          var frad = (4 + 26 * (1 - Math.pow(1 - fu, 2))) * sc;
          g.strokeStyle = "rgba(" + cInk + "," + ((1 - fu) * (dark ? 0.42 : 0.34) * readingAlpha(fp[0], fp[1], w, h)).toFixed(3) + ")";
          g.lineWidth = 1.15;
          g.beginPath(); g.ellipse(fp[0], fp[1], frad, frad * 0.28, 0, 0, Math.PI * 2); g.stroke();
        }
        // 夜景模式：精准点亮崖亭、半山古寺、宝塔与孤舟渔灯
        if (dark) {
          var iwLights = [[0.205, 0.494, 24, 0.0], [0.857, 0.514, 20, 1.4], [0.923, 0.421, 18, 2.5], [0.829, 0.839, 18, 3.6]];
          for (var il = 0; il < iwLights.length; il++) {
            var ilp = imgToScreen(iwLights[il][0], iwLights[il][1], w, h);
            var ilb = 0.24 + 0.09 * Math.sin(time * 1.4 + iwLights[il][3]) + 0.04 * Math.sin(time * 3.7 + il);
            drawGlowDot(g, ilp[0], ilp[1], iwLights[il][2] * sc, "255,204,112", ilb);
          }
        }
      }
      // 预加载白鹤振翅透明精灵图集（sprites-birds.webp 下排 3 帧 192x128）
      var craneSheet = hasArt ? ensureSpriteSheet("birds") : null;
      // 右峰云谷常驻比翼双鹤：在宝塔与右侧主峰之间优雅盘旋、拍翼拉升与顺风滑翔（零侵入中央正文）
      if (hasArt && craneSheet && st.peakCranes) {
        for (var pci = 0; pci < st.peakCranes.length; pci++) {
          var pc = st.peakCranes[pci];
          var angC = time * pc.speed + pc.phase;
          var sinC = Math.sin(angC);
          var cosC = Math.cos(angC);
          var uC = pc.cx + cosC * pc.rx;
          var vC = pc.cy - sinC * pc.ry * 0.72 + Math.sin(angC * 2 + pc.flapPh) * 0.011;
          var duC = -sinC * pc.rx;
          var dvC = -cosC * pc.ry * 0.72 + 2 * Math.cos(angC * 2 + pc.flapPh) * 0.011;
          var pC = imgToScreen(uC, vC, w, h);
          var facing = duC < 0 ? -1 : 1;
          var depthK = 0.5 + 0.5 * sinC; // 近景(前弧) vs 远山(后弧)景深纵深
          var crW = pc.size * sc * (0.88 + 0.16 * depthK);
          var crH = crW * (128 / 192);
          // 爬升段连续鼓翼拉升，平飞/缓降段间歇展翅滑翔
          var climbing = dvC < -0.002;
          var gliding = !climbing && Math.sin(time * 0.58 + pc.flapPh) > 0.22;
          var flapWave = Math.sin(time * pc.flapSpd + pc.flapPh);
          var crFrm = gliding ? 1 : (flapWave > 0.35 ? 0 : (flapWave < -0.35 ? 2 : 1));
          var turnScale = Math.max(0.50, Math.min(1, Math.abs(duC) / 0.018));
          var tilt = Math.max(-0.22, Math.min(0.22, (dvC / (Math.abs(duC) + 0.036)) * 0.25));
          var crAlpha = (dark ? 0.84 : 0.94) * (0.76 + 0.24 * depthK) * (0.35 + 0.65 * readingAlpha(pC[0], pC[1], w, h));
          g.save();
          g.translate(pC[0], pC[1] + (gliding ? Math.sin(time * 1.4 + pc.flapPh) * 1.8 * sc : 0));
          g.rotate(tilt * facing);
          g.scale(facing * turnScale, 1);
          g.globalAlpha = crAlpha;
          g.drawImage(craneSheet, crFrm * 192, 128, 192, 128, -crW * 0.5, -crH * 0.5, crW, crH);
          g.restore();
        }
      }
      for (var i = 0; i < st.items.length; i++) {
        var it = st.items[i];
        if (it.kind === "mist") {
          if (hasArt && i > 1) continue;
          it.x += it.vx * dt;
          if (it.x - it.mw * 0.5 > w + 20) it.x = -it.mw * 0.5 - 10;
          if (ms) {
            g.save();
            g.globalAlpha = (0.24 + 0.10 * Math.sin(time * 0.6 + it.ph)) * (dark ? 0.45 : 0.55);
            g.drawImage(ms, it.x - it.mw * 0.5, it.y - it.mh * 0.5, it.mw, it.mh);
            g.restore();
          }
        } else if (it.kind === "bird") {
          var glide = Math.sin(time * 0.86 + it.ph) > 0.12;
          it.x += it.vx * (glide ? 1.11 : 0.92) * dt;
          it.y += Math.sin(time * 0.55 + it.ph) * 5.5 * dt;
          if (it.x > w + 48) { it.x = -46; it.y = h * (0.14 + Math.abs(i - 5) * 0.034); }
          var bm = readingAlpha(it.x, it.y, w, h);
          if (craneSheet) {
            var cFrm = glide ? 1 : Math.round(1 + Math.sin(time * it.flap + it.ph));
            var cw = (34 + (i % 2) * 10) * sc;
            var ch = cw * (128 / 192);
            g.save();
            g.globalAlpha = (dark ? 0.72 : 0.84) * bm;
            g.drawImage(craneSheet, cFrm * 192, 128, 192, 128, it.x - cw * 0.5, it.y - ch * 0.5, cw, ch);
            g.restore();
          } else {
            var fl = Math.sin(time * it.flap + it.ph) * it.span * 0.42;
            g.strokeStyle = "rgba(" + cInk + "," + (0.56 * bm).toFixed(3) + ")";
            g.lineWidth = Math.max(1.1, 1.45 * sc);
            g.beginPath();
            g.moveTo(it.x - it.span, it.y - fl);
            g.quadraticCurveTo(it.x - it.span * 0.4, it.y - it.span * 0.36 - fl * 0.4, it.x, it.y);
            g.quadraticCurveTo(it.x + it.span * 0.4, it.y - it.span * 0.36 - fl * 0.4, it.x + it.span, it.y - fl);
            g.stroke();
          }
        } else if (it.kind === "drop") {
          it.t = (it.t + it.spd * dt) % 1;
          var dp = hasArt ? imgToScreen(0.114 + Math.sin(it.t * 6.28 + i) * 0.008, 0.24 + it.t * (0.14 + it.t * 0.28), w, h) : [w * 0.84 + Math.sin(it.t * Math.PI * 2) * 5 * sc, h * (0.50 + it.t * 0.28)];
          g.fillStyle = "rgba(" + cDrop + "," + ((1 - it.t) * 0.62).toFixed(3) + ")";
          g.beginPath(); g.arc(dp[0], dp[1], it.r, 0, Math.PI * 2); g.fill();
        } else if (it.kind === "mote") {
          it.x += (it.vx + Math.sin(time * 0.8 + it.ph) * 6) * dt;
          it.y += it.vy * dt;
          if (it.y < 16) { it.y = h - 18; it.x = (it.x + w * 0.37) % w; }
          var mm = readingAlpha(it.x, it.y, w, h);
          g.fillStyle = "rgba(" + cInk + "," + (0.28 * mm).toFixed(3) + ")";
          g.beginPath(); g.arc(it.x, it.y, it.r, 0, Math.PI * 2); g.fill();
        }
      }
    } else if (p === "ink-koi") {
      var cWat = dark ? "118,204,218" : "68,142,148";
      if (hasArt) {
        var koiSheet = ensureSpriteSheet("koi");
        if (st.touch) st.touch.age = Math.min(3, st.touch.age + dt);
        for (var ks = 0; ks < st.fish.length; ks++) {
          var fk = st.fish[ks];
          var effort = 0.5 + 0.5 * Math.sin(time * (0.73 + ks * 0.045) + ks * 2.4);
          var pace = 0.24 + 1.46 * effort;
          fk.angle += dt * fk.speed * pace;
          fk.phase += dt * (1.45 + 3.45 * effort);
          var ang = fk.angle;
          var ix = fk.cx + Math.cos(ang) * fk.rx;
          var iy = fk.cy + (Math.sin(ang) + 0.18 * Math.sin(2 * ang + ks)) * fk.ry;
          var pos = imgToScreen(ix, iy, w, h);
          // 近鱼短距离探向涟漪后回到游线，不以指针位置替换鱼的常态轨迹。
          var interest = st.touch && st.touch.fish === fk ? Math.sin(Math.PI * st.touch.age / 3) : 0;
          var followX = interest ? Math.max(-32 * sc, Math.min(32 * sc, st.touch.x - pos[0])) * interest : 0;
          var followY = interest ? Math.max(-16 * sc, Math.min(16 * sc, st.touch.y - pos[1])) * interest : 0;
          fk.shiftX += (followX - fk.shiftX) * Math.min(1, dt * 4);
          fk.shiftY += (followY - fk.shiftY) * Math.min(1, dt * 4);
          pos[0] += fk.shiftX;
          pos[1] += fk.shiftY;
          // 邻鱼靠近时沿纵向让出空间，错开后缓慢回到原水域。
          var avoid = 0;
          for (var kn = 0; kn < ks; kn++) {
            var other = st.fish[kn];
            var gap = Math.hypot((pos[0] - other.x) * 0.60, pos[1] - other.y);
            if (gap < 62 * sc) avoid += (fk.cy > other.cy ? 1 : -1) * (62 * sc - gap);
          }
          fk.offset += (avoid - fk.offset) * dt * 2;
          var beforeX = fk.x, beforeY = fk.y;
          fk.x = pos[0];
          fk.y = pos[1] + fk.offset;
          var heading = Math.atan2((Math.cos(ang) + 0.36 * Math.cos(2 * ang + ks)) * fk.ry * fk.speed,
            -Math.sin(ang) * fk.rx * fk.speed * glArtDims[0] / glArtDims[1]);
          if (beforeX !== undefined) {
            var course = Math.atan2(fk.y - beforeY, fk.x - beforeX);
            var delta = course - fk.heading;
            heading = fk.heading + Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 5);
          }
          fk.heading = heading;
          var depthK = 0.5 + 0.5 * Math.sin(time * 0.38 + ks * 1.63);
          var bodyL = fk.length * (1 - 0.11 * depthK);
          fk.nextWake -= dt;
          if (fk.nextWake <= 0 && effort > 0.42 && depthK < 0.78) {
            addRipple(st, fk.x - Math.cos(heading) * bodyL * 0.41, fk.y - Math.sin(heading) * bodyL * 0.41, 26 * sc, 1.85);
            fk.nextWake = 2.1 + st.rnd() * 1.5;
          }
          if (koiSheet) {
            var visibility = readingAlpha(fk.x, fk.y, w, h);
            // 鱼是画面主体，保留水下轮廓。靠近输入框时再淡出。
            var room = Math.min(1, Math.max(0, ((readingBox ? readingBox.top : h * 0.85) - fk.y) / (h * 0.10)));
            var fishAlpha = 0.18 + 0.44 * room;
            drawBendingKoi(g, koiSheet, fk.row, fk.x, fk.y, heading, bodyL, bodyL / 3, fk.phase,
              Math.sign(fk.speed) * (0.35 + 0.65 * Math.abs(Math.cos(ang))), dark,
              (dark ? 0.88 : 0.92) * (1 - 0.42 * depthK) * (fishAlpha + (1 - fishAlpha) * visibility));
          }
        }

        // 用 destination-out 柔和擦除落入荷叶下的锦鲤像素，直接透出底层 WebGL2 原生高清摇曳活荷叶（零重影！）
        if (koiLeafOverlay) {
          var covK = st.cover;
          var ow = koiLeafOverlay.width, oh = koiLeafOverlay.height;
          g.save();
          g.globalCompositeOperation = "destination-out";
          g.drawImage(
            koiLeafOverlay,
            covK.ox * ow, covK.oy * oh, covK.sx * ow, covK.sy * oh,
            0, 0, w, h
          );
          g.restore();
        }

        // 荷叶晶莹水珠局部柔闪
        var dews = [[0.112, 0.470], [0.195, 0.435], [0.766, 0.556], [0.798, 0.468], [0.884, 0.401]];
        for (var dw = 0; dw < dews.length; dw++) {
          var dp2 = imgToScreen(dews[dw][0], dews[dw][1], w, h);
          var da = Math.pow(0.5 + 0.5 * Math.sin(time * 2.2 + dw * 1.9), 3) * (dark ? 0.55 : 0.65);
          drawGlowDot(g, dp2[0], dp2[1], 7 * sc, dark ? "214,244,255" : "255,255,248", da);
        }
        // 右侧荷叶露珠沿叶缘滑下，蜻蜓从叶旁短暂飞向水面。
        st.dewTime += dt;
        if (st.dewTime >= 9) {
          var dewT = Math.min(1, (st.dewTime - 9) / 2.2);
          var dew = imgToScreen(0.803 - 0.059 * dewT, 0.487 + 0.086 * dewT + 0.067 * Math.pow(dewT, 8), w, h);
          drawGlowDot(g, dew[0], dew[1], 5 * sc, "235,252,255", Math.min(0.82, dewT * 4));
          if (dewT >= 1) {
            addRipple(st, dew[0], dew[1], 19 * sc, 1.4);
            st.dewTime = -st.rnd() * 6;
          }
        }
        var lastDip = st.dipTime;
        st.dipTime = (lastDip + dt) % 23;
        if (st.dipTime < 8) {
          var flight = st.dipTime / 8;
          var reach = Math.sin(flight * Math.PI);
          var insect = imgToScreen(0.862 + 0.045 * Math.sin(flight * 6.283), 0.51 + 0.24 * reach * reach, w, h);
          g.save();
          g.globalAlpha = Math.min(1, reach * 4) * (0.25 + 0.75 * readingAlpha(insect[0], insect[1], w, h));
          drawDragonfly(g, insect[0], insect[1], 0.62 * sc, 1.2 + flight * 3.8, dark, 0.76 + 0.24 * Math.cos(time * 25));
          g.restore();
          if (lastDip < 4 && st.dipTime >= 4) addRipple(st, insect[0], insect[1], 23 * sc, 1.65);
        }
        // 夜景：左下石灯笼与回廊柔暖灯晕
        if (dark) {
          var sl = imgToScreen(0.176, 0.842, w, h);
          drawGlowDot(g, sl[0], sl[1], 42 * sc, "255,198,104", 0.26 + 0.14 * Math.sin(time * 2.1));
        }
      } else {
        for (var ri = 0; ri < st.extra.length; ri++) {
          var rp = st.extra[ri];
          rp.life += dt;
          if (rp.life >= rp.max) rp.life = 0;
          var u = rp.life / rp.max;
          var rad = 6 * sc + rp.maxR * (1 - Math.pow(1 - u, 2));
          var ra = (1 - u) * 0.44;
          g.strokeStyle = "rgba(" + cWat + "," + ra.toFixed(3) + ")";
          g.lineWidth = 1.3;
          g.beginPath(); g.arc(rp.x, rp.y, rad, 0, Math.PI * 2); g.stroke();
          if (u > 0.18) {
            var rad2 = 4 * sc + rp.maxR * 0.65 * (1 - Math.pow(1 - (u - 0.18) / 0.82, 2));
            g.strokeStyle = "rgba(" + cWat + "," + (ra * 0.6).toFixed(3) + ")";
            g.beginPath(); g.arc(rp.x, rp.y, rad2, 0, Math.PI * 2); g.stroke();
          }
        }
        for (var ki = 0; ki < st.items.length; ki++) {
          var f = st.items[ki];
          f.ang += f.spd * dt;
          var fx = f.cx + Math.cos(f.ang) * f.rx;
          var fy = f.cy + Math.sin(f.ang) * f.ry;
          var tx = -Math.sin(f.ang) * f.rx * f.spd;
          var ty = Math.cos(f.ang) * f.ry * f.spd;
          var dirAng = Math.atan2(ty, tx);
          var wag = Math.sin(time * 5.2 + f.ph) * 0.28;
          g.save();
          g.translate(fx, fy);
          g.rotate(dirAng);
          var L = f.len;
          g.fillStyle = "rgba(" + f.col + ",0.74)";
          g.beginPath();
          g.moveTo(L * 0.45, 0);
          g.bezierCurveTo(L * 0.25, -L * 0.18, -L * 0.15, -L * 0.16, -L * 0.45, wag * L * 0.22);
          g.quadraticCurveTo(-L * 0.68, -L * 0.20 + wag * L * 0.45, -L * 0.82, -L * 0.15 + wag * L * 0.52);
          g.quadraticCurveTo(-L * 0.62, wag * L * 0.36, -L * 0.82, L * 0.15 + wag * L * 0.52);
          g.quadraticCurveTo(-L * 0.68, L * 0.20 + wag * L * 0.45, -L * 0.45, wag * L * 0.22);
          g.bezierCurveTo(-L * 0.15, L * 0.16, L * 0.25, L * 0.18, L * 0.45, 0);
          g.closePath();
          g.fill();
          g.fillStyle = "rgba(" + f.spot + ",0.82)";
          g.beginPath(); g.ellipse(L * 0.12, 0, L * 0.14, L * 0.08, 0, 0, Math.PI * 2); g.fill();
          g.restore();
        }
      }
    } else if (p === "bamboo-wind") {
      var cLf1 = dark ? "136,226,168" : "42,108,64";
      var cLf2 = dark ? "96,184,128" : "74,140,92";
      // 与底图一致，阵风由右向左掠过。
      if (hasArt) {
        var bmMist = ensureFxMistSprite(dark ? "118,162,174" : "228,238,234");
        if (bmMist) {
          var bmx = imgToScreen(0.76 + Math.sin(time * 0.06) * 0.08, 0.64, w, h);
          g.save();
          g.globalAlpha = dark ? 0.14 : 0.22;
          g.drawImage(bmMist, bmx[0] - 160 * sc, bmx[1] - 42 * sc, 320 * sc, 84 * sc);
          g.restore();
        }
        if (dark) {
          var lw = imgToScreen(0.222, 0.708, w, h);
          var pv = imgToScreen(0.920, 0.560, w, h);
          drawGlowDot(g, lw[0], lw[1], 36 * sc, "255,204,110", 0.22 + 0.12 * Math.sin(time * 1.9));
          drawGlowDot(g, pv[0], pv[1], 44 * sc, "255,204,110", 0.24 + 0.12 * Math.sin(time * 1.7 + 1.5));
        }
      }
      var natSheetB = hasArt ? ensureSpriteSheet("nature") : null;
      for (var bi2 = 0; bi2 < st.items.length; bi2++) {
        var b = st.items[bi2];
        if (b.kind === "leaf") {
          var windU = st.cover.ox + st.cover.sx * b.x / w;
          var gustB = Math.min(1, Math.max(0, (Math.sin(time * 0.36 + windU * 2.6) + 0.25) / 1.10));
          gustB = 0.28 + 0.72 * gustB * gustB * (3 - 2 * gustB);
          b.x += (b.vx * gustB + Math.sin(time * 1.4 + b.ph) * 11) * dt * sc;
          b.y += b.vy * (0.83 + 0.32 * Math.sin(time * 1.6 + b.ph)) * dt * sc;
          b.rot += b.spin * (0.32 + gustB) * dt;
          if (b.y > h + 28 || b.x < -36) {
            b.y = -24;
            b.x = w * ((bi2 < 11 ? 0.72 : 0.04) + st.rnd() * 0.28);
          }
          var bm2 = readingAlpha(b.x, b.y, w, h) * (0.52 + 0.48 * gustB);
          g.save();
          g.translate(b.x, b.y);
          g.rotate(b.rot);
          g.scale(1, 0.32 + 0.68 * Math.abs(Math.cos(b.rot * 1.6 + b.ph)));
          if (natSheetB) {
            // 使用 sprites-nature.webp 下排第 0/1 格真实工笔单片/双片竹叶
            var bCol = b.bright ? 0 : 1;
            var bSz = b.len * 1.45;
            g.globalAlpha = (dark ? 0.72 : 0.82) * bm2;
            g.drawImage(natSheetB, bCol * 128, 128, 128, 128, -bSz * 0.5, -bSz * 0.5, bSz, bSz);
          } else {
            g.fillStyle = "rgba(" + (b.bright ? cLf1 : cLf2) + "," + (0.64 * bm2).toFixed(3) + ")";
            g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(b.len * 0.36, -b.len * 0.17, b.len, 0); g.quadraticCurveTo(b.len * 0.36, b.len * 0.17, 0, 0); g.fill();
          }
          g.restore();
        } else {
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.y < 10) b.y = h - 10;
          var dm2 = readingAlpha(b.x, b.y, w, h);
          g.fillStyle = "rgba(" + cLf1 + "," + ((0.20 + 0.14 * Math.sin(time * 1.8 + b.ph)) * dm2).toFixed(3) + ")";
          g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
        }
      }
    } else if (p === "peach-blossom") {
      var colsP = dark ? ["255,216,230", "246,150,184", "226,90,136"] : ["248,162,190", "232,96,138", "196,56,100"];
      var cGoldP = dark ? "252,210,92" : "238,176,56";
      // 精准对位画中双宫灯 + 近/远石灯错相呼吸
      var pGlows = hasArt
        ? [[0.950, 0.528, 36, 0.0], [0.875, 0.592, 28, 1.3], [0.735, 0.775, 26, 2.4], [0.670, 0.805, 18, 3.5]]
        : [[0.920, 0.295, 36, 0.0]];
      for (var pg = 0; pg < pGlows.length; pg++) {
        var pp = hasArt ? imgToScreen(pGlows[pg][0], pGlows[pg][1], w, h) : [w * pGlows[pg][0], h * pGlows[pg][1]];
        var pPul = 0.5 + 0.5 * Math.sin(time * 2.0 + pGlows[pg][3]);
        drawGlowDot(g, pp[0], pp[1], (pGlows[pg][2] + pPul * 10) * sc, cGoldP, (dark ? 0.26 : 0.18) + pPul * (dark ? 0.18 : 0.12));
      }
      var springWind = 0.78 + 0.43 * Math.sin(time * 0.36 + 1.6) + 0.18 * Math.sin(time * 0.83);
      var pc = st.cover;
      var natSheetP = hasArt ? ensureSpriteSheet("nature") : null;
      for (var pi2 = 0; pi2 < st.items.length; pi2++) {
        var pt = st.items[pi2];
        pt.age += dt;
        if (pt.afloat > 0) {
          pt.afloat += dt;
          pt.x += 6 * sc * dt;
          pt.y += 12 * sc * dt;
          pt.rot += dt * 0.24;
        } else {
          pt.x += (pt.vx * springWind + Math.sin(time * 1.2 + pt.ph) * 14) * sc * dt;
          pt.y += pt.vy * sc * (0.92 + 0.2 * Math.sin(pt.flip)) * dt;
          pt.rot += pt.spin * dt;
          pt.flip += pt.flipSpd * dt;
          // 只在桥下溪面触水，花瓣随水流漂一小段再淡出。
          var pu = pc.ox + pt.x * pc.sx / w;
          var pv = pc.oy + pt.y * pc.sy / h;
          if (hasArt && pu > 0.20 && pu < 0.53 && pv >= 0.85 + 0.01 * pt.tone && pv < 0.90) {
            pt.afloat = dt;
            addRipple(st, pt.x, pt.y, 21 * sc, 1.7);
          }
        }
        if (pt.y > h + 24 || pt.x < -28 || pt.afloat >= 3) {
          pt.age = 0;
          pt.afloat = 0;
          // 从两侧树冠独立取样，不能用上一轮的出界坐标推算起点。
          pt.x = w * ((pi2 % 3 ? 0.67 : 0.04) + st.rnd() * 0.30);
          pt.y = h * st.rnd() * 0.16;
          pt.vx = -(5 + st.rnd() * 9);
        }
        var pm = readingAlpha(pt.x, pt.y, w, h) * Math.min(1, pt.age * 1.5, 3 - pt.afloat);
        g.save();
        g.translate(pt.x, pt.y);
        if (pt.afloat) g.scale(1, 0.40);
        g.rotate(pt.rot);
        if (!pt.afloat) g.scale(1, Math.max(0.32, Math.abs(Math.cos(pt.flip))));
        if (natSheetP) {
          // 上排 4 格真实工笔桃花瓣与五瓣桃花（稀疏穿插完整花朵，主体为 3 种形态单瓣）
          var pCol = (pi2 % 7 === 0) ? 3 : (pi2 % 3);
          var pSz = pt.r * (pCol === 3 ? 3.2 : 2.7);
          g.globalAlpha = (dark ? 0.78 : 0.88) * pm;
          g.drawImage(natSheetP, pCol * 128, 0, 128, 128, -pSz * 0.5, -pSz * 0.5, pSz, pSz);
        } else {
          g.fillStyle = "rgba(" + colsP[pt.tone] + "," + (0.72 * pm).toFixed(3) + ")";
          var r = pt.r;
          g.beginPath();
          g.moveTo(0, r * 0.85);
          g.bezierCurveTo(-r * 0.95, r * 0.35, -r * 0.9, -r * 0.75, -r * 0.16, -r * 0.92);
          g.quadraticCurveTo(0, -r * 0.60, r * 0.16, -r * 0.92);
          g.bezierCurveTo(r * 0.9, -r * 0.75, r * 0.95, r * 0.35, 0, r * 0.85);
          g.closePath();
          g.fill();
        }
        g.restore();
      }
      // 高清工笔彩蝶在左右花丛间轻柔振翅漫游（使用 sprites-nature.webp 下排第 2/3 格真工笔彩蝶）
      if (natSheetP) {
        var liveBfs = [
            [0.23, 0.25, 0.048, 0.052, 0.52, 0.4, 28],
            [0.82, 0.24, 0.062, 0.068, -0.46, 2.8, 25]
        ];
        for (var lbi = 0; lbi < liveBfs.length; lbi++) {
          var lb = liveBfs[lbi];
          // 在花枝旁停栖，离开及接近时平滑减速。
          var cycle = (time * Math.abs(lb[4]) + lb[5]) % 8;
          var progress = Math.min(1, cycle / 6.4);
          var lbt = Math.sign(lb[4]) * 6.283185 * progress * progress * (3 - 2 * progress);
          var bix = lb[0] + Math.sin(lbt) * lb[2];
          var biy = lb[1] + Math.sin(lbt * 2) * lb[3];
          var bp3 = imgToScreen(bix, biy, w, h);
          var flying = Math.min(1, progress * 10, (1 - progress) * 10);
          var bCol3 = flying > 0.25 ? 2 : 3;
          var bsz3 = lb[6] * sc;
          var bFlap = 0.72 + (0.10 + 0.18 * flying) * Math.sin(time * (7.5 + lbi) + lb[5]);
          g.save();
          g.translate(bp3[0], bp3[1]);
          g.rotate(Math.cos(lbt) * 0.35);
          g.scale(bFlap, 1);
          g.globalAlpha = (dark ? 0.76 : 0.88) * readingAlpha(bp3[0], bp3[1], w, h);
          g.drawImage(natSheetP, bCol3 * 128, 128, 128, 128, -bsz3 * 0.5, -bsz3 * 0.5, bsz3, bsz3);
          g.restore();
        }
      } else if (!hasArt) {
        for (var bf = 0; bf < st.extra.length; bf++) {
          var btf = st.extra[bf];
          var bt = time * btf.spd + btf.ph;
          var bfx = btf.cx + Math.sin(bt) * btf.rx;
          var bfy = btf.cy + Math.sin(bt * 2) * btf.ry * 0.6;
          var flap = 0.35 + 0.65 * Math.abs(Math.sin(time * 9 + btf.ph));
          g.save();
          g.translate(bfx, bfy);
          g.scale(btf.s, btf.s);
          g.fillStyle = "rgba(" + cGoldP + ",0.74)";
          g.beginPath(); g.ellipse(-6 * flap, -4, 8 * flap, 5, -0.4, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(6 * flap, -4, 8 * flap, 5, 0.4, 0, Math.PI * 2); g.fill();
          g.fillStyle = "rgba(" + colsP[1] + ",0.76)";
          g.beginPath(); g.ellipse(-4 * flap, 4, 5.5 * flap, 3.8, 0.3, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(4 * flap, 4, 5.5 * flap, 3.8, -0.3, 0, Math.PI * 2); g.fill();
          g.restore();
        }
      }
    } else if (p === "rain-ripple") {
      var cRn = dark ? "204,234,248" : "52,96,118";
      var cWarmR = dark ? "255,208,112" : "244,178,66";
      var cRedR = dark ? "255,112,92" : "228,74,58";
      var cSw = dark ? "174,212,224" : "42,62,72";
      // 江南薄岚水汽在左右远山缓缓流动
      var mistSpR = ensureFxMistSprite(dark ? "132,180,196" : "224,236,238");
      if (mistSpR) {
        var rmx1 = ((time * 7) % (w + 360 * sc)) - 180 * sc;
        var rmx2 = w - (((time * 5.5 + w * 0.45) % (w + 360 * sc)) - 180 * sc);
        g.save();
        g.globalAlpha = dark ? 0.14 : 0.22;
        g.drawImage(mistSpR, rmx1 - 160 * sc, h * 0.38, 340 * sc, 92 * sc);
        g.drawImage(mistSpR, rmx2 - 170 * sc, h * 0.42, 360 * sc, 96 * sc);
        g.restore();
      }
      // 精准 cover 对位灯火呼吸：左岸红灯笼 + 夜景木格花窗 + 右岸亭阁灯火 + 远山宝塔 + 船头渔灯与水面碎金倒影同频闪烁
      if (hasArt) {
        var lanternPts = [
          [0.090, 0.428, 28, cRedR, 0.0],
          [0.142, 0.502, 22, cRedR, 1.4],
          [0.918, 0.518, 32, cWarmR, 2.2]
        ];
        if (dark) {
          lanternPts.push([0.048, 0.415, 26, cWarmR, 0.7]);
          lanternPts.push([0.115, 0.478, 22, cWarmR, 2.9]);
          lanternPts.push([0.862, 0.340, 18, cWarmR, 3.8]);
        }
        for (var gp = 0; gp < lanternPts.length; gp++) {
          var lp = imgToScreen(lanternPts[gp][0], lanternPts[gp][1], w, h);
          var br = (dark ? 0.26 : 0.16) + (dark ? 0.16 : 0.10) * Math.sin(time * 2.1 + lanternPts[gp][4]);
          drawGlowDot(g, lp[0], lp[1], lanternPts[gp][2] * sc, lanternPts[gp][3], br);
        }
        // 船头渔灯 + 水面拉长碎金倒影同频不规则烛光跳动（且与 WebGL 乌篷船起伏同步）
        var flame = 0.55 + 0.30 * Math.sin(time * 2.7) + 0.15 * Math.sin(time * 6.3 + 1.1);
        var boatBobUv = Math.sin(time * 1.15) * 0.0018;
        var lampX = 0.710 + Math.sin(time * 0.37) * 0.0012;
        var bp = imgToScreen(lampX, 0.732 + boatBobUv, w, h);
        var brp = imgToScreen(lampX, 0.880 - boatBobUv, w, h);
        drawGlowDot(g, bp[0], bp[1], (28 + flame * 10) * sc, cWarmR, (dark ? 0.34 : 0.20) * flame);
        var reflection = (dark ? 0.28 : 0.16) * flame * readingAlpha(brp[0], brp[1], w, h);
        g.save();
        g.translate(brp[0], brp[1]);
        g.scale(0.58, 1.65);
        drawGlowDot(g, 0, 0, (24 + flame * 10) * sc, cWarmR, reflection);
        g.restore();
      } else {
        var fallbackPts = [[0.062, 0.725, 22], [0.120, 0.790, 20], [0.84 + 34 * sc / w, 0.85 - 5 * sc / h, 20]];
        for (var fp2 = 0; fp2 < fallbackPts.length; fp2++) {
          var fbr = 0.25 + 0.22 * Math.sin(time * 2.4 + fp2 * 1.7);
          drawGlowDot(g, w * fallbackPts[fp2][0], h * fallbackPts[fp2][1], fallbackPts[fp2][2] * sc, cWarmR, fbr);
        }
      }
      // 绵密三层江南斜雨丝（6 桶零 GC 批渲染，每帧 stroke 从 126 次骤降至 <= 6 次）+ 3 帧振翅工笔剪尾春燕
      var swallowSheet = hasArt ? ensureSpriteSheet("birds") : null;
      var rainStrength = 0.84 + 0.12 * Math.sin(time * 0.28) + 0.04 * Math.sin(time * 0.71);
      var rc = st.cover;
      var rBuckets = st.rainBuckets;
      var rCounts = st.rainCounts;
      rCounts[0] = rCounts[1] = rCounts[2] = rCounts[3] = rCounts[4] = rCounts[5] = 0;
      for (var rri = 0; rri < st.items.length; rri++) {
        var rIt = st.items[rri];
        if (rIt.kind === "rain") {
          rIt.x -= rIt.spd * 0.24 * dt;
          rIt.y += rIt.spd * dt;
          var rainU = rc.ox + rIt.x * rc.sx / w;
          var stopV = (rainU > 0.67 && rainU < 0.92) ? Math.max(0.83, rIt.landing) : rIt.landing;
          var stopY = (stopV - rc.oy) * h / rc.sy;
          if (rIt.y >= stopY || rIt.y > h + 20 || rIt.x < -20) {
            if (rIt.y >= stopY && stopY > h * 0.56 && stopY < h - 4 && rIt.x > 8 && rIt.x < w - 8) {
              // 避开桥洞正上方桥拱砖石（u∈[0.18,0.48], v<0.66），在拱桥下至全江面自然激起远近透视涟漪
              var inBridgeArch = rainU > 0.16 && rainU < 0.48 && stopV < 0.66;
              var trigProb = rIt.depth === 2 ? 1.0 : (rIt.depth === 1 ? 0.85 : 0.32);
              if (!inBridgeArch && (trigProb >= 1 || st.rnd() < trigProb)) {
                var perspR = 0.76 + 0.62 * Math.max(0, Math.min(1, (stopV - 0.60) / 0.38));
                var baseR = (26 + rIt.depth * 8 + st.rnd() * 14) * perspR * sc;
                addRipple(st, rIt.x, stopY, baseR, 1.35 + st.rnd() * 0.60);
              }
            }
            rIt.y = -4 - st.rnd() * 18;
            rIt.x = st.rnd() * (w + h * 0.24);
            var nU = rc.ox + rIt.x * rc.sx / w;
            rIt.landing = (nU > 0.67 && nU < 0.92) ? (0.83 + st.rnd() * 0.15) : (nU >= 0.92 ? (0.74 + st.rnd() * 0.24) : (0.63 + st.rnd() * 0.35));
            continue;
          }
          var ra = readingAlpha(rIt.x, rIt.y, w, h);
          var bIdx = rIt.depth * 2 + (ra >= 0.45 ? 1 : 0);
          var bc = rCounts[bIdx];
          if (bc + 3 <= 384) {
            var bArr = rBuckets[bIdx];
            bArr[bc] = rIt.x;
            bArr[bc + 1] = rIt.y;
            bArr[bc + 2] = rIt.len;
            rCounts[bIdx] = bc + 3;
          }
        } else {
          var swoop = Math.sin(time * 0.92 + rIt.ph);
          rIt.x += rIt.vx * (1 + 0.22 * swoop) * dt;
          rIt.y += (Math.sin(time * 2.2 + rIt.ph) * 6 + Math.cos(time * 0.92 + rIt.ph) * 15) * dt;
          if (rIt.x > w + 42) { rIt.x = -38; rIt.y = h * (0.14 + (rri % 3) * 0.08); }
          var sm = readingAlpha(rIt.x, rIt.y, w, h);
          if (swallowSheet) {
            var sFrm = swoop > 0.42 ? 1 : Math.round(1 + Math.sin(time * 11.3 + rIt.ph));
            var swW = 30 * rIt.s;
            var swH = swW * (128 / 192);
            g.save();
            g.translate(rIt.x, rIt.y);
            g.rotate(Math.cos(time * 2.2 + rIt.ph) * 0.16);
            g.globalAlpha = (dark ? 0.74 : 0.86) * sm;
            g.drawImage(swallowSheet, sFrm * 192, 0, 192, 128, -swW * 0.5, -swH * 0.5, swW, swH);
            g.restore();
          } else {
            var wf = Math.sin(time * 9 + rIt.ph) * 6;
            g.save(); g.translate(rIt.x, rIt.y); g.scale(rIt.s, rIt.s);
            g.strokeStyle = "rgba(" + cSw + "," + (0.68 * sm).toFixed(3) + ")";
            g.lineWidth = 1.7;
            g.beginPath(); g.moveTo(-10, -wf); g.quadraticCurveTo(-2, -4 - wf * 0.3, 4, 0); g.quadraticCurveTo(-2, 4 + wf * 0.3, -10, wf); g.stroke();
            g.restore();
          }
        }
      }
      // 最多 6 次合批绘制全部 126 条斜雨丝
      var rainLwBase = Math.max(0.85, sc);
      for (var biR = 0; biR < 6; biR++) {
        var cntR = rCounts[biR];
        if (!cntR) continue;
        var depR = biR >> 1;
        var outerR = (biR & 1) === 1;
        var raRep = outerR ? 0.92 : 0.16;
        var maskRep = depR === 2 ? (0.18 + 0.82 * raRep) : (0.30 + 0.70 * raRep);
        var alphaRep = (0.30 + 0.20 * depR) * rainStrength * maskRep;
        g.lineWidth = (0.80 + 0.32 * depR) * rainLwBase;
        g.strokeStyle = "rgba(" + cRn + "," + alphaRep.toFixed(3) + ")";
        g.beginPath();
        var arrR = rBuckets[biR];
        for (var kR = 0; kR < cntR; kR += 3) {
          var rxB = arrR[kR], ryB = arrR[kR + 1], rlB = arrR[kR + 2];
          g.moveTo(rxB, ryB);
          g.lineTo(rxB + rlB * 0.24, ryB - rlB);
        }
        g.stroke();
      }
      // 檐滴在瓦当短暂停留，逐渐加速落进船后竹丛。桨梢入水时另起一圈桨纹。
      if (hasArt) {
        for (var eiR = 0; eiR < st.eaves.length; eiR++) {
          var roof = st.eaves[eiR];
          roof.wait -= dt;
          if (roof.wait > 0) continue;
          var fall = Math.max(0, (-roof.wait - 0.23) / 0.62);
          var bead = imgToScreen(roof.u - 0.039 * fall, roof.v + 0.186 * fall * fall, w, h);
          var ra = Math.min(1, -roof.wait * 5, Math.max(0, (1 - fall) * 6)) * readingAlpha(bead[0], bead[1], w, h);
          g.fillStyle = "rgba(227,248,255," + ra * 0.84 + ")";
          g.beginPath(); g.ellipse(bead[0], bead[1], sc * 1.3, sc * (1.7 + 3 * fall), 0.18, 0, Math.PI * 2); g.fill();
          if (fall >= 1) roof.wait = 1.4 + st.rnd() * 3.2;
        }
        var stroke = time * 1.24;
        if (Math.sin(stroke) >= 0 && Math.sin(stroke - 1.24 * dt) < 0) {
          var splash = imgToScreen(0.921, 0.799 + boatBobUv, w, h);
          addRipple(st, splash[0], splash[1], 37 * sc, 2.3, true);
        }
        var drop = st.willow;
        drop.wait -= dt;
        if (drop.wait <= 0) {
          drop.t = Math.min(1, drop.t + dt * 0.95);
          var tip = imgToScreen(0.739 - 0.080 * drop.t, 0.395 + 0.437 * drop.t * drop.t, w, h);
          g.fillStyle = "rgba(" + cRn + "," + (0.65 * readingAlpha(tip[0], tip[1], w, h)) + ")";
          g.beginPath(); g.ellipse(tip[0], tip[1], 1.6 * sc, (2 + drop.t * 2) * sc, 0, 0, Math.PI * 2); g.fill();
          if (drop.t >= 1) {
            addRipple(st, tip[0], tip[1], 43 * sc, 2.0, true);
            drop.wait = 3.5 + st.rnd() * 4.0;
            drop.t = 0;
          }
        }
      }
    } else if (p === "first-snow") {
      var cSn = dark ? "232,246,255" : "74,132,196";
      for (var sni = 0; sni < st.items.length; sni++) {
        var fl = st.items[sni];
        fl.x += (fl.vx + Math.sin(time * 1.1 + fl.ph) * 12) * dt;
        fl.y += fl.vy * dt;
        if (fl.y > h + 10) { fl.y = -8; fl.x = (fl.x + w * 0.37) % w; }
        var fm = fxEdgeMask(fl.x, fl.y, w, h);
        g.fillStyle = "rgba(" + cSn + "," + (0.64 * fm).toFixed(3) + ")";
        g.beginPath(); g.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2); g.fill();
      }
      for (var cri = 0; cri < st.extra.length; cri++) {
        var cr = st.extra[cri];
        cr.y += cr.vy * dt;
        cr.rot += cr.spin * dt;
        if (cr.y > h * 0.82) cr.y = -cr.r * 2;
        g.save(); g.translate(cr.x, cr.y); g.rotate(cr.rot);
        g.strokeStyle = "rgba(" + cSn + ",0.58)";
        g.lineWidth = 1.2;
        var crR = cr.r, crHalf = crR * 0.5, crSin = crR * 0.8660254;
        g.beginPath();
        g.moveTo(0, -crR); g.lineTo(0, crR);
        g.moveTo(-crSin, -crHalf); g.lineTo(crSin, crHalf);
        g.moveTo(-crSin, crHalf); g.lineTo(crSin, -crHalf);
        g.stroke();
        g.restore();
      }
    } else if (p === "firefly") {
      var cGw = dark ? "228,255,148" : "126,184,38";
      var cMt = dark ? "112,242,190" : "42,158,122";
      for (var ffi = 0; ffi < st.items.length; ffi++) {
        var ffl = st.items[ffi];
        ffl.x += (ffl.vx + Math.sin(time * 0.9 + ffl.ph) * 14) * dt;
        ffl.y += (ffl.vy + Math.cos(time * 0.8 + ffl.ph) * 12) * dt;
        var minX = ffl.onLeft ? 10 : w * 0.74, maxX = ffl.onLeft ? w * 0.26 : w - 10;
        if (ffl.x < minX || ffl.x > maxX) ffl.vx = -ffl.vx;
        if (ffl.y < h * 0.12 || ffl.y > h * 0.94) ffl.vy = -ffl.vy;
        var bRaw = 0.5 + 0.5 * Math.sin(time * ffl.blinkSpd + ffl.ph);
        var blink = 0.22 + 0.78 * bRaw * bRaw;
        var colF = ffl.warm ? cGw : cMt;
        drawGlowDot(g, ffl.x, ffl.y, ffl.r * 1.9, colF, blink * 0.92);
        g.fillStyle = "rgba(255,255,235," + (blink * 0.95).toFixed(3) + ")";
        g.beginPath(); g.arc(ffl.x, ffl.y, Math.max(1.8, ffl.r * 0.18), 0, Math.PI * 2); g.fill();
      }
    } else if (p === "aurora") {
      var aCols = dark ? ["56,226,198", "98,162,255", "174,136,255"] : ["24,168,148", "58,118,224", "126,88,216"];
      for (var ai = 0; ai < st.items.length; ai++) {
        var ac = st.items[ai];
        var ax = ((ac.u + Math.sin(time * 0.25 + ac.ph) * 0.04 + 1) % 1) * w;
        var baseY = h * (0.18 + Math.sin(ac.u * Math.PI * 2 + time * ac.spd) * 0.06);
        var alphaA = (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(time * ac.spd * 1.4 + ac.ph))) * (dark ? 1.1 : 0.85);
        var ag = g.createLinearGradient(ax, baseY, ax, baseY - ac.h);
        ag.addColorStop(0, "rgba(" + aCols[ac.tone] + ",0)");
        ag.addColorStop(0.35, "rgba(" + aCols[ac.tone] + "," + alphaA.toFixed(3) + ")");
        ag.addColorStop(1, "rgba(" + aCols[ac.tone] + ",0)");
        g.fillStyle = ag;
        g.fillRect(ax - ac.w * 0.5, baseY - ac.h, ac.w, ac.h);
      }
      var cSt = dark ? "238,248,255" : "76,126,204";
      for (var si2 = 0; si2 < st.extra.length; si2++) {
        var sr = st.extra[si2];
        var sa = 0.20 + 0.65 * (0.5 + 0.5 * Math.sin(time * sr.spd + sr.ph));
        g.fillStyle = "rgba(" + cSt + "," + sa.toFixed(3) + ")";
        g.beginPath(); g.arc(sr.x, sr.y, sr.r, 0, Math.PI * 2); g.fill();
      }
      var mt = st.meteor;
      if (mt) {
        if (!mt.active) {
          mt.cd -= dt;
          if (mt.cd <= 0) { mt.active = true; mt.life = 0; mt.x = w * 0.78; mt.y = h * 0.06; mt.vx = -340 * sc; mt.vy = 140 * sc; }
        } else {
          mt.life += dt; mt.x += mt.vx * dt; mt.y += mt.vy * dt;
          if (mt.life >= mt.max) { mt.active = false; mt.cd = 4.5; }
          else {
            var ma = 1 - mt.life / mt.max;
            var mg2 = g.createLinearGradient(mt.x, mt.y, mt.x - mt.vx * 0.16, mt.y - mt.vy * 0.16);
            mg2.addColorStop(0, "rgba(" + cSt + "," + (ma * 0.9).toFixed(3) + ")");
            mg2.addColorStop(1, "rgba(" + cSt + ",0)");
            g.strokeStyle = mg2; g.lineWidth = 1.8;
            g.beginPath(); g.moveTo(mt.x, mt.y); g.lineTo(mt.x - mt.vx * 0.16, mt.y - mt.vy * 0.16); g.stroke();
          }
        }
      }
    } else if (p === "halloween") {
      var cBat = dark ? "148,124,202" : "58,42,88";
      var cOr = dark ? "252,166,64" : "224,122,28";
      var cPu = dark ? "168,128,252" : "106,68,176";
      // 南瓜灯幽火呼吸晕（复用离屏光晕精灵）
      var hp = 0.5 + 0.5 * Math.sin(time * 2.8);
      drawGlowDot(g, w * 0.89, h * 0.88, (48 + hp * 20) * sc, cOr, 0.28 + hp * 0.24);
      for (var hbi = 0; hbi < st.items.length; hbi++) {
        var b2 = st.items[hbi];
        b2.ang += b2.spd * dt;
        var bx = b2.cx + Math.cos(b2.ang) * b2.rx;
        var by = b2.cy + Math.sin(b2.ang) * b2.ry;
        var fl2 = Math.sin(time * b2.flap + b2.ph) * 0.55;
        g.save(); g.translate(bx, by);
        g.fillStyle = "rgba(" + cBat + ",0.78)";
        var s = b2.s;
        g.beginPath();
        g.moveTo(0, -s * 0.18);
        g.quadraticCurveTo(-s * 0.55, -s * (0.65 + fl2), -s, -s * (0.10 - fl2 * 0.4));
        g.quadraticCurveTo(-s * 0.4, s * 0.18, 0, s * 0.24);
        g.quadraticCurveTo(s * 0.4, s * 0.18, s, -s * (0.10 - fl2 * 0.4));
        g.quadraticCurveTo(s * 0.55, -s * (0.65 + fl2), 0, -s * 0.18);
        g.closePath(); g.fill(); g.restore();
      }
      for (var emi = 0; emi < st.extra.length; emi++) {
        var e2 = st.extra[emi];
        e2.y += e2.vy * dt;
        if (e2.y < h * 0.45) e2.y = h * 0.98;
        var ea = 0.28 + 0.42 * (0.5 + 0.5 * Math.sin(time * 2.5 + e2.ph));
        g.fillStyle = "rgba(" + (e2.orange ? cOr : cPu) + "," + ea.toFixed(3) + ")";
        g.beginPath(); g.arc(e2.x + Math.sin(time * 1.4 + e2.ph) * 6, e2.y, e2.r, 0, Math.PI * 2); g.fill();
      }
    } else if (p === "matrix") {
      var cM = dark ? "46,224,112" : "18,126,60";
      var cMH = dark ? "208,255,226" : "10,82,38";
      g.font = '600 ' + Math.max(10, Math.round(12 * sc)) + 'px "Cascadia Code", Consolas, monospace';
      g.textAlign = "center";
      g.textBaseline = "middle";
      var cellH = 16 * sc;
      for (var mci = 0; mci < st.items.length; mci++) {
        var colM = st.items[mci];
        colM.y += colM.vy * dt;
        colM.mutate -= dt;
        if (colM.mutate <= 0) {
          colM.mutate = 0.14;
          var idx = Math.floor((time * 13 + mci * 7) % colM.chars.length);
          colM.chars[idx] = colM.glyphs[Math.floor((time * 31 + mci * 11 + idx * 5) % colM.glyphs.length)];
        }
        if (colM.y - colM.len * cellH > h + 20) colM.y = -12;
        for (var r2 = 0; r2 < colM.len; r2++) {
          var cy = colM.y - r2 * cellH;
          if (cy < 14 || cy > h - 14) continue;
          var isHead = r2 === 0;
          var ca = isHead ? 0.92 : Math.max(0.08, (1 - r2 / colM.len) * 0.62);
          g.fillStyle = "rgba(" + (isHead ? cMH : cM) + "," + ca.toFixed(3) + ")";
          g.fillText(colM.chars[r2], colM.x, cy);
        }
      }
    } else if (p === "cyberpunk") {
      for (var cpi = 0; cpi < st.items.length; cpi++) {
        var tr = st.items[cpi];
        tr.x += tr.vx * dt;
        tr.y += tr.vy * dt;
        if (tr.vx > 0 && tr.x - tr.len > w + 30) { tr.x = -30; tr.y = h * (0.12 + (cpi % 4) * 0.08); }
        else if (tr.vx < 0 && tr.x + tr.len < -30) { tr.x = w + 30; tr.y = h * (0.14 + (cpi % 4) * 0.08); }
        var xTail = tr.x - (tr.vx > 0 ? tr.len : -tr.len);
        var yTail = tr.y - (tr.vy / Math.max(1, Math.abs(tr.vx))) * tr.len;
        var tg2 = g.createLinearGradient(xTail, yTail, tr.x, tr.y);
        tg2.addColorStop(0, "rgba(" + tr.col + ",0)");
        tg2.addColorStop(0.75, "rgba(" + tr.col + ",0.58)");
        tg2.addColorStop(1, "rgba(" + tr.col + ",0.96)");
        g.strokeStyle = tg2;
        g.lineWidth = Math.max(1.5, 2.2 * sc);
        g.beginPath(); g.moveTo(xTail, yTail); g.lineTo(tr.x, tr.y); g.stroke();
        g.fillStyle = "rgba(" + tr.col + ",0.95)";
        g.beginPath(); g.arc(tr.x, tr.y, 2.4 * sc, 0, Math.PI * 2); g.fill();
      }
      // 侧边霓虹竖牌微呼吸晕
      var cPulse = 0.20 + 0.25 * (0.5 + 0.5 * Math.sin(time * 3.1));
      g.fillStyle = "rgba(" + (dark ? "0,240,255" : "0,148,186") + "," + cPulse.toFixed(3) + ")";
      g.fillRect(w * 0.910, h * 0.555, 8 * sc, 64 * sc);
      g.fillStyle = "rgba(" + (dark ? "252,238,10" : "206,148,0") + "," + cPulse.toFixed(3) + ")";
      g.fillRect(w * 0.080, h * 0.595, 8 * sc, 56 * sc);
    } else if (p === "plum-snow") {
      var cSnowF = dark ? "208,224,240" : "255,255,255";
      var cSnowM = dark ? "226,238,248" : "250,253,255";
      var cPlum = dark ? "214,96,112" : "188,52,72";
      var fBuf = st.snowBufFar, mBuf = st.snowBufMid;
      var fCnt = 0, mCnt = 0;
      for (var psi = 0; psi < st.items.length; psi++) {
        var snp = st.items[psi];
        snp.x += (snp.vx + Math.sin(time * (0.9 + snp.tier * 0.35) + snp.ph) * (8 + snp.tier * 5)) * dt * sc;
        snp.y += snp.vy * dt * sc;
        if (snp.y > h + 16 || snp.x < -18) {
          snp.y = -10;
          snp.x = st.rnd() * (w + h * 0.18);
        }
        var sra = readingAlpha(snp.x, snp.y, w, h);
        if (snp.tier === 0 && fCnt + 3 <= fBuf.length) {
          if (sra > 0.14) { fBuf[fCnt] = snp.x; fBuf[fCnt + 1] = snp.y; fBuf[fCnt + 2] = snp.r; fCnt += 3; }
        } else if (snp.tier === 1 && mCnt + 3 <= mBuf.length) {
          if (sra > 0.12) { mBuf[mCnt] = snp.x; mBuf[mCnt + 1] = snp.y; mBuf[mCnt + 2] = snp.r; mCnt += 3; }
        } else if (snp.tier === 2) {
          drawGlowDot(g, snp.x, snp.y, snp.r * 2.1, cSnowM, (dark ? 0.24 : 0.34) * sra);
        }
      }
      if (fCnt) {
        g.fillStyle = "rgba(" + cSnowF + "," + (dark ? "0.42" : "0.62") + ")";
        g.beginPath();
        for (var fi0 = 0; fi0 < fCnt; fi0 += 3) {
          g.moveTo(fBuf[fi0] + fBuf[fi0 + 2], fBuf[fi0 + 1]);
          g.arc(fBuf[fi0], fBuf[fi0 + 1], fBuf[fi0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
      if (mCnt) {
        g.fillStyle = "rgba(" + cSnowM + "," + (dark ? "0.58" : "0.80") + ")";
        g.beginPath();
        for (var mi0 = 0; mi0 < mCnt; mi0 += 3) {
          g.moveTo(mBuf[mi0] + mBuf[mi0 + 2], mBuf[mi0 + 1]);
          g.arc(mBuf[mi0], mBuf[mi0 + 1], mBuf[mi0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
      // 4 片绛红梅瓣从右梅枝疏落飘飞
      for (var mpi = 0; mpi < st.extra.length; mpi++) {
        var mp2 = st.extra[mpi];
        mp2.age += dt;
        mp2.x += (mp2.vx + Math.sin(time * 1.15 + mp2.ph) * 14) * sc * dt;
        mp2.y += mp2.vy * sc * dt;
        mp2.rot += mp2.spin * dt;
        mp2.flip += mp2.flipSpd * dt;
        if (mp2.y > h + 20 || mp2.x < -24) {
          mp2.age = 0;
          mp2.x = w * (0.78 + st.rnd() * 0.21);
          mp2.y = h * (0.02 + st.rnd() * 0.36);
        }
        var mpa = readingAlpha(mp2.x, mp2.y, w, h) * Math.min(1, mp2.age * 1.6);
        g.save();
        g.translate(mp2.x, mp2.y);
        g.rotate(mp2.rot);
        g.scale(1, Math.max(0.32, Math.abs(Math.cos(mp2.flip))));
        g.fillStyle = "rgba(" + cPlum + "," + ((dark ? 0.68 : 0.78) * mpa).toFixed(3) + ")";
        var pr = mp2.r;
        g.beginPath();
        g.ellipse(0, 0, pr * 0.95, pr * 0.68, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      // 积雪先整团滑出枝杈，再散成错落的小雪粒。
      var shed = st.snowShed;
      shed.wait -= dt;
      if (shed.wait <= 0) {
        for (var si = 0; si < 9; si++) {
          var fallS = Math.min(1, Math.max(0, (-shed.wait - si * 0.034) / 1.55));
          if (!fallS || fallS >= 1) continue;
          var su = shed.u - (0.043 + 0.016 * Math.sin(si * 4)) * fallS;
          var sv = shed.v + (0.215 + 0.055 * Math.cos(si * 2)) * fallS * fallS;
          var speck = imgToScreen(su, sv, w, h);
          var snowAlpha = Math.min(1, 8 * fallS, 2 - 2 * fallS) * readingAlpha(speck[0], speck[1], w, h);
          g.fillStyle = "rgba(246,251,255," + snowAlpha * (dark ? 0.65 : 0.91) + ")";
          g.beginPath(); g.arc(speck[0], speck[1], (1.8 + si % 3) * sc, 0, Math.PI * 2); g.fill();
        }
        if (shed.wait < -1.9) {
          shed.wait = 7 + st.rnd() * 7;
          shed.u = shed.u > 0.82 ? 0.811 : 0.829;
          shed.v = shed.u > 0.82 ? 0.222 : 0.505;
        }
      }
      // 融水从溪岸滴入未结冰的窄水道，落点与水纹使用相同的画面坐标。
      if (st.drip) {
        st.drip.cd -= dt;
        if (st.drip.cd <= 0) {
          var dripT = Math.min(1, -st.drip.cd / 0.62);
          var dp = imgToScreen(st.drip.u, st.drip.v - 0.061 * (1 - dripT * dripT), w, h);
          g.fillStyle = "rgba(" + (dark ? "204,235,255," : "111,159,189,") + 0.78 * readingAlpha(dp[0], dp[1], w, h) + ")";
          g.beginPath(); g.ellipse(dp[0], dp[1], 1.65 * sc, (2.0 + 1.65 * dripT) * sc, 0, 0, Math.PI * 2); g.fill();
          if (dripT >= 1) {
            addRipple(st, dp[0], dp[1], (20 + st.rnd() * 12) * sc, 2.2);
            st.drip.cd = 2.1 + st.rnd() * 1.6;
            st.drip.u = 0.261 + st.rnd() * 0.070;
          }
        }
      }
    } else if (p === "celadon-tea") {
      var teaPt = hasArt ? imgToScreen(st.teaCenter[0], st.teaCenter[1], w, h) : [w * st.teaCenter[0], h * st.teaCenter[1]];
      var canPt = hasArt ? imgToScreen(st.candlePos[0], st.candlePos[1], w, h) : [w * st.candlePos[0], h * st.candlePos[1]];
      var cSmoke = dark ? "182,212,214" : "248,250,246";
      var cCandle = dark ? "255,198,118" : "246,184,96";
      var cDustT = dark ? "202,220,214" : "152,164,152";
      // 暖烛微呼吸晕（严格对位烛焰中心，幅度极克制）
      var cFlk = 0.5 + 0.5 * Math.sin(time * 2.4) * Math.cos(time * 1.3 + 0.7);
      drawGlowDot(g, canPt[0], canPt[1], (34 + cFlk * 10) * sc, cCandle, (dark ? 0.30 : 0.15) + cFlk * (dark ? 0.12 : 0.06));
      // 4 团柔雾沿杯口螺旋袅袅升散
      var teaMist = ensureFxMistSprite(cSmoke);
      if (teaMist) {
        for (var tpi = 0; tpi < st.extra.length; tpi++) {
          var pf = st.extra[tpi];
          pf.life += pf.spd * dt;
          if (pf.life >= 1) pf.life -= 1;
          var env = Math.sin(pf.life * Math.PI);
          var pxT = teaPt[0] + pf.ox + Math.sin(time * 0.75 + pf.ph + pf.life * 3.2) * pf.sway * (0.4 + pf.life);
          var pyT = teaPt[1] - (10 + pf.life * 145) * sc;
          var pSzT = pf.sz * (0.65 + pf.life * 0.95);
          var pAlT = env * (dark ? 0.16 : 0.24) * (0.45 + 0.55 * readingAlpha(pxT, pyT, w, h));
          g.save();
          g.globalAlpha = pAlT;
          g.drawImage(teaMist, pxT - pSzT * 0.5, pyT - pSzT * 0.32, pSzT, pSzT * 0.64);
          g.restore();
        }
      }
      // 3 缕细丝茶烟（轻灵贝塞尔曲线，不遮挡中区正文）
      g.lineCap = "round";
      var dBufT = st.dustBuf, dCntT = 0;
      for (var ti = 0; ti < st.items.length; ti++) {
        var itT = st.items[ti];
        if (itT.kind === "wisp") {
          var wBaseX = teaPt[0] + (itT.idx - 1) * 11 * sc;
          var wBaseY = teaPt[1] - 4 * sc;
          var s1 = Math.sin(time * 0.92 + itT.ph) * itT.amp;
          var s2 = Math.cos(time * 0.74 + itT.ph * 1.3) * itT.amp * 1.35;
          var wAl = (dark ? 0.18 : 0.26) * (0.72 + 0.28 * Math.sin(time * 0.6 + itT.ph));
          g.strokeStyle = "rgba(" + cSmoke + "," + wAl.toFixed(3) + ")";
          g.lineWidth = (2.8 - itT.idx * 0.5) * sc;
          g.beginPath();
          g.moveTo(wBaseX, wBaseY);
          g.bezierCurveTo(
            wBaseX + s1, wBaseY - itT.hLen * 0.34,
            wBaseX - s2, wBaseY - itT.hLen * 0.68,
            wBaseX + s1 * 0.65, wBaseY - itT.hLen
          );
          g.stroke();
        } else {
          itT.x += (itT.vx + Math.sin(time * 0.7 + itT.ph) * 4) * dt;
          itT.y += itT.vy * dt;
          if (itT.y < 14) itT.y = h - 18;
          if (readingAlpha(itT.x, itT.y, w, h) > 0.16 && dCntT + 3 <= dBufT.length) {
            dBufT[dCntT] = itT.x; dBufT[dCntT + 1] = itT.y; dBufT[dCntT + 2] = itT.r; dCntT += 3;
          }
        }
      }
      if (dCntT) {
        g.fillStyle = "rgba(" + cDustT + "," + (dark ? "0.28" : "0.24") + ")";
        g.beginPath();
        for (var di0 = 0; di0 < dCntT; di0 += 3) {
          g.moveTo(dBufT[di0] + dBufT[di0 + 2], dBufT[di0 + 1]);
          g.arc(dBufT[di0], dBufT[di0 + 1], dBufT[di0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
    } else if (p === "orchid-pavilion") {
      var cOrch = dark ? "230,224,158" : "224,206,112";
      var cFlfO = dark ? "184,218,196" : "238,246,232";
      var cGltO = dark ? "196,232,226" : "255,252,238";
      var oCov = st.cover;
      // 曲水微光 5 处轻闪烁
      for (var og = 0; og < st.glints.length; og++) {
        var gpO = st.glints[og];
        var sptO = hasArt ? imgToScreen(gpO[0], gpO[1], w, h) : [w * gpO[0], h * gpO[1]];
        var gPul = 0.5 + 0.5 * Math.sin(time * 1.9 + gpO[2]);
        drawGlowDot(g, sptO[0], sptO[1], (12 + gPul * 8) * sc, cGltO, (dark ? 0.18 : 0.24) * gPul);
      }
      var fBufO = st.fluffBuf, fCntO = 0;
      for (var oi = 0; oi < st.items.length; oi++) {
        var oit = st.items[oi];
        if (oit.kind === "orchid") {
          oit.age += dt;
          if (oit.afloat > 0) {
            oit.afloat += dt;
            oit.x -= 11 * sc * dt;
            oit.y += 7 * sc * dt;
            oit.rot += 0.22 * dt;
          } else {
            oit.x += (oit.vx + Math.sin(time * 1.05 + oit.ph) * 10) * sc * dt;
            oit.y += oit.vy * sc * dt;
            oit.rot += oit.spin * dt;
            oit.flip += oit.flipSpd * dt;
            var ou = oCov ? (oCov.ox + oit.x * oCov.sx / w) : (oit.x / Math.max(1, w));
            var ov = oCov ? (oCov.oy + oit.y * oCov.sy / h) : (oit.y / Math.max(1, h));
            if (ou > 0.28 && ou < 0.72 && ov >= 0.74 && ov <= 0.94) {
              oit.afloat = dt;
              addRipple(st, oit.x, oit.y, 20 * sc, 2.0);
            }
          }
          if (oit.y > h + 22 || oit.x < -22 || oit.afloat >= 2.8) {
            oit.age = 0;
            oit.afloat = 0;
            oit.x = w * (0.70 + st.rnd() * 0.26);
            oit.y = h * (0.28 + st.rnd() * 0.36);
          }
          var oa = readingAlpha(oit.x, oit.y, w, h) * Math.min(1, oit.age * 1.6, 2.8 - oit.afloat);
          g.save();
          g.translate(oit.x, oit.y);
          if (oit.afloat) g.scale(1, 0.42);
          g.rotate(oit.rot);
          if (!oit.afloat) g.scale(1, Math.max(0.35, Math.abs(Math.cos(oit.flip))));
          g.fillStyle = "rgba(" + cOrch + "," + ((dark ? 0.66 : 0.80) * oa).toFixed(3) + ")";
          var or2 = oit.r;
          g.beginPath();
          g.moveTo(0, -or2);
          g.quadraticCurveTo(or2 * 0.68, 0, 0, or2);
          g.quadraticCurveTo(-or2 * 0.68, 0, 0, -or2);
          g.fill();
          g.restore();
        } else {
          oit.x += (oit.vx + Math.sin(time * 0.85 + oit.ph) * 8) * dt * sc;
          oit.y += (oit.vy + Math.cos(time * 0.65 + oit.ph) * 4) * dt * sc;
          if (oit.x < -14) { oit.x = w + 10; oit.y = h * (0.14 + st.rnd() * 0.76); }
          if (readingAlpha(oit.x, oit.y, w, h) > 0.16 && fCntO + 3 <= fBufO.length) {
            fBufO[fCntO] = oit.x; fBufO[fCntO + 1] = oit.y; fBufO[fCntO + 2] = oit.r; fCntO += 3;
          }
        }
      }
      if (fCntO) {
        g.fillStyle = "rgba(" + cFlfO + "," + (dark ? "0.30" : "0.42") + ")";
        g.beginPath();
        for (var oi0 = 0; oi0 < fCntO; oi0 += 3) {
          g.moveTo(fBufO[oi0] + fBufO[oi0 + 2], fBufO[oi0 + 1]);
          g.arc(fBufO[oi0], fBufO[oi0 + 1], fBufO[oi0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
      // 2 只工笔轻蝶在右下春兰花丛 (0.84, 0.64) 附近振翅漫游
      var natSheetO = hasArt ? ensureSpriteSheet("nature") : null;
      for (var bfi = 0; bfi < st.butterflies.length; bfi++) {
        var bf = st.butterflies[bfi];
        // 两圈后回落到兰丛，合翅短停。用缓入缓出衔接，落点和出发点相同。
        var bCycle = (time * Math.abs(bf.spd) + bf.ph) % 14;
        var bProgress = Math.min(1, bCycle / 12.4);
        var bFlying = Math.min(1, bProgress * 12, (1 - bProgress) * 12);
        var bang = Math.sign(bf.spd) * Math.PI * 4 * (bProgress - 0.5 * Math.sin(Math.PI * 2 * bProgress) / Math.PI);
        var bu = bf.cu + Math.cos(bang) * bf.ru;
        var bv = bf.cv + Math.sin(bang * 1.5) * bf.rv;
        var bpt = hasArt ? imgToScreen(bu, bv, w, h) : [w * bu, h * bv];
        var flapO = 0.34 + (0.09 + bFlying * 0.57) * Math.abs(Math.sin(time * 6.2 + bf.ph));
        var bRot = Math.atan2(Math.cos(bang * 1.5) * bf.rv * 1.5 * bf.spd, -Math.sin(bang) * bf.ru * bf.spd) * 0.28;
        g.save();
        g.translate(bpt[0], bpt[1]);
        g.rotate(bRot);
        g.scale(flapO, 1);
        if (natSheetO) {
          g.globalAlpha = (dark ? 0.72 : 0.84) * readingAlpha(bpt[0], bpt[1], w, h);
          g.drawImage(natSheetO, bf.col * 128, 128, 128, 128, -bf.sz * 0.5, -bf.sz * 0.5, bf.sz, bf.sz);
        } else {
          g.fillStyle = "rgba(" + cOrch + ",0.72)";
          g.beginPath();
          g.ellipse(-bf.sz * 0.16, 0, bf.sz * 0.22, bf.sz * 0.15, -0.3, 0, Math.PI * 2);
          g.ellipse(bf.sz * 0.16, 0, bf.sz * 0.22, bf.sz * 0.15, 0.3, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      // 曲水自然轻涟漪保底（确保任意窗口裁切下水波不间断）
      st.rippleTimer -= dt;
      if (st.rippleTimer <= 0) {
        st.rippleTimer = 2.6 + st.rnd() * 1.8;
        var ruO = 0.36 + st.rnd() * 0.30;
        var rvO = 0.80 + st.rnd() * 0.14;
        var rpO = hasArt ? imgToScreen(ruO, rvO, w, h) : [w * ruO, h * rvO];
        addRipple(st, rpO[0], rpO[1], (18 + st.rnd() * 10) * sc, 2.1);
      }
    } else if (p === "autumn-egret") {
      var mapleArt = hasArt ? ensureSpriteSheet("autumn") : null;
      var mCols = dark
        ? ["226,118,86", "218,158,92", "194,104,78"]
        : ["204,82,52", "214,132,58", "178,74,56"];
      var cFlfA = dark ? "226,216,196" : "248,242,226";
      var cGltA = dark ? "236,204,158" : "255,248,228";
      var aCov = st.cover;
      for (var ag = 0; ag < st.glints.length; ag++) {
        var gpA = st.glints[ag];
        var sptA = hasArt ? imgToScreen(gpA[0], gpA[1], w, h) : [w * gpA[0], h * gpA[1]];
        var gPulA = 0.5 + 0.5 * Math.sin(time * 1.6 + gpA[2]);
        drawGlowDot(g, sptA[0], sptA[1], (14 + gPulA * 8) * sc, cGltA, (dark ? 0.16 : 0.20) * gPulA);
      }
      var fBufA = st.fluffBuf, fCntA = 0;
      for (var ai2 = 0; ai2 < st.items.length; ai2++) {
        var ait = st.items[ai2];
        if (ait.kind === "maple") {
          ait.age += dt;
          if (ait.afloat > 0) {
            ait.afloat += dt;
            ait.x -= 8 * sc * dt;
            ait.y += 2.5 * sc * dt;
            ait.rot += 0.18 * dt;
          } else {
            ait.x += (ait.vx + Math.sin(time * 1.0 + ait.ph) * 15) * sc * dt;
            ait.y += ait.vy * (0.85 + 0.25 * Math.sin(ait.flip)) * sc * dt;
            ait.rot += ait.spin * dt;
            ait.flip += ait.flipSpd * dt;
            var au = aCov ? (aCov.ox + ait.x * aCov.sx / w) : (ait.x / Math.max(1, w));
            var av = aCov ? (aCov.oy + ait.y * aCov.sy / h) : (ait.y / Math.max(1, h));
            if (av >= 0.76 + 0.04 * ait.tone && av <= 0.94 && (au < 0.74 || au > 0.93)) {
              ait.afloat = dt;
              addRipple(st, ait.x, ait.y, 24 * sc, 2.2);
            }
          }
          if (ait.y > h + 24 || ait.x < -28 || ait.afloat >= 3.2) {
            ait.age = 0;
            ait.afloat = 0;
            var spawnU = 0.76 + st.rnd() * 0.21;
            var spawnV = 0.06 + st.rnd() * 0.24;
            var spA = hasArt ? imgToScreen(spawnU, spawnV, w, h) : [w * spawnU, h * spawnV];
            ait.x = spA[0];
            ait.y = spA[1];
          }
          var aa = readingAlpha(ait.x, ait.y, w, h) * Math.min(1, ait.age * 1.5, 3.2 - ait.afloat);
          g.save();
          g.translate(ait.x, ait.y);
          if (ait.afloat) g.scale(1, 0.38);
          g.rotate(ait.rot);
          if (!ait.afloat) g.scale(1, Math.max(0.32, Math.abs(Math.cos(ait.flip))));
          var mr = ait.r;
          if (mapleArt) {
            g.globalAlpha = (dark ? 0.82 : 0.94) * aa;
            g.drawImage(mapleArt, ait.tone * 72, 0, 72, 72, -1.4 * mr, -1.4 * mr, 2.8 * mr, 2.8 * mr);
          } else {
            g.fillStyle = "rgba(" + mCols[ait.tone] + "," + ((dark ? 0.72 : 0.80) * aa).toFixed(3) + ")";
            g.beginPath();
            g.moveTo(0, -mr);
            g.lineTo(mr * 0.26, -mr * 0.35);
            g.lineTo(mr * 0.92, -mr * 0.30);
            g.lineTo(mr * 0.42, mr * 0.14);
            g.lineTo(mr * 0.62, mr * 0.82);
            g.lineTo(0, mr * 0.42);
            g.lineTo(-mr * 0.62, mr * 0.82);
            g.lineTo(-mr * 0.42, mr * 0.14);
            g.lineTo(-mr * 0.92, -mr * 0.30);
            g.lineTo(-mr * 0.26, -mr * 0.35);
            g.closePath();
            g.fill();
          }
          g.restore();
        } else {
          ait.x += (ait.vx + Math.sin(time * 0.8 + ait.ph) * 7) * sc * dt;
          ait.y += (ait.vy + Math.cos(time * 0.7 + ait.ph) * 4) * sc * dt;
          if (ait.x < -16 || ait.x > w + 16 || ait.y < h * 0.25) {
            ait.x = (ai2 % 2 === 0) ? w * (0.02 + st.rnd() * 0.18) : w * (0.84 + st.rnd() * 0.14);
            ait.y = h * (0.64 + st.rnd() * 0.28);
          }
          if (readingAlpha(ait.x, ait.y, w, h) > 0.14 && fCntA + 3 <= fBufA.length) {
            fBufA[fCntA] = ait.x; fBufA[fCntA + 1] = ait.y; fBufA[fCntA + 2] = ait.r; fCntA += 3;
          }
        }
      }
      if (fCntA) {
        g.fillStyle = "rgba(" + cFlfA + "," + (dark ? "0.34" : "0.52") + ")";
        g.beginPath();
        for (var ai0 = 0; ai0 < fCntA; ai0 += 3) {
          g.moveTo(fBufA[ai0] + fBufA[ai0 + 2], fBufA[ai0 + 1]);
          g.arc(fBufA[ai0], fBufA[ai0 + 1], fBufA[ai0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
      st.rippleTimer -= dt;
      if (st.rippleTimer <= 0) {
        st.rippleTimer = 2.8 + st.rnd() * 1.8;
        var ruA = 0.16 + st.rnd() * 0.52;
        var rvA = 0.78 + st.rnd() * 0.15;
        var rpA = hasArt ? imgToScreen(ruA, rvA, w, h) : [w * ruA, h * rvA];
        addRipple(st, rpA[0], rpA[1], (22 + st.rnd() * 12) * sc, 2.3);
      }
    } else if (p === "pine-moon") {
      var mPt = hasArt ? imgToScreen(st.moonPos[0], st.moonPos[1], w, h) : [w * st.moonPos[0], h * st.moonPos[1]];
      var rPt = hasArt ? imgToScreen(st.reflectPos[0], st.reflectPos[1], w, h) : [w * st.reflectPos[0], h * st.reflectPos[1]];
      var cMoon = dark ? "216,236,248" : "255,252,238";
      var cPine = dark ? "132,196,174" : "58,112,96";
      var cDustP = dark ? "184,218,224" : "144,174,172";
      // 淡月柔和清辉（绝不刺眼，仅微弱呼吸）
      var mPul = 0.5 + 0.5 * Math.sin(time * 0.9);
      drawGlowDot(g, mPt[0], mPt[1], (52 + mPul * 12) * sc, cMoon, (dark ? 0.24 : 0.16) + mPul * 0.06);
      // 3 层山腰慢漂薄岚
      var pmMist = ensureFxMistSprite(dark ? "132,174,192" : "234,242,240");
      if (pmMist) {
        for (var pmi = 0; pmi < st.extra.length; pmi++) {
          var ml2 = st.extra[pmi];
          ml2.u += ml2.vx * dt;
          if (ml2.u > 0.96) ml2.u = -0.10;
          var mpS = hasArt ? imgToScreen(ml2.u, ml2.v, w, h) : [w * ml2.u, h * ml2.v];
          var mAl = (dark ? 0.14 : 0.22) * (0.72 + 0.28 * Math.sin(time * 0.45 + ml2.ph)) * (0.35 + 0.65 * readingAlpha(mpS[0], mpS[1], w, h));
          g.save();
          g.globalAlpha = mAl;
          g.drawImage(pmMist, mpS[0] - ml2.mw * 0.5, mpS[1] - ml2.mh * 0.5, ml2.mw, ml2.mh);
          g.restore();
        }
      }
      // 水中月影 4 处碎银轻晃
      for (var rg = 0; rg < 4; rg++) {
        var gxP = rPt[0] + Math.sin(time * (1.2 + rg * 0.25) + rg * 1.7) * (8 + rg * 5) * sc;
        var gyP = rPt[1] + (rg - 1.5) * 9 * sc;
        var gAlP = (dark ? 0.24 : 0.20) * (0.55 + 0.45 * Math.sin(time * 2.1 + rg * 1.4));
        g.strokeStyle = "rgba(" + cMoon + "," + gAlP.toFixed(3) + ")";
        g.lineWidth = Math.max(1.0, (1.6 - rg * 0.2) * sc);
        g.beginPath();
        var hwP = (14 - rg * 2.2) * sc;
        g.moveTo(gxP - hwP, gyP);
        g.lineTo(gxP + hwP, gyP);
        g.stroke();
      }
      // 6 枚松针随风斜掠 + 8 粒边缘微尘合批
      var dBufP = st.dustBuf, dCntP = 0;
      g.lineCap = "round";
      for (var pni = 0; pni < st.items.length; pni++) {
        var pit = st.items[pni];
        if (pit.kind === "needle") {
          pit.x += (pit.vx + Math.sin(time * 1.1 + pit.ph) * 9) * sc * dt;
          pit.y += pit.vy * sc * dt;
          pit.rot += pit.spin * dt;
          if (pit.y > h + 20 || pit.x < -20) {
            var suP = 0.66 + st.rnd() * 0.28;
            var svP = 0.18 + st.rnd() * 0.28;
            var spP = hasArt ? imgToScreen(suP, svP, w, h) : [w * suP, h * svP];
            pit.x = spP[0];
            pit.y = spP[1];
          }
          var pna = readingAlpha(pit.x, pit.y, w, h);
          g.save();
          g.translate(pit.x, pit.y);
          g.rotate(pit.rot);
          g.strokeStyle = "rgba(" + cPine + "," + ((dark ? 0.56 : 0.66) * pna).toFixed(3) + ")";
          g.lineWidth = Math.max(1.0, 1.3 * sc);
          g.beginPath();
          g.moveTo(-pit.len * 0.5, 0);
          g.lineTo(pit.len * 0.5, 0);
          g.stroke();
          g.restore();
        } else {
          pit.x += (pit.vx + Math.sin(time * 0.7 + pit.ph) * 4) * dt;
          pit.y += pit.vy * dt;
          if (pit.y < 14) pit.y = h - 18;
          if (readingAlpha(pit.x, pit.y, w, h) > 0.16 && dCntP + 3 <= dBufP.length) {
            dBufP[dCntP] = pit.x; dBufP[dCntP + 1] = pit.y; dBufP[dCntP + 2] = pit.r; dCntP += 3;
          }
        }
      }
      if (dCntP) {
        g.fillStyle = "rgba(" + cDustP + "," + (dark ? "0.28" : "0.24") + ")";
        g.beginPath();
        for (var pi0 = 0; pi0 < dCntP; pi0 += 3) {
          g.moveTo(dBufP[pi0] + dBufP[pi0 + 2], dBufP[pi0 + 1]);
          g.arc(dBufP[pi0], dBufP[pi0 + 1], dBufP[pi0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
    } else if (p === "suzhou-garden") {
      var lPt = hasArt ? imgToScreen(st.lanternPos[0], st.lanternPos[1], w, h) : [w * st.lanternPos[0], h * st.lanternPos[1]];
      var cLan = dark ? "255,212,134" : "248,204,116";
      var cCrab1 = dark ? "244,186,192" : "222,154,158";
      var cCrab2 = dark ? "252,226,228" : "244,202,204";
      var cGltS = dark ? "196,232,228" : "255,252,240";
      var cDustS = dark ? "204,224,218" : "152,172,164";
      var cBirdS = dark ? "174,198,214" : "96,112,122";
      var sCov = st.cover;
      // 水榭单盏鹅黄暖灯柔光呼吸（精确居中于 (0.662, 0.491)，夜晚格外温润）
      var lPul = 0.5 + 0.5 * Math.sin(time * 1.85);
      drawGlowDot(g, lPt[0], lPt[1], (34 + lPul * 10) * sc, cLan, (dark ? 0.34 : 0.16) + lPul * (dark ? 0.14 : 0.06));
      // 澄池 5 处细腻碎光轻闪
      for (var sg = 0; sg < st.glints.length; sg++) {
        var gpS = st.glints[sg];
        var sptS = hasArt ? imgToScreen(gpS[0], gpS[1], w, h) : [w * gpS[0], h * gpS[1]];
        var gPulS = 0.5 + 0.5 * Math.sin(time * 1.7 + gpS[2]);
        drawGlowDot(g, sptS[0], sptS[1], (12 + gPulS * 7) * sc, cGltS, (dark ? 0.17 : 0.22) * gPulS);
      }
      // 西府海棠落瓣（触开阔澄池起涟漪并顺波轻漂）+ 穿廊日光微尘合批
      var dBufS = st.dustBuf, dCntS = 0;
      for (var si2 = 0; si2 < st.items.length; si2++) {
        var sit = st.items[si2];
        if (sit.kind === "crab") {
          sit.age += dt;
          if (sit.afloat > 0) {
            sit.afloat += dt;
            sit.x += 7 * sc * dt;
            sit.y += 2.2 * sc * dt;
            sit.rot += 0.20 * dt;
          } else {
            sit.x += (sit.vx + Math.sin(time * 1.15 + sit.ph) * 11) * sc * dt;
            sit.y += sit.vy * (0.88 + 0.22 * Math.sin(sit.flip)) * sc * dt;
            sit.rot += sit.spin * dt;
            sit.flip += sit.flipSpd * dt;
            var su = sCov ? (sCov.ox + sit.x * sCov.sx / w) : (sit.x / Math.max(1, w));
            var sv = sCov ? (sCov.oy + sit.y * sCov.sy / h) : (sit.y / Math.max(1, h));
            if (su >= 0.40 && su <= 0.66 && sv >= 0.785 + 0.03 * sit.tone && sv <= 0.955) {
              sit.afloat = dt;
              addRipple(st, sit.x, sit.y, 21 * sc, 2.1);
            }
          }
          if (sit.y > h + 20 || sit.x > w + 24 || sit.x < -24 || sit.afloat >= 3.0) {
            sit.age = 0;
            sit.afloat = 0;
            var spawnSu = 0.245 + st.rnd() * 0.130;
            var spawnSv = 0.385 + st.rnd() * 0.215;
            var spS = hasArt ? imgToScreen(spawnSu, spawnSv, w, h) : [w * spawnSu, h * spawnSv];
            sit.x = spS[0];
            sit.y = spS[1];
          }
          var saS = readingAlpha(sit.x, sit.y, w, h) * Math.min(1, sit.age * 1.6, 3.0 - sit.afloat);
          g.save();
          g.translate(sit.x, sit.y);
          if (sit.afloat) g.scale(1, 0.40);
          g.rotate(sit.rot);
          if (!sit.afloat) g.scale(1, Math.max(0.32, Math.abs(Math.cos(sit.flip))));
          g.fillStyle = "rgba(" + (sit.tone ? cCrab2 : cCrab1) + "," + ((dark ? 0.68 : 0.80) * saS).toFixed(3) + ")";
          var cr2 = sit.r;
          g.beginPath();
          g.ellipse(0, 0, cr2 * 0.92, cr2 * 0.66, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        } else {
          sit.x += (sit.vx + Math.sin(time * 0.75 + sit.ph) * 5) * dt;
          sit.y += sit.vy * dt;
          if (sit.y < 14) sit.y = h * 0.82;
          if (readingAlpha(sit.x, sit.y, w, h) > 0.16 && dCntS + 3 <= dBufS.length) {
            dBufS[dCntS] = sit.x; dBufS[dCntS + 1] = sit.y; dBufS[dCntS + 2] = sit.r; dCntS += 3;
          }
        }
      }
      if (dCntS) {
        g.fillStyle = "rgba(" + cDustS + "," + (dark ? "0.28" : "0.24") + ")";
        g.beginPath();
        for (var si0 = 0; si0 < dCntS; si0 += 3) {
          g.moveTo(dBufS[si0] + dBufS[si0 + 2], dBufS[si0 + 1]);
          g.arc(dBufS[si0], dBufS[si0 + 1], dBufS[si0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
      // 2 只工笔小蝶绕海棠花梢至曲桥池畔轻盈飞舞
      var natSheetS = hasArt ? ensureSpriteSheet("nature") : null;
      for (var sbi = 0; sbi < st.butterflies.length; sbi++) {
        var sbf = st.butterflies[sbi];
        var sbAng = time * sbf.spd + sbf.ph;
        var sbu = sbf.cu + Math.cos(sbAng) * sbf.ru;
        var sbv = sbf.cv + Math.sin(sbAng * 1.45) * sbf.rv;
        var sbPt = hasArt ? imgToScreen(sbu, sbv, w, h) : [w * sbu, h * sbv];
        var sbFlap = 0.34 + 0.66 * Math.abs(Math.sin(time * 6.0 + sbf.ph));
        g.save();
        g.translate(sbPt[0], sbPt[1]);
        g.scale(sbFlap, 1);
        if (natSheetS) {
          g.globalAlpha = (dark ? 0.70 : 0.82) * readingAlpha(sbPt[0], sbPt[1], w, h);
          g.drawImage(natSheetS, sbf.col * 128, 128, 128, 128, -sbf.sz * 0.5, -sbf.sz * 0.5, sbf.sz, sbf.sz);
        } else {
          g.fillStyle = "rgba(" + cCrab2 + ",0.72)";
          g.beginPath();
          g.ellipse(-sbf.sz * 0.16, 0, sbf.sz * 0.22, sbf.sz * 0.15, -0.3, 0, Math.PI * 2);
          g.ellipse(sbf.sz * 0.16, 0, sbf.sz * 0.22, sbf.sz * 0.15, 0.3, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      // 2 只高空远景水墨轻燕（低对比淡墨，轻盈掠过天际留白）
      g.lineCap = "round";
      for (var swi = 0; swi < st.swallows.length; swi++) {
        var sw2 = st.swallows[swi];
        sw2.u += sw2.vu * dt;
        if (sw2.u > 0.72) sw2.u = 0.26;
        var swV = sw2.v + Math.sin(time * 0.9 + sw2.ph) * 0.014;
        var swPt = hasArt ? imgToScreen(sw2.u, swV, w, h) : [w * sw2.u, h * swV];
        var envSw = Math.sin(Math.max(0, Math.min(1, (sw2.u - 0.26) / 0.46)) * Math.PI);
        var wingY = Math.sin(time * sw2.flap + sw2.ph) * sw2.span * 0.42;
        g.strokeStyle = "rgba(" + cBirdS + "," + ((dark ? 0.36 : 0.42) * envSw * (0.45 + 0.55 * readingAlpha(swPt[0], swPt[1], w, h))).toFixed(3) + ")";
        g.lineWidth = Math.max(1.0, 1.2 * sc);
        g.beginPath();
        g.moveTo(swPt[0] - sw2.span, swPt[1] - wingY);
        g.quadraticCurveTo(swPt[0] - sw2.span * 0.4, swPt[1] - sw2.span * 0.34, swPt[0], swPt[1]);
        g.quadraticCurveTo(swPt[0] + sw2.span * 0.4, swPt[1] - sw2.span * 0.34, swPt[0] + sw2.span, swPt[1] - wingY);
        g.stroke();
      }
      // 澄池自然轻涟漪保底（避开桥基/石墩/荷叶）
      st.rippleTimer -= dt;
      if (st.rippleTimer <= 0) {
        st.rippleTimer = 2.5 + st.rnd() * 1.8;
        var ruS = 0.42 + st.rnd() * 0.23;
        var rvS = 0.79 + st.rnd() * 0.16;
        var rpS = hasArt ? imgToScreen(ruS, rvS, w, h) : [w * ruS, h * rvS];
        addRipple(st, rpS[0], rpS[1], (20 + st.rnd() * 12) * sc, 2.2);
      }
    } else if (p === "wisteria-courtyard") {
      var wCols = dark
        ? ["216,192,244", "232,216,250", "188,158,226"]
        : ["184,148,218", "212,188,236", "158,122,196"];
      var cGltW = dark ? "212,226,246" : "255,252,248";
      var cDustW = dark ? "214,204,236" : "162,150,182";
      var wCov = st.cover;
      for (var wg = 0; wg < st.glints.length; wg++) {
        var gpW = st.glints[wg];
        var sptW = hasArt ? imgToScreen(gpW[0], gpW[1], w, h) : [w * gpW[0], h * gpW[1]];
        var gPulW = 0.5 + 0.5 * Math.sin(time * 1.8 + gpW[2]);
        drawGlowDot(g, sptW[0], sptW[1], (13 + gPulW * 7) * sc, cGltW, (dark ? 0.17 : 0.23) * gPulW);
      }
      var dBufW = st.dustBuf, dCntW = 0;
      for (var wi2 = 0; wi2 < st.items.length; wi2++) {
        var wit = st.items[wi2];
        if (wit.kind === "wisteria") {
          wit.age += dt;
          if (wit.afloat > 0) {
            wit.afloat += dt;
            wit.x += (wi2 % 2 === 0 ? 5 : -5) * sc * dt;
            wit.y += 2.0 * sc * dt;
            wit.rot += 0.20 * dt;
          } else {
            wit.x += (wit.vx + Math.sin(time * 1.1 + wit.ph) * 12) * sc * dt;
            wit.y += wit.vy * (0.86 + 0.24 * Math.sin(wit.flip)) * sc * dt;
            wit.rot += wit.spin * dt;
            wit.flip += wit.flipSpd * dt;
            var wu = wCov ? (wCov.ox + wit.x * wCov.sx / w) : (wit.x / Math.max(1, w));
            var wv = wCov ? (wCov.oy + wit.y * wCov.sy / h) : (wit.y / Math.max(1, h));
            if (wu >= 0.305 && wu <= 0.695 && wv >= 0.865 + 0.025 * wit.tone && wv <= 0.975) {
              wit.afloat = dt;
              addRipple(st, wit.x, wit.y, 21 * sc, 2.1);
            }
          }
          if (wit.y > h + 20 || wit.x < -24 || wit.x > w + 24 || wit.afloat >= 3.0) {
            wit.age = 0;
            wit.afloat = 0;
            var lw = wi2 % 2 === 0;
            var suW = lw ? (0.04 + st.rnd() * 0.235) : (0.68 + st.rnd() * 0.28);
            var svW = 0.10 + st.rnd() * 0.35;
            var spW = hasArt ? imgToScreen(suW, svW, w, h) : [w * suW, h * svW];
            wit.x = spW[0];
            wit.y = spW[1];
          }
          var waW = readingAlpha(wit.x, wit.y, w, h) * Math.min(1, wit.age * 1.6, 3.0 - wit.afloat);
          g.save();
          g.translate(wit.x, wit.y);
          if (wit.afloat) g.scale(1, 0.40);
          g.rotate(wit.rot);
          if (!wit.afloat) g.scale(1, Math.max(0.32, Math.abs(Math.cos(wit.flip))));
          g.fillStyle = "rgba(" + wCols[wit.tone] + "," + ((dark ? 0.70 : 0.82) * waW).toFixed(3) + ")";
          var wr2 = wit.r;
          g.beginPath();
          g.ellipse(0, 0, wr2 * 0.92, wr2 * 0.62, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        } else {
          wit.x += (wit.vx + Math.sin(time * 0.75 + wit.ph) * 5) * dt;
          wit.y += wit.vy * dt;
          if (wit.y < 14) wit.y = h * 0.80;
          if (readingAlpha(wit.x, wit.y, w, h) > 0.16 && dCntW + 3 <= dBufW.length) {
            dBufW[dCntW] = wit.x; dBufW[dCntW + 1] = wit.y; dBufW[dCntW + 2] = wit.r; dCntW += 3;
          }
        }
      }
      if (dCntW) {
        g.fillStyle = "rgba(" + cDustW + "," + (dark ? "0.28" : "0.24") + ")";
        g.beginPath();
        for (var wi0 = 0; wi0 < dCntW; wi0 += 3) {
          g.moveTo(dBufW[wi0] + dBufW[wi0 + 2], dBufW[wi0 + 1]);
          g.arc(dBufW[wi0], dBufW[wi0 + 1], dBufW[wi0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
      var natSheetW = hasArt ? ensureSpriteSheet("nature") : null;
      for (var wbi = 0; wbi < st.butterflies.length; wbi++) {
        var wbf = st.butterflies[wbi];
        var wbAng = time * wbf.spd + wbf.ph;
        var wbu = wbf.cu + Math.cos(wbAng) * wbf.ru;
        var wbv = wbf.cv + Math.sin(wbAng * 1.4) * wbf.rv;
        var wbPt = hasArt ? imgToScreen(wbu, wbv, w, h) : [w * wbu, h * wbv];
        var wbFlap = 0.34 + 0.66 * Math.abs(Math.sin(time * 6.0 + wbf.ph));
        g.save();
        g.translate(wbPt[0], wbPt[1]);
        g.scale(wbFlap, 1);
        if (natSheetW) {
          g.globalAlpha = (dark ? 0.72 : 0.84) * readingAlpha(wbPt[0], wbPt[1], w, h);
          g.drawImage(natSheetW, wbf.col * 128, 128, 128, 128, -wbf.sz * 0.5, -wbf.sz * 0.5, wbf.sz, wbf.sz);
        } else {
          g.fillStyle = "rgba(" + wCols[1] + ",0.72)";
          g.beginPath();
          g.ellipse(-wbf.sz * 0.16, 0, wbf.sz * 0.22, wbf.sz * 0.15, -0.3, 0, Math.PI * 2);
          g.ellipse(wbf.sz * 0.16, 0, wbf.sz * 0.22, wbf.sz * 0.15, 0.3, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      st.rippleTimer -= dt;
      if (st.rippleTimer <= 0) {
        st.rippleTimer = 2.4 + st.rnd() * 1.6;
        var ruW = 0.34 + st.rnd() * 0.32;
        var rvW = 0.88 + st.rnd() * 0.085;
        var rpW = hasArt ? imgToScreen(ruW, rvW, w, h) : [w * ruW, h * rvW];
        addRipple(st, rpW[0], rpW[1], (20 + st.rnd() * 11) * sc, 2.2);
      }
    } else if (p === "ginkgo-bell") {
      var leafSheet = ensureSpriteSheet("ginkgo");
      var gCols = dark
        ? ["246,214,116", "232,188,88", "252,230,152"]
        : ["234,188,68", "216,158,52", "244,212,108"];
      var cDustG = dark ? "238,218,162" : "188,164,112";
      // 古铜风铃微弱暖金光泽呼吸（精准锚定铃身 (0.693, 0.502)）
      var bPt = hasArt ? imgToScreen(st.bellPos[0], st.bellPos[1], w, h) : [w * st.bellPos[0], h * st.bellPos[1]];
      var bPul = 0.5 + 0.5 * Math.sin(time * 1.55);
      drawGlowDot(g, bPt[0], bPt[1], (24 + bPul * 8) * sc, "252,216,128", (dark ? 0.24 : 0.12) + bPul * 0.06);
      var dBufG = st.dustBuf, dCntG = 0;
      for (var gi3 = 0; gi3 < st.items.length; gi3++) {
        var git = st.items[gi3];
        if (git.kind === "ginkgo") {
          git.age += dt;
          if (git.y < git.floorY) {
            var lift = Math.sin(git.flip);
            var drift = Math.sin(time * 0.86 + git.ph) * 19 + Math.sin(time * 0.36) * 8;
            git.x += (git.vx + drift) * sc * dt;
            git.y = Math.min(git.floorY, git.y + git.vy * (0.88 + 0.35 * lift) * sc * dt);
            git.rot += (git.spin + drift * 0.025) * dt;
            git.flip += git.flipSpd * dt;
          } else {
            git.settled += dt;
          }
          if (git.settled > 2.8 || git.x < -28 || git.x > w + 28) {
            git.settled = 0;
            git.age = 0;
            var lg = gi3 < 6;
            var suG = lg ? (0.04 + st.rnd() * 0.30) : (0.68 + st.rnd() * 0.30);
            var svG = lg ? (0.06 + st.rnd() * 0.34) : (0.01 + st.rnd() * 0.27);
            var spG = hasArt ? imgToScreen(suG, svG, w, h) : [w * suG, h * svG];
            git.x = spG[0];
            git.y = spG[1];
          }
          var landFade = 1 - Math.max(0, git.settled - 1.4) / 1.4;
          var ga = readingAlpha(git.x, git.y, w, h) * Math.min(1, git.age * 1.5, landFade);
          g.save();
          g.translate(git.x, git.y);
          g.rotate(git.rot);
          var tilt = Math.max(0.22, Math.abs(Math.cos(git.flip)));
          g.scale(1, tilt + (0.54 - tilt) * Math.min(1, git.settled * 4));
          if (leafSheet) {
            g.globalAlpha = ga * (dark ? 0.78 : 0.96);
            g.drawImage(leafSheet, git.tone * 96, 0, 96, 96, -git.r, -git.r, 2 * git.r, 2 * git.r);
            g.restore();
            continue;
          }
          g.fillStyle = "rgba(" + gCols[git.tone] + "," + ((dark ? 0.74 : 0.86) * ga).toFixed(3) + ")";
          // 典雅折扇形银杏叶轮廓（带叶柄与顶中裂口）
          var gr2 = git.r;
          g.beginPath();
          g.moveTo(0, gr2 * 0.75);
          g.quadraticCurveTo(-gr2 * 0.92, gr2 * 0.05, -gr2 * 0.78, -gr2 * 0.62);
          g.quadraticCurveTo(-gr2 * 0.28, -gr2 * 0.92, 0, -gr2 * 0.42);
          g.quadraticCurveTo(gr2 * 0.28, -gr2 * 0.92, gr2 * 0.78, -gr2 * 0.62);
          g.quadraticCurveTo(gr2 * 0.92, gr2 * 0.05, 0, gr2 * 0.75);
          g.closePath();
          g.fill();
          g.restore();
        } else {
          git.x += (git.vx + Math.sin(time * 0.7 + git.ph) * 5) * dt;
          git.y += git.vy * dt;
          if (git.y < 14) git.y = h * 0.84;
          if (readingAlpha(git.x, git.y, w, h) > 0.16 && dCntG + 3 <= dBufG.length) {
            dBufG[dCntG] = git.x; dBufG[dCntG + 1] = git.y; dBufG[dCntG + 2] = git.r; dCntG += 3;
          }
        }
      }
      if (dCntG) {
        g.fillStyle = "rgba(" + cDustG + "," + (dark ? "0.28" : "0.26") + ")";
        g.beginPath();
        for (var gi0 = 0; gi0 < dCntG; gi0 += 3) {
          g.moveTo(dBufG[gi0] + dBufG[gi0 + 2], dBufG[gi0 + 1]);
          g.arc(dBufG[gi0], dBufG[gi0 + 1], dBufG[gi0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
    } else if (p === "persimmon-eaves") {
      var persimmonArt = hasArt ? ensureSpriteSheet("autumn") : null;
      var pCols = dark ? ["228,136,84", "208,166,94"] : ["204,106,54", "188,138,68"];
      var cDustE = dark ? "236,208,176" : "188,158,128";
      // 暖阳柔晕点缀丹柿（深色下保留秋院余温）
      for (var psg = 0; psg < st.sunSpots.length; psg++) {
        var spE = st.sunSpots[psg];
        var sPtE = hasArt ? imgToScreen(spE[0], spE[1], w, h) : [w * spE[0], h * spE[1]];
        var sPulE = 0.5 + 0.5 * Math.sin(time * 1.2 + spE[3]);
        drawGlowDot(g, sPtE[0], sPtE[1], (spE[2] + sPulE * 8) * sc, "248,186,118", (dark ? 0.18 : 0.10) + sPulE * 0.05);
      }
      var dBufE = st.dustBuf, dCntE = 0;
      for (var ei = 0; ei < st.items.length; ei++) {
        var eit = st.items[ei];
        if (eit.kind === "pleaf") {
          eit.age += dt;
          eit.x += (eit.vx + Math.sin(time * 1.0 + eit.ph) * 14) * sc * dt;
          eit.y += eit.vy * (0.85 + 0.22 * Math.sin(eit.flip)) * sc * dt;
          eit.rot += eit.spin * dt;
          eit.flip += eit.flipSpd * dt;
          if (eit.y > h + 20 || eit.x < -24 || eit.x > w + 24) {
            eit.age = 0;
            var rp = ei < 5;
            var suE = rp ? (0.70 + st.rnd() * 0.26) : (0.08 + st.rnd() * 0.18);
            var svE = rp ? (0.04 + st.rnd() * 0.56) : (0.49 + st.rnd() * 0.34);
            var posE = hasArt ? imgToScreen(suE, svE, w, h) : [w * suE, h * svE];
            eit.x = posE[0];
            eit.y = posE[1];
          }
          var eaE = readingAlpha(eit.x, eit.y, w, h) * Math.min(1, eit.age * 1.5);
          g.save();
          g.translate(eit.x, eit.y);
          g.rotate(eit.rot);
          g.scale(1, Math.max(0.34, Math.abs(Math.cos(eit.flip))));
          var er2 = eit.r;
          if (persimmonArt) {
            g.globalAlpha = (dark ? 0.81 : 0.92) * eaE;
            g.drawImage(persimmonArt, (ei % 3) * 72, 72, 72, 72, -1.5 * er2, -1.5 * er2, 3 * er2, 3 * er2);
          } else {
            g.fillStyle = "rgba(" + pCols[eit.tone] + "," + ((dark ? 0.72 : 0.82) * eaE).toFixed(3) + ")";
            g.beginPath();
            g.moveTo(0, -er2);
            g.quadraticCurveTo(er2 * 0.72, -er2 * 0.15, 0, er2);
            g.quadraticCurveTo(-er2 * 0.72, -er2 * 0.15, 0, -er2);
            g.fill();
          }
          g.restore();
        } else {
          eit.x += (eit.vx + Math.sin(time * 0.72 + eit.ph) * 5) * dt;
          eit.y += eit.vy * dt;
          if (eit.y < 14) eit.y = h * 0.84;
          if (readingAlpha(eit.x, eit.y, w, h) > 0.16 && dCntE + 3 <= dBufE.length) {
            dBufE[dCntE] = eit.x; dBufE[dCntE + 1] = eit.y; dBufE[dCntE + 2] = eit.r; dCntE += 3;
          }
        }
      }
      if (dCntE) {
        g.fillStyle = "rgba(" + cDustE + "," + (dark ? "0.26" : "0.24") + ")";
        g.beginPath();
        for (var ei0 = 0; ei0 < dCntE; ei0 += 3) {
          g.moveTo(dBufE[ei0] + dBufE[ei0 + 2], dBufE[ei0 + 1]);
          g.arc(dBufE[ei0], dBufE[ei0 + 1], dBufE[ei0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
    } else if (p === "cloud-terrace") {
      var cDawn = dark ? "196,216,226" : "252,222,166";
      var cDustC = dark ? "192,224,226" : "188,184,158";
      var cBirdC = dark ? "206,226,236" : "74,98,104";
      // 晨曦主/次柔光微呼吸
      for (var cg = 0; cg < st.dawnSpots.length; cg++) {
        var ds = st.dawnSpots[cg];
        var dPt = hasArt ? imgToScreen(ds[0], ds[1], w, h) : [w * ds[0], h * ds[1]];
        var dPul = 0.5 + 0.5 * Math.sin(time * 0.85 + ds[3]);
        drawGlowDot(g, dPt[0], dPt[1], (ds[2] + dPul * 16) * sc, cDawn, (dark ? 0.14 : 0.16) + dPul * 0.05);
      }
      // 3 层中谷云海翻涌柔雾
      var ctMist = ensureFxMistSprite(dark ? "136,178,194" : "250,248,240");
      if (ctMist) {
        for (var cmi = 0; cmi < st.extra.length; cmi++) {
          var cm = st.extra[cmi];
          cm.u += cm.vx * dt;
          if (cm.u > 0.92) cm.u = 0.04;
          var cmPt = hasArt ? imgToScreen(cm.u, cm.v, w, h) : [w * cm.u, h * cm.v];
          var cmAl = (dark ? 0.16 : 0.28) * (0.74 + 0.26 * Math.sin(time * 0.42 + cm.ph)) * (0.35 + 0.65 * readingAlpha(cmPt[0], cmPt[1], w, h));
          g.save();
          g.globalAlpha = cmAl;
          g.drawImage(ctMist, cmPt[0] - cm.mw * 0.5, cmPt[1] - cm.mh * 0.5, cm.mw, cm.mh);
          g.restore();
        }
      }
      // 远鹤在低处隐入谷中云带，重新升高时显出翼尖。
      var birdSheetC = hasArt ? ensureSpriteSheet("birds") : null;
      for (var cri = 0; cri < st.cranes.length; cri++) {
        var cr = st.cranes[cri];
        var crAng = time * cr.spd + cr.ph;
        var cru = cr.cu + Math.cos(crAng) * cr.ru;
        var crv = cr.cv + Math.sin(crAng) * cr.rv;
        var crPt = hasArt ? imgToScreen(cru, crv, w, h) : [w * cru, h * crv];
        // 近弧振翅、远弧滑翔，转弯时按航向缩短侧面轮廓。图集下排才是白鹤。
        var crDx = -Math.sin(crAng), crDy = Math.cos(crAng);
        var crDir = crDx < 0 ? -1 : 1;
        var crDepth = 0.86 - 0.14 * crDx;
        var crW2 = cr.sz * crDepth, crH2 = crW2 * (128 / 192);
        var crAl = (dark ? 0.64 : 0.74) * (0.45 + 0.55 * readingAlpha(crPt[0], crPt[1], w, h));
        var cloudLine = 0.445 + 0.037 * Math.sin(cru * 16 + time * 0.16);
        crAl *= 1 - 0.93 * Math.min(1, Math.max(0, (crv - cloudLine) / 0.085));
        g.save();
        g.translate(crPt[0], crPt[1]);
        g.rotate(crDir * crDy * 0.15);
        g.scale(crDir * (0.53 + 0.47 * Math.abs(crDx)), 1);
        if (birdSheetC) {
          var liftC = crDy > 0.15 && Math.sin(time * 0.63 + cr.ph) > -0.36;
          var wing = Math.sin(time * cr.flap + cr.ph * 2);
          var frIdx = liftC ? 1 : wing > 0.39 ? 0 : wing < -0.39 ? 2 : 1;
          g.globalAlpha = crAl * crDepth;
          g.drawImage(birdSheetC, frIdx * 192, 128, 192, 128, -crW2 * 0.5, -crH2 * 0.5, crW2, crH2);
        } else {
          var wyC = Math.sin(time * cr.flap + cr.ph) * cr.sz * 0.16;
          g.strokeStyle = "rgba(" + cBirdC + "," + crAl.toFixed(3) + ")";
          g.lineWidth = Math.max(1.1, 1.4 * sc);
          g.beginPath();
          g.moveTo(-cr.sz * 0.25, -wyC);
          g.quadraticCurveTo(-cr.sz * 0.10, -cr.sz * 0.14, 0, 0);
          g.quadraticCurveTo(cr.sz * 0.10, -cr.sz * 0.14, cr.sz * 0.25, -wyC);
          g.stroke();
        }
        g.restore();
      }
      var dBufC = st.dustBuf, dCntC = 0;
      for (var ci3 = 0; ci3 < st.items.length; ci3++) {
        var cit = st.items[ci3];
        cit.x += (cit.vx + Math.sin(time * 0.68 + cit.ph) * 5) * dt;
        cit.y += cit.vy * dt;
        if (cit.y < 14) cit.y = h * 0.72;
        if (readingAlpha(cit.x, cit.y, w, h) > 0.16 && dCntC + 3 <= dBufC.length) {
          dBufC[dCntC] = cit.x; dBufC[dCntC + 1] = cit.y; dBufC[dCntC + 2] = cit.r; dCntC += 3;
        }
      }
      if (dCntC) {
        g.fillStyle = "rgba(" + cDustC + "," + (dark ? "0.26" : "0.24") + ")";
        g.beginPath();
        for (var ci0 = 0; ci0 < dCntC; ci0 += 3) {
          g.moveTo(dBufC[ci0] + dBufC[ci0 + 2], dBufC[ci0 + 1]);
          g.arc(dBufC[ci0], dBufC[ci0 + 1], dBufC[ci0 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
    } else if (p === "osmanthus-moon") {
      var cenPt = hasArt ? imgToScreen(st.censerPos[0], st.censerPos[1], w, h) : [w * st.censerPos[0], h * st.censerPos[1]];
      var wgPt = hasArt ? imgToScreen(st.winGlowPos[0], st.winGlowPos[1], w, h) : [w * st.winGlowPos[0], h * st.winGlowPos[1]];
      var cSmkO = dark ? "196,214,224" : "244,242,236";
      var cOsmG = dark ? "246,208,108" : "232,184,66";
      var cOsmA = dark ? "238,166,86" : "222,138,56";
      var cDustO = dark ? "236,218,168" : "182,164,120";
      // 左侧素绢圆窗淡金日光/月影柔呼吸晕
      var wPulO = 0.5 + 0.5 * Math.sin(time * 1.15);
      drawGlowDot(g, wgPt[0], wgPt[1], (58 + wPulO * 12) * sc, "252,224,148", (dark ? 0.22 : 0.14) + wPulO * 0.05);
      // 小铜香炉口 3 团淡雅清烟柔和升散
      var osmMist = ensureFxMistSprite(cSmkO);
      if (osmMist) {
        for (var opi = 0; opi < st.extra.length; opi++) {
          var opf = st.extra[opi];
          opf.life += opf.spd * dt;
          if (opf.life >= 1) opf.life -= 1;
          var oEnv = Math.sin(opf.life * Math.PI);
          var oxS = cenPt[0] + opf.ox + Math.sin(time * 0.72 + opf.ph + opf.life * 3.0) * opf.sway * (0.35 + opf.life);
          var oyS = cenPt[1] - (8 + opf.life * 125) * sc;
          var oSzS = opf.sz * (0.60 + opf.life * 0.85);
          g.save();
          g.globalAlpha = oEnv * (dark ? 0.15 : 0.22) * (0.45 + 0.55 * readingAlpha(oxS, oyS, w, h));
          g.drawImage(osmMist, oxS - oSzS * 0.5, oyS - oSzS * 0.34, oSzS, oSzS * 0.68);
          g.restore();
        }
      }
      // 2 缕极细雅香烟 + 18 粒金桂花雨合批 + 8 粒窗畔微尘合批
      g.lineCap = "round";
      var flBuf = st.floretBuf, flCnt = 0;
      var flAmBuf = st.dustBuf, dCntO = 0;
      for (var omi = 0; omi < st.items.length; omi++) {
        var omit = st.items[omi];
        if (omit.kind === "wisp") {
          var wx0 = cenPt[0] + (omit.idx - 0.5) * 6 * sc;
          var wy0 = cenPt[1] - 3 * sc;
          var sw1 = Math.sin(time * 0.88 + omit.ph) * omit.amp;
          var sw2 = Math.cos(time * 0.72 + omit.ph * 1.2) * omit.amp * 1.25;
          var wAlO = (dark ? 0.17 : 0.24) * (0.74 + 0.26 * Math.sin(time * 0.6 + omit.ph));
          g.strokeStyle = "rgba(" + cSmkO + "," + wAlO.toFixed(3) + ")";
          g.lineWidth = (2.2 - omit.idx * 0.4) * sc;
          g.beginPath();
          g.moveTo(wx0, wy0);
          g.bezierCurveTo(wx0 + sw1, wy0 - omit.hLen * 0.35, wx0 - sw2, wy0 - omit.hLen * 0.70, wx0 + sw1 * 0.6, wy0 - omit.hLen);
          g.stroke();
        } else if (omit.kind === "floret") {
          omit.x += (omit.vx + Math.sin(time * 1.2 + omit.ph) * 11) * sc * dt;
          omit.y += omit.vy * sc * dt;
          if (omit.y > h * 0.96 || omit.x < w * 0.30) {
            var suO = 0.60 + st.rnd() * 0.38;
            var svO = 0.04 + st.rnd() * 0.58;
            var spO = hasArt ? imgToScreen(suO, svO, w, h) : [w * suO, h * svO];
            omit.x = spO[0];
            omit.y = spO[1];
          }
          if (readingAlpha(omit.x, omit.y, w, h) > 0.12 && flCnt + 3 <= flBuf.length) {
            flBuf[flCnt] = omit.x; flBuf[flCnt + 1] = omit.y; flBuf[flCnt + 2] = omit.r; flCnt += 3;
          }
        } else {
          omit.x += (omit.vx + Math.sin(time * 0.7 + omit.ph) * 4) * dt;
          omit.y += omit.vy * dt;
          if (omit.y < 14) omit.y = h * 0.80;
          if (readingAlpha(omit.x, omit.y, w, h) > 0.16 && dCntO + 3 <= flAmBuf.length) {
            flAmBuf[dCntO] = omit.x; flAmBuf[dCntO + 1] = omit.y; flAmBuf[dCntO + 2] = omit.r; dCntO += 3;
          }
        }
      }
      if (flCnt) {
        g.fillStyle = "rgba(" + cOsmG + "," + (dark ? "0.72" : "0.86") + ")";
        g.beginPath();
        for (var fi2 = 0; fi2 < flCnt; fi2 += 6) {
          g.moveTo(flBuf[fi2] + flBuf[fi2 + 2], flBuf[fi2 + 1]);
          g.arc(flBuf[fi2], flBuf[fi2 + 1], flBuf[fi2 + 2], 0, Math.PI * 2);
        }
        g.fill();
        g.fillStyle = "rgba(" + cOsmA + "," + (dark ? "0.66" : "0.78") + ")";
        g.beginPath();
        for (var fi3 = 3; fi3 < flCnt; fi3 += 6) {
          g.moveTo(flBuf[fi3] + flBuf[fi3 + 2], flBuf[fi3 + 1]);
          g.arc(flBuf[fi3], flBuf[fi3 + 1], flBuf[fi3 + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
      if (dCntO) {
        g.fillStyle = "rgba(" + cDustO + "," + (dark ? "0.26" : "0.24") + ")";
        g.beginPath();
        for (var odi = 0; odi < dCntO; odi += 3) {
          g.moveTo(flAmBuf[odi] + flAmBuf[odi + 2], flAmBuf[odi + 1]);
          g.arc(flAmBuf[odi], flAmBuf[odi + 1], flAmBuf[odi + 2], 0, Math.PI * 2);
        }
        g.fill();
      }
    }
    if (st.rings) {
      glRippleBuf.fill(0);
      var cov = st.cover;
      var tint = p === "ink-koi" ? cWat
        : (p === "peach-blossom" ? colsP[0]
          : (p === "plum-snow" ? (dark ? "186,214,234" : "104,136,158")
            : (p === "orchid-pavilion" ? (dark ? "174,218,202" : "96,144,124")
              : (p === "autumn-egret" ? (dark ? "214,196,172" : "136,118,98")
                : (p === "suzhou-garden" ? (dark ? "180,218,214" : "96,142,138")
                  : (p === "wisteria-courtyard" ? (dark ? "204,186,236" : "138,118,176") : cRn))))));
      var isRainScene = p === "rain-ripple";
      var hiTint = dark ? "228,248,255" : "255,253,246";
      var dkTint = dark ? "196,236,252" : "16,48,70";
      var rgBuckets = isRainScene ? st.ringBuckets : null;
      var rgCounts = isRainScene ? st.ringCounts : null;
      if (rgCounts) rgCounts[0] = rgCounts[1] = rgCounts[2] = rgCounts[3] = 0;
      var hasSplash = false;
      for (var ri2 = st.rings.length - 1; ri2 >= 0; ri2--) {
        var ring = st.rings[ri2];
        ring.age += dt;
        var age = ring.age / ring.duration;
        if (age >= 1) { st.rings.splice(ri2, 1); continue; }
        var radius = ring.radius * age * (2 - age);
        var raRing = readingAlpha(ring.x, ring.y, w, h);
        var visMask = isRainScene ? (0.82 + 0.18 * raRing) : raRing;
        var oneMinusA = 1 - age;
        var fadeCurve = oneMinusA * (1 - 0.15 * age) * (age < 0.083333 ? age * 12 : 1);
        var strength = fadeCurve * visMask;
        if (isRainScene && rgBuckets) {
          var rbi = strength < 0.25 ? 0 : (strength < 0.50 ? 1 : (strength < 0.75 ? 2 : 3));
          var rbc = rgCounts[rbi];
          if (rbc + 4 <= 128) {
            var rbArr = rgBuckets[rbi];
            rbArr[rbc] = ring.x;
            rbArr[rbc + 1] = ring.y;
            rbArr[rbc + 2] = radius;
            rbArr[rbc + 3] = age;
            rgCounts[rbi] = rbc + 4;
          }
          if (age < 0.26) hasSplash = true;
        } else {
          g.strokeStyle = "rgba(" + tint + "," + (0.42 * strength).toFixed(3) + ")";
          g.lineWidth = 1.05;
          g.beginPath(); g.ellipse(ring.x, ring.y, radius, radius * 0.27, 0, 0, Math.PI * 2); g.stroke();
        }
        // 同一半径转换为原图坐标，前四圈同步折射底图。
        if (ri2 < 4) {
          glRippleBuf[ri2 * 4] = cov.ox + ring.x * cov.sx / w;
          glRippleBuf[ri2 * 4 + 1] = cov.oy + ring.y * cov.sy / h;
          glRippleBuf[ri2 * 4 + 2] = age;
          glRippleBuf[ri2 * 4 + 3] = ring.radius * cov.sx / w;
        }
      }
      if (isRainScene && rgBuckets) {
        // 4 档透明桶合批绘制同心水波（高光外环 + 主波环 + 次波环 + 余波环），单帧涟漪 stroke 骤降 80%
        var showHiRing = dark || (typeof state !== "undefined" && state && state.mode === "clear");
        var lwScaleR = Math.max(0.85, sc);
        var bStrTable = [0.16, 0.39, 0.64, 0.88];
        for (var bk = 0; bk < 4; bk++) {
          var cntBk = rgCounts[bk];
          if (!cntBk) continue;
          var arrBk = rgBuckets[bk];
          var bStr = bStrTable[bk];
          if (showHiRing) {
            g.strokeStyle = "rgba(" + hiTint + "," + (0.68 * bStr).toFixed(3) + ")";
            g.lineWidth = 1.4;
            g.beginPath();
            for (var j0 = 0; j0 < cntBk; j0 += 4) {
              var hx0 = arrBk[j0], hy0 = arrBk[j0 + 1] + 1.1 * sc, hr0 = arrBk[j0 + 2] + 1.0 * sc;
              g.moveTo(hx0 + hr0, hy0);
              g.ellipse(hx0, hy0, hr0, hr0 * 0.28, 0, 0, Math.PI * 2);
            }
            g.stroke();
          }
          g.strokeStyle = "rgba(" + dkTint + "," + (0.86 * bStr).toFixed(3) + ")";
          g.lineWidth = 1.95 * lwScaleR;
          g.beginPath();
          var hasMid = false, hasIn = false;
          for (var j1 = 0; j1 < cntBk; j1 += 4) {
            var rx1 = arrBk[j1], ry1 = arrBk[j1 + 1], rr1 = arrBk[j1 + 2], ra1 = arrBk[j1 + 3];
            g.moveTo(rx1 + rr1, ry1);
            g.ellipse(rx1, ry1, rr1, rr1 * 0.28, 0, 0, Math.PI * 2);
            if (ra1 > 0.10 && ra1 < 0.92) hasMid = true;
            if (ra1 > 0.22 && ra1 < 0.86) hasIn = true;
          }
          g.stroke();
          if (hasMid) {
            g.strokeStyle = "rgba(" + dkTint + "," + (0.58 * bStr).toFixed(3) + ")";
            g.lineWidth = 1.35 * lwScaleR;
            g.beginPath();
            for (var j2 = 0; j2 < cntBk; j2 += 4) {
              var ra2 = arrBk[j2 + 3];
              if (ra2 > 0.10 && ra2 < 0.92) {
                var rx2 = arrBk[j2], ry2 = arrBk[j2 + 1], rr2 = arrBk[j2 + 2] * 0.62;
                g.moveTo(rx2 + rr2, ry2);
                g.ellipse(rx2, ry2, rr2, rr2 * 0.28, 0, 0, Math.PI * 2);
              }
            }
            g.stroke();
          }
          if (hasIn) {
            g.strokeStyle = "rgba(" + dkTint + "," + (0.38 * bStr).toFixed(3) + ")";
            g.lineWidth = 1.0 * lwScaleR;
            g.beginPath();
            for (var j3 = 0; j3 < cntBk; j3 += 4) {
              var ra3 = arrBk[j3 + 3];
              if (ra3 > 0.22 && ra3 < 0.86) {
                var rx3 = arrBk[j3], ry3 = arrBk[j3 + 1], rr3 = arrBk[j3 + 2] * 0.32;
                g.moveTo(rx3 + rr3, ry3);
                g.ellipse(rx3, ry3, rr3, rr3 * 0.28, 0, 0, Math.PI * 2);
              }
            }
            g.stroke();
          }
        }
        if (hasSplash) {
          // 合批绘制全部刚触水的雨花溅珠与三叉水柱（1 次 fill + 1 次 stroke）
          g.fillStyle = "rgba(" + dkTint + ",0.72)";
          g.beginPath();
          for (var sp1 = 0; sp1 < st.rings.length; sp1++) {
            var sr1 = st.rings[sp1];
            var sa1 = sr1.age / sr1.duration;
            if (sa1 < 0.26) {
              var su1 = sa1 / 0.26;
              var sy1 = sr1.y - Math.sin(su1 * Math.PI) * 9.5 * sc;
              var srad1 = (2.1 - su1 * 0.6) * sc;
              g.moveTo(sr1.x + srad1, sy1);
              g.arc(sr1.x, sy1, srad1, 0, Math.PI * 2);
            }
          }
          g.fill();
          g.strokeStyle = "rgba(" + dkTint + ",0.54)";
          g.lineWidth = 1.25 * lwScaleR;
          g.beginPath();
          for (var sp2 = 0; sp2 < st.rings.length; sp2++) {
            var sr2 = st.rings[sp2];
            var sa2 = sr2.age / sr2.duration;
            if (sa2 < 0.26) {
              var su2 = sa2 / 0.26;
              var sin2 = Math.sin(su2 * Math.PI);
              var sy2 = sr2.y - sin2 * 9.5 * sc;
              var wingX = (3.5 + su2 * 4.5) * sc;
              var wingY = sr2.y - sin2 * 5.2 * sc;
              g.moveTo(sr2.x, sr2.y); g.lineTo(sr2.x, sy2);
              g.moveTo(sr2.x - 1.5 * sc, sr2.y); g.lineTo(sr2.x - wingX, wingY);
              g.moveTo(sr2.x + 1.5 * sc, sr2.y); g.lineTo(sr2.x + wingX, wingY);
            }
          }
          g.stroke();
        }
      }
    }
  }

  // 只在实际池面回应鼠标。采用原图坐标排除廊桥、两侧荷叶和输入卡片。
  function touchPond(st, x, y, now) {
    var c = st.cover;
    var u = c.ox + x / st.w * c.sx, v = c.oy + y / st.h * c.sy;
    if (u < 0.32 || u > 0.93 || v < 0.62 || v > 0.96 || (u > 0.66 && v < 0.76)) return;
    if (readingBox && x >= readingBox.left && x <= readingBox.right && y >= readingBox.top - 12) return;
    if (st.touch && now - st.touch.at < 560) return;
    addRipple(st, x, y, 34 * st.sc, 1.5);
    var nearest = null, distance = 200 * st.sc;
    for (var i = 0; i < st.fish.length; i++) {
      var fish = st.fish[i];
      var d = Math.hypot(fish.x - x, fish.y - y);
      if (d < distance) { nearest = fish; distance = d; }
    }
    st.touch = { x: x, y: y, at: now, age: 0, fish: nearest };
  }

  function stopFxLoop() {
    if (fxRaf) {
      window.cancelAnimationFrame(fxRaf);
      fxRaf = 0;
    }
    lastFxAt = 0;
  }

  function stepFxNow(dt) {
    fxElapsed += dt;
    // 先更新并渲染前景动态层（同步写出本帧雨滴实景折射坐标 glRippleBuf），再渲染 WebGL2 实现零延迟同帧共振
    if (fxCanvasEl && fxState) {
      var g = fxCtx2d || (fxCtx2d = fxCanvasEl.getContext("2d"));
      if (g) {
        var dpr = fxState.dpr || 1;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderFxFrame(g, fxState, dt, fxElapsed);
      }
    }
    if (glActive && glArtReady) {
      drawGlFrame(fxElapsed);
    }
  }

  function fxTick(now) {
    fxRaf = 0;
    if (!state.enabled || !state.animated || !fxCanvasEl || !fxState) return;
    if (document.visibilityState === "hidden") return;
    var ts = typeof now === "number" ? now : performance.now();
    if (!lastFxAt) lastFxAt = ts;
    var deltaMs = ts - lastFxAt;
    // 前台 30fps 丝滑渲染；窗口失焦（切到其他软件办公）自动平滑降频至 10fps，GPU/CPU 再省 67%
    var frameMs = !winFocused ? 100 : state.gentle ? 65 : 32;
    if (deltaMs >= frameMs) {
      lastFxAt = ts;
      var dt = Math.min(winFocused ? 0.08 : 0.14, Math.max(0.001, deltaMs / 1000));
      stepFxNow(state.gentle ? dt * 0.65 : dt);
    }
    fxRaf = window.requestAnimationFrame(fxTick);
  }

  function syncFxLayer(w, h, preset, dark, filterCss, blurScaleCss) {
    if (!fxCanvasEl) return;
    var shouldRun = Boolean(!previewPreset && state.enabled && state.animated && !(state.preset === "custom" && state.customUrl));
    fxCanvasEl.classList.toggle("show", shouldRun);
    if (!shouldRun) {
      stopFxLoop();
      var gx = fxCtx2d || (fxCtx2d = fxCanvasEl.getContext("2d"));
      if (gx && fxCanvasEl.width && fxCanvasEl.height) gx.clearRect(0, 0, fxCanvasEl.width, fxCanvasEl.height);
      fxState = null;
      fxKey = "";
      return;
    }
    if (fxCanvasEl.style.filter !== filterCss) fxCanvasEl.style.filter = filterCss;
    if (fxCanvasEl.style.transform !== blurScaleCss) fxCanvasEl.style.transform = blurScaleCss;

    // 前景粒子/雨丝/水波在主流高分屏以最高 1.75x 渲染，兼顾细腻锐利与低填充开销
    var fxDpr = Math.min(state.gentle ? 1 : 1.75, window.devicePixelRatio || 1);
    var nextKey = preset + "|" + (dark ? "d" : "l") + "|" + w + "x" + h + "@" + fxDpr;
    if (nextKey !== fxKey || !fxState) {
      fxKey = nextKey;
      fxCanvasEl.width = Math.round(w * fxDpr);
      fxCanvasEl.height = Math.round(h * fxDpr);
      fxState = buildFxState(preset, w, h, dark);
      fxState.dpr = fxDpr;
      stepFxNow(0.016);
    }
    if (document.visibilityState === "hidden") {
      stopFxLoop();
    } else if (!fxRaf) {
      lastFxAt = 0;
      fxRaf = window.requestAnimationFrame(fxTick);
    }
  }

  /* ---------------- DOM 渲染层与样式 ---------------- */

  var WP_CSS = [
    "#agp-wallpaper-root{position:fixed;inset:0;pointer-events:none;overflow:hidden;display:none;isolation:isolate;transition:opacity .25s ease}",
    "#agp-wallpaper-root.on{display:block}",
    "#agp-wallpaper-root .agp-wp-canvas,#agp-wallpaper-root .agp-wp-art,#agp-wallpaper-root .agp-wp-gl,#agp-wallpaper-root .agp-wp-veil,#agp-wallpaper-root .agp-wp-fx,#agp-wallpaper-root .agp-wp-img{position:absolute;inset:0;width:100%;height:100%;display:none;pointer-events:none}",
    "#agp-wallpaper-root .agp-wp-art{object-fit:cover;object-position:center center;transition:opacity .21s ease,filter .42s ease}",
    "#agp-wallpaper-root .agp-wp-canvas.show,#agp-wallpaper-root .agp-wp-art.show,#agp-wallpaper-root .agp-wp-gl.show,#agp-wallpaper-root .agp-wp-fx.show,#agp-wallpaper-root .agp-wp-img.show{display:block}",
    "#agp-wallpaper-root[data-mode='blend']{z-index:9990;mix-blend-mode:multiply}",
    "#agp-wallpaper-root[data-mode='blend'][data-theme='dark']{mix-blend-mode:screen}",
    // 墨韵融合模式：在侧栏区域叠加宽幅 76px 柔雾宣纸云纱，零生硬切线且画卷一体贯通
    "#agp-wallpaper-root[data-mode='blend'][data-has-sidebar='1'] .agp-wp-veil{display:block;background:linear-gradient(to right,rgba(252,250,245,.58) 0px,rgba(252,250,245,.50) calc(var(--agp-wp-side-w,240px) - 22px),rgba(252,250,245,0) calc(var(--agp-wp-side-w,240px) + 56px))}",
    "#agp-wallpaper-root[data-mode='blend'][data-theme='dark'][data-has-sidebar='1'] .agp-wp-veil{display:block;background:linear-gradient(to right,rgba(16,20,28,.62) 0px,rgba(16,20,28,.54) calc(var(--agp-wp-side-w,240px) - 22px),rgba(16,20,28,0) calc(var(--agp-wp-side-w,240px) + 56px))}",
    // 欢迎语只衬一层淡纸。输入框常会自动聚焦，不能据此把整列当作正文。
    "#agp-wallpaper-root[data-scroll-art]{--wp-paper:255,251,244;--wp-center:calc(var(--wp-left) + var(--wp-width) / 2)}",
    "#agp-wallpaper-root[data-scroll-art][data-theme='dark']{--wp-paper:6,10,15}",
    "#agp-wallpaper-root[data-scroll-art] .agp-wp-veil{display:block;z-index:1;background:linear-gradient(to bottom,rgba(var(--wp-paper),.49),transparent 80px)}",
    "#agp-wallpaper-root[data-scroll-art][data-mode='blend'][data-has-sidebar='1'] .agp-wp-veil{background:linear-gradient(to right,rgba(var(--wp-paper),.74),rgba(var(--wp-paper),.62) calc(var(--agp-wp-side-w) - 36px),rgba(var(--wp-paper),.38) calc(var(--agp-wp-side-w) + 16px),rgba(var(--wp-paper),.09) calc(var(--agp-wp-side-w) + 94px),transparent calc(var(--agp-wp-side-w) + 166px)),linear-gradient(to bottom,rgba(var(--wp-paper),.48),transparent 80px)}",
    "#agp-wallpaper-root[data-scroll-art][data-reader] .agp-wp-veil:before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse clamp(260px,calc(var(--wp-width) * .5),400px) clamp(110px,18vh,180px) at var(--wp-center) 50%,rgba(var(--wp-paper),.53) 32%,rgba(var(--wp-paper),.28) 60%,rgba(var(--wp-paper),.05) 85%,transparent)}",
    // 有消息时向正文四周平缓过渡，输入框自己的预排版节点不算消息。
    "body:has(:is(main,[data-agp-wp-main]) :is(.prose,.markdown-body,[data-message-id],pre):not([hidden],[hidden] *,[data-testid='agent-input-box'] *)) #agp-wallpaper-root[data-scroll-art][data-reader] .agp-wp-veil:before{background:radial-gradient(ellipse calc(var(--wp-width) * .93) 82vh at var(--wp-center) 47%,rgba(var(--wp-paper),.66) 30%,rgba(var(--wp-paper),.55) 60%,rgba(var(--wp-paper),.18) 85%,transparent)}",
    // 只羽化输入卡片背后的纯色层，保留原画和文字的清晰度。
    "#agp-wallpaper-root[data-scroll-art][data-reader] .agp-wp-veil:after{content:'';position:absolute;left:calc(var(--wp-left) - 8px);width:calc(var(--wp-width) + 16px);top:calc(var(--wp-input) - 8px);height:calc(var(--wp-bottom) - var(--wp-input) + 16px);border-radius:32px;background:rgba(var(--wp-paper),.76);filter:blur(18px)}",
    "#agp-wallpaper-root[data-scroll-art] .agp-wp-fx{transition:opacity .28s ease}",
    "body:has([data-testid='agent-input-box'][data-typing='true']) #agp-wallpaper-root[data-scroll-art] .agp-wp-fx{opacity:.28}",
    "#agp-wallpaper-root[data-scroll-art][data-gentle] .agp-wp-fx{opacity:.62}",
    "@media(prefers-reduced-motion:reduce){#agp-wallpaper-root,#agp-wallpaper-root .agp-wp-art,#agp-wallpaper-root[data-scroll-art] .agp-wp-fx{transition:none}}",
    // 墨韵融合下微调侧栏宣纸/深墨色温与文本护眼字晕
    "body[data-agp-wp-on='1']:not([data-agp-wp-clear='1']) [data-agp-wp-sidebar='1']{background-color:rgba(251,249,244,0.86)!important}",
    "body[data-agp-wp-on='1']:not([data-agp-wp-clear='1']) [data-agp-wp-sidebar='1'] :is(span,p,a,button,label,h1,h2,h3,h4,li){text-shadow:0 0 5px rgba(255,253,248,0.92),0 0 2px rgba(255,255,255,0.88)}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark']:not([data-agp-wp-clear='1']) [data-agp-wp-sidebar='1']{background-color:rgba(18,22,30,0.86)!important}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark']:not([data-agp-wp-clear='1']) [data-agp-wp-sidebar='1'] :is(span,p,a,button,label,h1,h2,h3,h4,li){text-shadow:0 0 6px rgba(10,14,22,0.92),0 0 2px rgba(10,14,22,0.88)}",
    // 强制重置标准 scrollbar-width/scrollbar-color 为 auto，让 Chromium 121+ 真正启用静态 ::-webkit-scrollbar，彻底关闭原生 Fluent 悬浮滚动条闪隐引擎
    "body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1'],body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1'] *{scrollbar-width:auto!important;scrollbar-color:auto!important}",
    "body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1']::-webkit-scrollbar,body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1'] *::-webkit-scrollbar{width:6px!important;height:6px!important;background:transparent!important}",
    "body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1']::-webkit-scrollbar-track,body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1'] *::-webkit-scrollbar-track{background:transparent!important}",
    "body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1']::-webkit-scrollbar-thumb,body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1'] *::-webkit-scrollbar-thumb{background:rgba(116,108,94,0.24)!important;border-radius:999px!important;border:1px solid transparent!important;background-clip:content-box!important}",
    "body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1']::-webkit-scrollbar-thumb:hover,body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1'] *::-webkit-scrollbar-thumb:hover{background:rgba(116,108,94,0.46)!important}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] [data-agp-wp-sidebar='1']::-webkit-scrollbar-thumb,body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] [data-agp-wp-sidebar='1'] *::-webkit-scrollbar-thumb{background:rgba(164,186,214,0.26)!important}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] [data-agp-wp-sidebar='1']::-webkit-scrollbar-thumb:hover,body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] [data-agp-wp-sidebar='1'] *::-webkit-scrollbar-thumb:hover{background:rgba(164,186,214,0.48)!important}",
    "body[data-agp-wp-on='1'] [data-agp-wp-sidebar='1'] [data-radix-scroll-area-scrollbar]{transition:none!important;animation:none!important}",
    ".agp-acc{position:static!important;transform:none!important}",
    // 适配账号浮层 (.agp-acc-pop)、进度与子智能体侧卡 (.agp-rail) 及同系列弹窗 (.agp-pop/.agp-net/.agp-skin-menu) 为通透宣纸云纱 / 月夜墨琉璃毛玻璃风格
    "body[data-agp-wp-on='1'] .agp-acc-pop,body[data-agp-wp-on='1'] .agp-rail,body[data-agp-wp-on='1'] .agp-pop,body[data-agp-wp-on='1'] .agp-net,body[data-agp-wp-on='1'] .agp-skin-menu{--agp-bg:rgba(252,249,242,0.46);--agp-fg:#1e293b;--agp-border:rgba(126,114,94,0.24);--agp-active:rgba(75,123,236,0.16);--agp-tile:rgba(255,253,247,0.38);--agp-track:rgba(126,114,94,0.16);--agp-hover:rgba(126,114,94,0.14);--agp-line:rgba(126,114,94,0.24);background:rgba(252,249,242,0.46)!important;color:#1e293b!important;-webkit-backdrop-filter:blur(10px) saturate(1.22)!important;backdrop-filter:blur(10px) saturate(1.22)!important;border-color:rgba(126,114,94,0.28)!important;box-shadow:0 12px 32px rgba(48,40,28,0.14),inset 0 1px 0 rgba(255,253,248,0.72)!important}",
    "body[data-agp-wp-on='1'] :is(.agp-acc-pop,.agp-rail,.agp-pop,.agp-net,.agp-skin-menu) :is(b,span,p,a,button,code,li,u){text-shadow:0 0 6px rgba(255,253,248,0.88),0 0 2px rgba(255,255,255,0.82)}",
    "body[data-agp-wp-on='1'] :is(.agp-acc-pop,.agp-rail,.agp-pop) :is(.agp-subc,.agp-tile,.agp-acc-more){background:rgba(255,253,247,0.38)!important;border-color:rgba(126,114,94,0.20)!important}",
    "body[data-agp-wp-on='1'] :is(.agp-acc-pop,.agp-rail,.agp-pop) .agp-btn:not(.agp-primary){background:rgba(255,253,247,0.48)!important;border-color:rgba(126,114,94,0.26)!important}",
    "body[data-agp-wp-on='1'] :is(.agp-acc-pop,.agp-rail,.agp-pop) .agp-btn:not(.agp-primary):hover{background:rgba(246,240,226,0.74)!important}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] .agp-acc-pop,body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] .agp-rail,body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] .agp-pop,body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] .agp-net,body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] .agp-skin-menu{--agp-bg:rgba(16,22,32,0.56);--agp-fg:rgba(240,246,255,0.95);--agp-border:rgba(156,186,224,0.26);--agp-active:rgba(92,152,240,0.34);--agp-tile:rgba(28,38,54,0.46);--agp-track:rgba(154,180,214,0.20);--agp-hover:rgba(156,186,224,0.18);--agp-line:rgba(142,172,208,0.26);background:rgba(16,22,32,0.56)!important;color:rgba(240,246,255,0.95)!important;-webkit-backdrop-filter:blur(10px) saturate(1.22)!important;backdrop-filter:blur(10px) saturate(1.22)!important;border-color:rgba(156,186,224,0.28)!important;box-shadow:0 14px 36px rgba(0,0,0,0.48),inset 0 1px 0 rgba(200,224,250,0.14)!important}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] .agp-skin-menu{background:rgba(16,23,35,0.74)!important}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] .agp-skin-menu :is(.head,.agp-wp-tab,.agp-wp-gtab,.agp-wp-seg button,.agp-wp-slider-head,.agp-wp-note){opacity:.90}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] .agp-skin-menu :is(.agp-wp-tab.active,.agp-wp-gtab.active,.agp-wp-card.active,.agp-wp-seg button.active,.row.active){opacity:1;color:#fff!important}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] :is(.agp-acc-pop,.agp-rail,.agp-pop,.agp-net,.agp-skin-menu) :is(b,span,p,a,button,code,li,u){text-shadow:0 0 6px rgba(8,12,20,0.92),0 0 2px rgba(8,12,20,0.88)}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] :is(.agp-acc-pop,.agp-rail,.agp-pop) :is(.agp-subc,.agp-tile,.agp-acc-more){background:rgba(28,38,54,0.44)!important;border-color:rgba(142,172,208,0.20)!important}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] :is(.agp-acc-pop,.agp-rail,.agp-pop) .agp-btn:not(.agp-primary){background:rgba(32,44,62,0.50)!important;border-color:rgba(142,172,208,0.26)!important}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] :is(.agp-acc-pop,.agp-rail,.agp-pop) .agp-btn:not(.agp-primary):hover{background:rgba(44,58,80,0.74)!important}",
    "#agp-wallpaper-root[data-mode='clear']{z-index:0;mix-blend-mode:normal}",
    // 清透底层模式：全屏高清国画居底层，主画布柔和透画，左侧导航栏变为「宣纸云纱毛玻璃」（避免内部子 nav/sidebar 重复叠加毛玻璃）
    "body[data-agp-wp-clear='1']{background:transparent!important}",
    "body[data-agp-wp-clear='1'] [data-agp-wp-shell='1']{background-color:transparent!important}",
    "body[data-agp-wp-clear='1'] #root,body[data-agp-wp-clear='1'] main,body[data-agp-wp-clear='1'] [data-agp-wp-main='1'],body[data-agp-wp-clear='1'] [class*='shell-canvas'],body[data-agp-wp-clear='1'] [class*='bg-background']{background-color:rgba(253,251,246,var(--agp-wp-scrim,0.68))!important}",
    "body[data-agp-wp-clear='1'] [data-agp-wp-sidebar='1'],body[data-agp-wp-clear='1'] aside:not([data-agp-wp-sidebar='1'] *),body[data-agp-wp-clear='1'] nav:not([data-agp-wp-sidebar='1'] *){background-color:rgba(251,248,241,0.56)!important;-webkit-backdrop-filter:blur(14px) saturate(1.12)!important;backdrop-filter:blur(14px) saturate(1.12)!important;border-right:1px solid rgba(154,138,112,0.18)!important}",
    "body[data-agp-wp-clear='1'][data-agp-wp-theme='dark'] #root,body[data-agp-wp-clear='1'][data-agp-wp-theme='dark'] main,body[data-agp-wp-clear='1'][data-agp-wp-theme='dark'] [data-agp-wp-main='1'],body[data-agp-wp-clear='1'][data-agp-wp-theme='dark'] [class*='shell-canvas'],body[data-agp-wp-clear='1'][data-agp-wp-theme='dark'] [class*='bg-background']{background-color:rgba(16,20,28,var(--agp-wp-scrim,0.68))!important}",
    "body[data-agp-wp-clear='1'][data-agp-wp-theme='dark'] [data-agp-wp-sidebar='1'],body[data-agp-wp-clear='1'][data-agp-wp-theme='dark'] aside:not([data-agp-wp-sidebar='1'] *),body[data-agp-wp-clear='1'][data-agp-wp-theme='dark'] nav:not([data-agp-wp-sidebar='1'] *){background-color:rgba(16,20,28,0.58)!important;-webkit-backdrop-filter:blur(14px) saturate(1.12)!important;backdrop-filter:blur(14px) saturate(1.12)!important;border-right:1px solid rgba(130,156,188,0.18)!important}",
    // 壁纸面板单独使用接近实色的纸面，使选项不会被画中深色窗棂干扰。
    ".agp-skin-menu.agp-wp-enhanced{width:min(312px,calc(100vw - 16px));max-height:calc(100vh - 16px);box-sizing:border-box;padding:9px;--wp-ink:#256457;--wp-wash:#e4efe9;--wp-muted:#716654;--wp-edge:rgba(100,78,46,.15)}",
    "body[data-agp-wp-on='1'] .agp-skin-menu.agp-wp-enhanced{background:rgba(252,250,244,.96)!important;color:#2d3837!important;backdrop-filter:blur(16px)!important}",
    ".agp-skin-menu.agp-wp-enhanced[data-wp-dark='1']{--wp-ink:#a6dbc8;--wp-wash:#254039;--wp-muted:#b7c9d1;--wp-edge:rgba(192,210,222,.18)}",
    "body[data-agp-wp-on='1'][data-agp-wp-theme='dark'] .agp-skin-menu.agp-wp-enhanced{background:rgba(21,29,37,.97)!important;color:#e1eae9!important;color-scheme:dark}",
    ".agp-skin-menu.agp-wp-enhanced :is(button,span){text-shadow:none!important}",
    ".agp-skin-menu.agp-wp-enhanced button{font-family:inherit;font-size:12px;line-height:1.4}",
    ".agp-skin-menu.agp-wp-enhanced :is(button,input):focus-visible{outline:2px solid var(--wp-ink);outline-offset:1px}",
    ".agp-wp-enhanced .head{padding:3px 6px 7px;font-size:13px;letter-spacing:.05em}",
    ".agp-wp-enhanced .row{flex-shrink:0;padding:6px 8px}",
    ".agp-wp-controls{display:flex;align-items:center;gap:8px;padding:0 4px}",
    ".agp-wp-enhanced .agp-wp-controls .row{width:auto;flex:1;background:transparent}",
    ".agp-wp-controls .agp-wp-peek{flex:none;padding:3px 12px;color:var(--wp-ink);background:var(--wp-wash);border:0}",
    ".agp-wp-peek:disabled,.agp-wp-card:disabled{opacity:.45;cursor:default}",
    ".agp-skin-menu.agp-wp-enhanced.agp-wp-folded{width:auto;padding:4px;border-radius:12px}",
    ".agp-wp-folded>:not(.agp-wp-pane),.agp-wp-folded .agp-wp-pane>:not(.agp-wp-controls),.agp-wp-folded .agp-wp-controls .row{display:none!important}",
    ".agp-wp-folded .agp-wp-pane,.agp-wp-folded .agp-wp-controls{padding:0}",
    ".agp-wp-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:2px 4px 5px;border-bottom:1px solid var(--agp-border,rgba(20,40,70,.10));margin-bottom:3px}",
    ".agp-wp-tab{position:relative;border:0;border-radius:7px;padding:4px 6px;font:12px/1.2 inherit;font-weight:600;background:transparent;color:inherit;opacity:.68;cursor:pointer;transition:all .14s ease}",
    ".agp-wp-tab:hover{background:var(--agp-hover,rgba(90,120,170,.10));opacity:1}",
    ".agp-wp-tab.active{background:var(--agp-active,rgba(120,160,220,.20));opacity:1}",
    ".agp-wp-tab.wp-on::after{content:'';position:absolute;top:5px;right:8px;width:5px;height:5px;border-radius:50%;background:#38bdf8;box-shadow:0 0 4px rgba(56,189,248,.65)}",
    ".agp-wp-pane{display:none;flex-direction:column;gap:3px;padding:1px 2px 3px}",
    ".agp-wp-pane.open{display:flex}",
    ".agp-wp-grid{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:1px 4px}",
    ".agp-wp-theme-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;padding:1px 4px}",
    ".agp-wp-theme-grid .agp-wp-card{box-sizing:border-box;min-width:0;min-height:28px;padding:4px 6px;gap:5px;font-size:11.5px;line-height:1.2;position:relative}",
    ".agp-wp-enhanced .agp-wp-theme-grid{gap:6px;padding:5px 4px}",
    ".agp-wp-theme-grid .agp-wp-card.agp-wp-scene{padding:4px;gap:7px;border:1px solid var(--wp-edge);border-radius:8px;background:transparent;min-height:44px}",
    ".agp-wp-theme-grid .agp-wp-scene:is(:hover,:focus-visible){border-color:var(--wp-ink);background:var(--wp-wash)}",
    ".agp-wp-thumb{width:42%;max-width:58px;aspect-ratio:16/10;object-fit:cover;display:block;border-radius:5px;box-shadow:0 0 0 1px var(--wp-edge)}",
    ".agp-wp-theme-grid .agp-wp-card.agp-wp-scene.active{border-color:var(--wp-ink);color:var(--wp-ink);background:var(--wp-wash);font-weight:600}",
    ".agp-wp-theme-grid .agp-wp-scene.active::after{content:'✓';position:absolute;top:2px;left:2px;display:grid;place-items:center;border-radius:5px;color:var(--wp-wash);background:var(--wp-ink);width:15px;height:15px;font-size:11px;font-weight:700}",
    ".agp-wp-enhanced :is(.agp-wp-tab,.agp-wp-gtab,.agp-wp-pager-btn,.agp-wp-seg button,.agp-wp-card).active{color:var(--wp-ink);background:var(--wp-wash)}",
    ".agp-wp-enhanced .agp-wp-pager{padding:2px 4px;gap:4px}",
    ".agp-wp-enhanced .agp-wp-pager-btn{padding:5px 1px;border-color:transparent;opacity:.9}",
    ".agp-wp-enhanced .agp-wp-pager-btn.active{box-shadow:inset 0 -2px var(--wp-ink);border-radius:4px 4px 0 0}",
    ".agp-wp-enhanced .agp-wp-pager-btn.active::after,.agp-wp-enhanced .agp-wp-gtab.active::after{display:none}",
    ".agp-wp-enhanced .agp-wp-slider-row input[type='range']{accent-color:var(--wp-ink);height:15px}",
    ".agp-wp-enhanced .agp-wp-motion{grid-template-columns:repeat(3,minmax(0,1fr))}",
    ".agp-wp-enhanced .agp-wp-pane{gap:4px}",
    ".agp-wp-enhanced .agp-wp-tab.wp-on::after{background:var(--wp-ink);box-shadow:none}",
    "@media(max-height:640px){.agp-wp-enhanced .agp-wp-pane{gap:1px}.agp-wp-enhanced .agp-wp-theme-grid{gap:3px;padding:2px 4px}.agp-wp-enhanced .agp-wp-theme-grid .agp-wp-card.agp-wp-scene{min-height:30px;padding:2px}.agp-wp-enhanced .agp-wp-thumb{width:42px}.agp-wp-enhanced .agp-wp-slider-row{display:grid;grid-template-columns:108px 1fr;align-items:center;gap:8px}}",
    "@media(max-width:321px){.agp-wp-enhanced .agp-wp-thumb{width:30%}.agp-wp-enhanced .agp-wp-scene{gap:3px}}",
    ".agp-wp-pager{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:1px 4px 1px}",
    ".agp-wp-pager-btn{position:relative;border:1px solid var(--agp-border,rgba(20,40,70,.12));border-radius:6px;padding:3px 4px;font:10.5px/1.2 inherit;background:transparent;color:inherit;cursor:pointer;opacity:.76;text-align:center}",
    ".agp-wp-pager-btn:hover{background:var(--agp-hover,rgba(90,120,170,.12));opacity:1}",
    ".agp-wp-pager-btn.active{background:var(--agp-active,rgba(120,160,220,.20));border-color:transparent;font-weight:600;opacity:1}",
    ".agp-wp-pager-btn.has-cur::after{content:'';position:absolute;top:3px;right:4px;width:4px;height:4px;border-radius:50%;background:currentColor;opacity:.75}",
    ".agp-wp-gtabs{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:1px 4px}",
    ".agp-wp-gtab{position:relative;border:1px solid var(--agp-border,rgba(20,40,70,.10));border-radius:6px;padding:3px 4px;font:11px/1.2 inherit;background:transparent;color:inherit;opacity:.72;cursor:pointer;text-align:center}",
    ".agp-wp-gtab:hover{background:var(--agp-hover,rgba(90,120,170,.10));opacity:1}",
    ".agp-wp-gtab.active{background:var(--agp-active,rgba(120,160,220,.20));border-color:transparent;font-weight:600;opacity:1}",
    ".agp-wp-gtab.has-cur::after{content:'';position:absolute;top:3px;right:4px;width:4px;height:4px;border-radius:50%;background:currentColor;opacity:.75}",
    ".agp-wp-card{display:flex;align-items:center;gap:5px;padding:5px 6px;border:1px solid var(--agp-border,rgba(20,40,70,.10));border-radius:7px;background:transparent;color:inherit;font:11.5px/1.2 inherit;text-align:left;cursor:pointer;transition:background .12s ease,border-color .12s ease;min-width:0}",
    ".agp-wp-card:hover{background:var(--agp-hover,rgba(90,120,170,.10))}",
    ".agp-wp-card.active{background:var(--agp-active,rgba(120,160,220,.20));border-color:transparent;font-weight:600}",
    ".agp-wp-card .sw{width:11px;height:11px;border-radius:50%;flex:0 0 auto}",
    ".agp-wp-card .lbl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}",
    ".agp-wp-slider-row{display:flex;flex-direction:column;gap:2px;padding:2px 8px;font-size:11.5px}",
    ".agp-wp-slider-head{display:flex;justify-content:space-between;align-items:center;opacity:.82}",
    ".agp-wp-slider-row input[type='range']{width:100%;margin:0;accent-color:#4b7bec;cursor:pointer}",
    ".agp-wp-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:1px 6px}",
    ".agp-wp-seg button{border:1px solid var(--agp-border,rgba(20,40,70,.12));border-radius:7px;padding:4px 6px;font:11.5px/1.2 inherit;background:transparent;color:inherit;cursor:pointer;opacity:.78}",
    ".agp-wp-seg button.active{background:var(--agp-active,rgba(120,160,220,.20));border-color:transparent;font-weight:600;opacity:1}",
    ".agp-wp-actions{display:flex;gap:6px;padding:2px 6px}",
    ".agp-wp-btn{flex:1;border:1px solid var(--agp-border,rgba(20,40,70,.14));border-radius:7px;padding:4px 8px;font:11.5px/1.2 inherit;background:var(--agp-hover,rgba(90,120,170,.08));color:inherit;cursor:pointer;text-align:center}",
    ".agp-wp-btn:hover{background:var(--agp-active,rgba(120,160,220,.22))}",
    ".agp-wp-btn.danger{flex:0 0 auto;opacity:.82}",
    ".agp-wp-note{padding:2px 8px 2px;font-size:11px;line-height:1.4;opacity:.72;word-break:break-all}"
  ].join("");

  /** 彻底清扫 DOM 中所有历史/异常残留的壁纸节点，防止多个 #agp-wallpaper-root 叠加阻挡切换与调光 */
  function purgeStaleDom(keepRoot, keepStyle, keepInput) {
    try {
      var roots = document.querySelectorAll("#agp-wallpaper-root");
      for (var i = 0; i < roots.length; i++) {
        if (roots[i] !== keepRoot && roots[i].parentNode) roots[i].parentNode.removeChild(roots[i]);
      }
      var styles = document.querySelectorAll("#agp-wallpaper-style");
      for (var j = 0; j < styles.length; j++) {
        if (styles[j] !== keepStyle && styles[j].parentNode) styles[j].parentNode.removeChild(styles[j]);
      }
      var inputs = document.querySelectorAll("#agp-wallpaper-file");
      for (var k = 0; k < inputs.length; k++) {
        if (inputs[k] !== keepInput && inputs[k].parentNode) inputs[k].parentNode.removeChild(inputs[k]);
      }
    } catch (e) { /* ignore */ }
  }

  function ensureLayer() {
    if (destroyed) return;
    purgeStaleDom(rootEl, styleEl, fileInputEl);
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "agp-wallpaper-style";
      styleEl.textContent = WP_CSS;
      if (document.head) document.head.appendChild(styleEl);
    } else if (!styleEl.isConnected && document.head) {
      document.head.appendChild(styleEl);
    }
    if (!rootEl) {
      rootEl = document.createElement("div");
      rootEl.id = "agp-wallpaper-root";
      rootEl.setAttribute("aria-hidden", "true");
      canvasEl = document.createElement("canvas");
      canvasEl.className = "agp-wp-canvas";
      artImgEl = document.createElement("img");
      artImgEl.className = "agp-wp-art";
      artImgEl.alt = "";
      glCanvasEl = document.createElement("canvas");
      glCanvasEl.className = "agp-wp-gl";
      listen(glCanvasEl, "webglcontextlost", function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        glActive = false;
        glCanvasEl.classList.remove("show");
        if (artImgEl) artImgEl.style.visibility = "";
      });
      listen(glCanvasEl, "webglcontextrestored", function () {
        if (destroyed) return;
        destroyGlEngine();
        glFailed = false;
        if (state.enabled && state.animated) renderWallpaper(false);
      });
      veilEl = document.createElement("div");
      veilEl.className = "agp-wp-veil";
      fxCanvasEl = document.createElement("canvas");
      fxCanvasEl.className = "agp-wp-fx";
      fxCtx2d = null;
      imgEl = document.createElement("img");
      imgEl.className = "agp-wp-img";
      imgEl.alt = "";
      // 内联隐藏 SVG feColorMatrix：为静态省电或 WebGL2 不可用时的日景原画提供精确「宣纸柔夜」染色
      if (document.createElementNS) {
        try {
          var svgNs = "http://www.w3.org/2000/svg";
          svgNightEl = document.createElementNS(svgNs, "svg");
          svgNightEl.setAttribute("id", "agp-paper-night-svg");
          svgNightEl.setAttribute("aria-hidden", "true");
          svgNightEl.setAttribute("width", "0");
          svgNightEl.setAttribute("height", "0");
          svgNightEl.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
          var defsEl = document.createElementNS(svgNs, "defs");
          var filtEl = document.createElementNS(svgNs, "filter");
          filtEl.setAttribute("id", "agp-paper-night");
          filtEl.setAttribute("color-interpolation-filters", "sRGB");
          svgNightMatEl = document.createElementNS(svgNs, "feColorMatrix");
          svgNightMatEl.setAttribute("type", "matrix");
          svgNightMatEl.setAttribute("values", "1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0");
          filtEl.appendChild(svgNightMatEl);
          defsEl.appendChild(filtEl);
          svgNightEl.appendChild(defsEl);
          rootEl.appendChild(svgNightEl);
        } catch (e) { svgNightEl = svgNightMatEl = null; }
      }
      rootEl.appendChild(canvasEl);
      rootEl.appendChild(artImgEl);
      rootEl.appendChild(glCanvasEl);
      rootEl.appendChild(veilEl);
      rootEl.appendChild(fxCanvasEl);
      rootEl.appendChild(imgEl);
      if (document.body) document.body.appendChild(rootEl);
    } else if (!rootEl.isConnected && document.body) {
      document.body.appendChild(rootEl);
    }
    if (!fileInputEl) {
      fileInputEl = document.createElement("input");
      fileInputEl.id = "agp-wallpaper-file";
      fileInputEl.type = "file";
      fileInputEl.accept = "image/png,image/jpeg,image/webp,image/gif";
      fileInputEl.style.display = "none";
      fileInputEl.addEventListener("change", onFileChosen);
      if (document.body) document.body.appendChild(fileInputEl);
    } else if (!fileInputEl.isConnected && document.body) {
      document.body.appendChild(fileInputEl);
    }
  }

  /** 同步静态 <img> 宣纸柔夜 SVG feColorMatrix（与 GLSL applyPaperNight 同源亮度与色度参数） */
  function syncPaperNightMatrix(preset) {
    if (!svgNightMatEl) return false;
    var key = preset || "plum-snow";
    if (svgNightKey === key) return true;
    var cfg = NIGHT_PRESET_CFG[key] || [0.35, 0.46, 0.16, 0.60];
    var gain = cfg[0];
    var chroma = cfg[1];
    // 宣纸柔夜基础纸色 (paper) 与通道增益 (gain * tint)
    var pR = 0.088, pG = 0.112, pB = 0.145;
    var gR = gain * 0.88, gG = gain * 0.96, gB = gain * 1.12;
    var lr = 0.2126, lg = 0.7152, lb = 0.0722;
    // Mij = k*δij - (gain_i + k)*LUMA_j，bias_i = paper_i + gain_i
    var m = [
      chroma - (gR + chroma) * lr, -(gR + chroma) * lg, -(gR + chroma) * lb, 0, pR + gR,
      -(gG + chroma) * lr, chroma - (gG + chroma) * lg, -(gG + chroma) * lb, 0, pG + gG,
      -(gB + chroma) * lr, -(gB + chroma) * lg, chroma - (gB + chroma) * lb, 0, pB + gB,
      0, 0, 0, 1, 0
    ];
    svgNightMatEl.setAttribute("values", m.map(function (v) { return v.toFixed(4); }).join(" "));
    svgNightKey = key;
    return true;
  }

  function renderWallpaper(forceRedraw) {
    if (destroyed) return;
    ensureLayer();
    if (!rootEl || !document.body) return;
    var on = Boolean(state.enabled || previewPreset);
    var dark = isDark();
    var themeStr = dark ? "dark" : "light";
    rootEl.classList.toggle("on", on);
    rootEl.toggleAttribute("data-gentle", state.gentle);
    if (rootEl.getAttribute("data-mode") !== state.mode) rootEl.setAttribute("data-mode", state.mode);
    if (rootEl.getAttribute("data-theme") !== themeStr) rootEl.setAttribute("data-theme", themeStr);

    if (currentSkinId() === "wallpaper-match") window.AgpSkins.invalidate();
    if (!on) {
      document.body.removeAttribute("data-agp-wp-on");
      document.body.removeAttribute("data-agp-wp-clear");
      document.body.removeAttribute("data-agp-wp-theme");
      clearLayoutMarks();
      lastSideW = -1;
      glActive = false;
      stopFxLoop();
      if (canvasEl) canvasEl.classList.remove("show");
      if (artImgEl) { artImgEl.classList.remove("show"); artImgEl.style.visibility = ""; }
      if (glCanvasEl) glCanvasEl.classList.remove("show");
      if (fxCanvasEl) fxCanvasEl.classList.remove("show");
      if (imgEl) imgEl.classList.remove("show");
      return;
    }

    if (document.body.getAttribute("data-agp-wp-on") !== "1") document.body.setAttribute("data-agp-wp-on", "1");
    if (document.body.getAttribute("data-agp-wp-theme") !== themeStr) document.body.setAttribute("data-agp-wp-theme", themeStr);

    if (state.mode === "clear") {
      if (document.body.getAttribute("data-agp-wp-clear") !== "1") document.body.setAttribute("data-agp-wp-clear", "1");
      // 透明度越高 -> 覆盖层越透明（壁纸越清晰）
      var scrim = Math.max(0.18, Math.min(0.92, 1 - state.opacity * 0.85)).toFixed(2);
      if (document.body.style.getPropertyValue("--agp-wp-scrim") !== scrim) {
        document.body.style.setProperty("--agp-wp-scrim", scrim);
      }
      if (rootEl.style.opacity !== "1") rootEl.style.opacity = "1";
    } else {
      if (document.body.hasAttribute("data-agp-wp-clear")) document.body.removeAttribute("data-agp-wp-clear");
      var opStr = state.opacity.toFixed(2);
      if (rootEl.style.opacity !== opStr) rootEl.style.opacity = opStr;
    }

    var isScroll = (previewPreset || state.preset !== "custom") && groupOfPreset(effectivePreset()) === "chinese";
    rootEl.toggleAttribute("data-scroll-art", Boolean(isScroll));
    var sideW = syncLayoutTargets(true);
    if (sideW !== lastSideW) {
      lastSideW = sideW;
      glStateDirty = true;
      rootEl.style.setProperty("--agp-wp-side-w", sideW + "px");
      rootEl.setAttribute("data-has-sidebar", sideW > 0 ? "1" : "0");
    }

    var filterCss = state.blur > 0 ? ("blur(" + state.blur.toFixed(1) + "px)") : "none";
    // 模糊时轻度放大图层，配合容器 overflow:hidden 彻底消除边缘虚化白/暗边
    var blurScaleCss = state.blur > 0 ? ("scale(" + (1 + state.blur * 0.006).toFixed(3) + ")") : "none";
    var useCustom = !previewPreset && state.preset === "custom" && Boolean(state.customUrl);

    if (useCustom) {
      canvasEl.classList.remove("show");
      if (artImgEl) { artImgEl.classList.remove("show"); artImgEl.style.visibility = ""; }
      if (glCanvasEl) glCanvasEl.classList.remove("show");
      if (fxCanvasEl) fxCanvasEl.classList.remove("show");
      glActive = false;
      artActiveKey = "";
      artActiveSource = "custom";
      stopFxLoop();
      imgEl.classList.add("show");
      if (imgEl.src !== state.customUrl) imgEl.src = state.customUrl;
      imgEl.style.objectFit = state.fit === "contain" ? "contain" : "cover";
      imgEl.style.filter = filterCss;
      imgEl.style.transform = blurScaleCss;
      return;
    }

    imgEl.classList.remove("show");

    var w = Math.max(320, window.innerWidth || 1280);
    var h = Math.max(240, window.innerHeight || 800);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var preset = effectivePreset();

    // 交响主题使用原画与 Canvas 光效，中式原画另叠加 WebGL 局部形变。
    var artInfo = resolveChineseArt(preset, dark);
    if (artInfo && artImgEl) {
      canvasEl.classList.remove("show");
      artImgEl.classList.add("show");
      if (artImgEl.src !== artInfo.url) {
        artImgEl.src = artInfo.url;
        if (!previewPreset && artActiveKey && artActiveKey !== artInfo.key && !prefersReducedMotion() && rootEl.animate) {
          var strength = Number(rootEl.style.opacity);
          rootEl.animate([{opacity: strength * 0.68}, {opacity: strength}], {duration: 260, easing: "ease-out"});
        }
      }
      var artFilter = filterCss;
      if (artInfo.paperNight && dark) {
        var useSvgNight = syncPaperNightMatrix(preset);
        var nightCss = useSvgNight
          ? "url(#agp-paper-night)"
          : "invert(0.88) hue-rotate(180deg) saturate(0.72) contrast(0.78) brightness(0.76)";
        artFilter = state.blur > 0 ? (nightCss + " " + filterCss) : nightCss;
      } else if (artInfo.synthDark) {
        artFilter = (state.blur > 0 ? (filterCss + " ") : "") + "invert(0.89) hue-rotate(180deg) saturate(1.18) contrast(1.06) brightness(0.90)";
      }
      artImgEl.style.objectPosition = preset === "star-symphony" ? "93% 20%" : "";
      artImgEl.style.filter = artFilter;
      artImgEl.style.transform = blurScaleCss;
      artActiveKey = artInfo.key;
      artActiveSource = artInfo.source;
      syncGlLayer(w, h, preset, dark, artInfo, filterCss, blurScaleCss);
      syncFxLayer(w, h, preset, dark, filterCss, blurScaleCss);
      return;
    }

    if (artImgEl) { artImgEl.classList.remove("show"); artImgEl.style.visibility = ""; }
    if (glCanvasEl) glCanvasEl.classList.remove("show");
    glActive = false;
    artActiveKey = "";
    artActiveSource = "vector";
    canvasEl.classList.add("show");
    canvasEl.style.filter = filterCss;
    canvasEl.style.transform = blurScaleCss;

    var key = preset + "|" + (dark ? "d" : "l") + "|" + w + "x" + h + "@" + dpr;
    if (forceRedraw || key !== lastDrawKey) {
      lastDrawKey = key;
      canvasEl.width = Math.round(w * dpr);
      canvasEl.height = Math.round(h * dpr);
      var g = canvasEl.getContext("2d");
      if (g) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, w, h);
        if (PAPER_NIGHT_FALLBACK[preset]) drawSongPlaceholder(g, w, h, preset, dark);
        else if (preset === "ink-koi") drawInkKoiScroll(g, w, h, dark);
        else if (preset === "bamboo-wind") drawBambooScroll(g, w, h, dark);
        else if (preset === "peach-blossom") drawPeachScroll(g, w, h, dark);
        else if (preset === "rain-ripple") drawRainRippleScroll(g, w, h, dark);
        else if (preset === "first-snow") drawFirstSnowScroll(g, w, h, dark);
        else if (preset === "firefly") drawFireflyScroll(g, w, h, dark);
        else if (preset === "aurora") drawAuroraScroll(g, w, h, dark);
        else if (preset === "halloween") drawHalloweenScroll(g, w, h, dark);
        else if (preset === "matrix") drawMatrixScroll(g, w, h, dark);
        else if (preset === "cyberpunk") drawCyberpunkScroll(g, w, h, dark);
        else drawInkWashScroll(g, w, h, dark);
      }
    }
    syncFxLayer(w, h, preset, dark, filterCss, blurScaleCss);
  }

  /* ---------------- 本地图片上传 ---------------- */

  function onFileChosen() {
    var files = fileInputEl && fileInputEl.files;
    if (!files || !files.length) return;
    var file = files[0];
    fileInputEl.value = "";
    if (!isAllowedImageFile(file)) {
      setStatus("仅支持 PNG / JPEG / WebP / GIF 格式图片。", 0);
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setStatus("图片超过 12 MB 上限，请压缩后重试。", 0);
      return;
    }
    userTouched = true;
    var prevState = {
      hasCustom: state.hasCustom,
      customName: state.customName,
      preset: state.preset,
      enabled: state.enabled
    };
    var objUrl = URL.createObjectURL(file);
    setCustomObjectUrl(objUrl);
    state.hasCustom = true;
    state.customName = file.name || "custom-wallpaper";
    state.preset = "custom";
    state.enabled = true;
    ckWrite();
    renderWallpaper(true);
    setStatus("正在保存至本地…", 0);

    var reader = new FileReader();
    reader.onerror = function () {
      setCustomObjectUrl("");
      state.hasCustom = prevState.hasCustom;
      state.customName = prevState.customName;
      state.preset = prevState.preset;
      state.enabled = prevState.enabled;
      ckWrite();
      renderWallpaper(true);
      setStatus("读取本地图片失败，请检查文件权限后重试。", 0);
    };
    reader.onload = function () {
      var dataUrl = String(reader.result || "");
      bridgeCall("/v1/wallpaper", {
        method: "POST",
        body: {
          dataUrl: dataUrl,
          name: state.customName,
          config: {
            enabled: state.enabled,
            preset: state.preset,
            opacity: state.opacity,
            blur: state.blur,
            mode: state.mode,
            fit: state.fit,
            gentle: state.gentle,
            animated: state.animated
          }
        }
      }).then(function (res) {
        if (res && res.ok) {
          setStatus("已持久化保存，重启客户端自动恢复。", 4000);
        } else if (res && res.status === 415) {
          setStatus("图片内容格式不受支持，仅限 PNG / JPEG / WebP / GIF。", 0);
        } else {
          setStatus("当前会话已生效；重启客户端一次后将开启跨重启持久化保存。", 6000);
        }
      }).catch(function () {
        setStatus("当前会话已生效；重启客户端一次后将开启跨重启持久化保存。", 6000);
      });
    };
    reader.readAsDataURL(file);
  }

  /* ---------------- 菜单集成（复用 .agp-skin-menu，纯 DOM API，无 innerHTML） ---------------- */

  function repositionMenu(menu) {
    if (!menu || !menu.classList.contains("open")) return;
    var btn = document.getElementById("agp-skin-toggle");
    if (!btn) return;
    try {
      var r = btn.getBoundingClientRect();
      var mw = menu.offsetWidth || 246;
      var mh = menu.offsetHeight || 340;
      var left = Math.max(8, Math.min((window.innerWidth || 1280) - mw - 8, r.right - mw));
      var top = r.bottom + 8;
      if (top + mh > (window.innerHeight || 800) - 8) top = Math.max(8, r.top - mh - 8);
      menu.style.left = Math.round(left) + "px";
      menu.style.top = Math.round(top) + "px";
    } catch (e) { /* ignore */ }
  }

  // 临时试看完全独立于已保存的开关、壁纸和输入框皮肤。
  function clearPreview(redraw) {
    if (previewTimer) window.clearTimeout(previewTimer);
    previewTimer = 0;
    if (!previewPreset) return;
    previewPreset = "";
    if (redraw) renderWallpaper(false);
  }

  function bindArtPreview(card, preset, menu) {
    function start() {
      clearPreview(true);
      if (state.enabled && state.preset !== "custom" && effectivePreset() === preset) return;
      previewTimer = window.setTimeout(function () {
        previewTimer = 0;
        if (destroyed || !card.isConnected || !menu.classList.contains("open") || state.activeTab !== "wallpaper") return;
        previewPreset = preset;
        renderWallpaper(false);
      }, 210);
    }
    card.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") start(); });
    card.addEventListener("pointerleave", function () { clearPreview(true); });
    card.addEventListener("focus", function () { if (card.matches(":focus-visible")) start(); });
    card.addEventListener("blur", function () { clearPreview(true); });
  }

  function buildWallpaperPane(menu) {
    var pane = document.createElement("div");
    pane.className = "agp-wp-pane" + (state.activeTab === "wallpaper" ? " open" : "");

    // 1) 总开关
    var toggleRow = document.createElement("button");
    toggleRow.type = "button";
    toggleRow.className = "row" + (state.enabled ? " active" : "");
    var tIco = document.createElement("span");
    tIco.className = "ico";
    tIco.textContent = state.enabled ? "◉" : "○";
    var tTxt = document.createElement("span");
    tTxt.textContent = state.enabled ? "壁纸已开启" : "开启背景壁纸";
    toggleRow.setAttribute("aria-pressed", String(state.enabled));
    toggleRow.appendChild(tIco);
    toggleRow.appendChild(tTxt);
    toggleRow.addEventListener("click", function (e) {
      e.stopPropagation();
      userTouched = true;
      state.enabled = !state.enabled;
      saveConfig();
      renderWallpaper(true);
      enhanceMenu(menu);
    });
    var controls = document.createElement("div");
    controls.className = "agp-wp-controls";
    var peek = document.createElement("button");
    peek.type = "button";
    peek.className = "agp-wp-btn agp-wp-peek";
    peek.textContent = "看全景";
    peek.disabled = !state.enabled;
    peek.title = "暂时收起面板，查看当前壁纸";
    peek.addEventListener("click", function (e) {
      e.stopPropagation();
      var folded = menu.classList.toggle("agp-wp-folded");
      peek.textContent = folded ? "返回装扮" : "看全景";
      peek.title = folded ? "返回壁纸设置" : "暂时收起面板，查看当前壁纸";
      repositionMenu(menu);
    });
    controls.appendChild(toggleRow);
    controls.appendChild(peek);
    pane.appendChild(controls);

    var sep1 = document.createElement("div");
    sep1.className = "sep";
    pane.appendChild(sep1);

    // 2) 置顶快捷行：跟随当前皮肤 + 我的本地图片
    function createPresetCard(p) {
      var card = document.createElement("button");
      card.type = "button";
      var active = state.enabled && state.preset === p.id;
      card.className = "agp-wp-card" + (active ? " active" : "");
      card.setAttribute("data-wp-preset", p.id);
      card.setAttribute("role", "radio");
      card.setAttribute("aria-checked", active ? "true" : "false");
      var sw = document.createElement("span");
      sw.className = "sw";
      sw.style.background = p.swatch;
      var lbl = document.createElement("span");
      lbl.className = "lbl";
      lbl.textContent = p.id === "custom" && state.customName ? state.customName.slice(0, 10) : p.name;
      if (p.id === "custom" && state.customName) card.title = "本地图片: " + state.customName;
      else if (p.skinName) card.title = "适配皮肤: " + p.skinName;
      else if (p.id === "follow") {
        var curMeta = PRESET_MAP[effectivePreset()];
        card.title = "自动跟随当前皮肤（当前: " + (curMeta ? curMeta.name : "淡墨山水卷") + "）";
      }
      var thumbs = window.__AGP_WP_INLINE_ART__;
      var thumb = p.group === "chinese" && thumbs && thumbs[p.id + (isDark() ? ":dark" : ":light")];
      if (thumb) {
        sw = document.createElement("img");
        sw.alt = "";
        sw.className = "agp-wp-thumb";
        sw.src = thumb;
        card.classList.add("agp-wp-scene");
        card.title = p.name + " · 悬停预览，点击应用";
        bindArtPreview(card, p.id, menu);
      }
      if (p.id === "follow" && currentSkinId() === "wallpaper-match") {
        card.disabled = true;
        card.title = "输入框正在跟随壁纸。在动效皮肤中选择固定样式后可反向跟随。";
      }
      card.appendChild(sw);
      card.appendChild(lbl);
      card.addEventListener("click", function (e) {
        e.stopPropagation();
        clearPreview(false);
        if (p.id === "custom" && !state.customUrl) {
          if (fileInputEl) fileInputEl.click();
          return;
        }
        userTouched = true;
        state.preset = p.id;
        if (p.group) state.activeGroup = p.group;
        state.enabled = true;
        saveConfig();
        renderWallpaper(true);
        enhanceMenu(menu);
      });
      return card;
    }

    var quickGrid = document.createElement("div");
    quickGrid.className = "agp-wp-grid";
    for (var qi = 0; qi < QUICK_PRESETS.length; qi++) {
      quickGrid.appendChild(createPresetCard(QUICK_PRESETS[qi]));
    }
    pane.appendChild(quickGrid);

    // 2.5) 三分组切换标签（中式意境 / 经典自然 / 西式科幻），保持菜单紧凑零滚轮误关闭
    var curEff = effectivePreset();
    var curGroup = state.activeGroup || groupOfPreset(state.preset === "custom" ? curEff : curEff);
    var gtabs = document.createElement("div");
    gtabs.className = "agp-wp-gtabs";
    for (var gi = 0; gi < GROUPS.length; gi++) {
      (function (grp) {
        var gb = document.createElement("button");
        gb.type = "button";
        var isCur = state.enabled && state.preset !== "custom" && groupOfPreset(curEff) === grp.id;
        gb.className = "agp-wp-gtab" + (curGroup === grp.id ? " active" : "") + (isCur ? " has-cur" : "");
        gb.setAttribute("data-wp-group", grp.id);
        gb.textContent = grp.label;
        gb.addEventListener("click", function (e) {
          e.stopPropagation();
          state.activeGroup = grp.id;
          enhanceMenu(menu);
        });
        gtabs.appendChild(gb);
      })(GROUPS[gi]);
    }
    pane.appendChild(gtabs);

    // 当前分组下的专属壁纸卡片：16 套中式意境采用 3 页胶囊分页（经典五景 5 / 宋韵六景 6 / 雅韵五景 5），全分辨率恒定紧凑零滚动
    var groupItems = [];
    for (var i = 0; i < THEME_PRESETS.length; i++) {
      if (THEME_PRESETS[i].group === curGroup) groupItems.push(THEME_PRESETS[i]);
    }
    var cnPages = [
      { id: 0, label: "经典五景", start: 0, end: 5 },
      { id: 1, label: "宋韵六景", start: 5, end: 11 },
      { id: 2, label: "雅韵五景", start: 11, end: groupItems.length }
    ];
    var useCnPager = curGroup === "chinese" && groupItems.length > 6;
    var showItems = groupItems;
    var pageIdx = 0;
    var curCnPage = -1;
    if (useCnPager) {
      for (var ci0 = 0; ci0 < groupItems.length; ci0++) {
        if (groupItems[ci0].id === curEff) {
          curCnPage = ci0 < 5 ? 0 : (ci0 < 11 ? 1 : 2);
          break;
        }
      }
      if (state.chinesePage < 0 || state.chinesePage > 2) {
        state.chinesePage = curCnPage >= 0 ? curCnPage : 0;
      }
      pageIdx = state.chinesePage;
      showItems = groupItems.slice(cnPages[pageIdx].start, cnPages[pageIdx].end);
      var pager = document.createElement("div");
      pager.className = "agp-wp-pager";
      for (var pi3 = 0; pi3 < cnPages.length; pi3++) {
        (function (pg) {
          var pb = document.createElement("button");
          pb.type = "button";
          var hasHere = state.enabled && state.preset !== "custom" && curCnPage === pg.id;
          pb.className = "agp-wp-pager-btn" + (pageIdx === pg.id ? " active" : "") + (hasHere ? " has-cur" : "");
          pb.setAttribute("data-wp-pager", String(pg.id));
          pb.setAttribute("aria-pressed", String(pageIdx === pg.id));
          pb.textContent = pg.label;
          pb.addEventListener("click", function (e) {
            e.stopPropagation();
            state.chinesePage = pg.id;
            enhanceMenu(menu);
          });
          pager.appendChild(pb);
        })(cnPages[pi3]);
      }
      pane.appendChild(pager);
    }
    var grid = document.createElement("div");
    grid.className = "agp-wp-theme-grid";
    grid.setAttribute("role", "radiogroup");
    for (var gi2 = 0; gi2 < showItems.length; gi2++) {
      grid.appendChild(createPresetCard(showItems[gi2]));
    }
    pane.appendChild(grid);

    // 3) 上传 / 清除本地图片
    var acts = document.createElement("div");
    acts.className = "agp-wp-actions";
    var upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "agp-wp-btn";
    upBtn.textContent = state.hasCustom ? "更换本地图片…" : "上传本地图片…";
    upBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (fileInputEl) fileInputEl.click();
    });
    acts.appendChild(upBtn);

    if (state.hasCustom) {
      var clrBtn = document.createElement("button");
      clrBtn.type = "button";
      clrBtn.className = "agp-wp-btn danger";
      clrBtn.textContent = "清除";
      clrBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        userTouched = true;
        setCustomObjectUrl("");
        state.hasCustom = false;
        state.customName = "";
        if (state.preset === "custom") state.preset = "follow";
        ckWrite();
        bridgeCall("/v1/wallpaper", { method: "POST", body: { clearCustom: true, config: { preset: state.preset } } }).catch(function () {});
        renderWallpaper(true);
        setStatus("已清除本地图片", 3500);
      });
      acts.appendChild(clrBtn);
    }
    if (state.hasCustom) pane.appendChild(acts);

    var sep2 = document.createElement("div");
    sep2.className = "sep";
    pane.appendChild(sep2);

    function syncToggleVisual() {
      peek.disabled = !state.enabled;
      toggleRow.setAttribute("aria-pressed", String(state.enabled));
      toggleRow.classList.toggle("active", state.enabled);
      tIco.textContent = state.enabled ? "◉" : "○";
      tTxt.textContent = state.enabled ? "壁纸已开启" : "开启背景壁纸";
      var wpTabBtn = menu.querySelector(".agp-wp-tab:nth-child(2)");
      if (wpTabBtn) wpTabBtn.classList.toggle("wp-on", state.enabled);
    }

    // 4) 壁纸强度滑块
    var opRow = document.createElement("div");
    opRow.className = "agp-wp-slider-row";
    var opVal = document.createElement("span");
    opVal.textContent = Math.round(state.opacity * 100) + "%";
    var opHead = document.createElement("div");
    opHead.className = "agp-wp-slider-head";
    var opLbl = document.createElement("span");
    opLbl.textContent = "壁纸强度";
    opHead.appendChild(opLbl);
    opHead.appendChild(opVal);
    var opInput = document.createElement("input");
    opInput.type = "range";
    opInput.setAttribute("aria-label", "壁纸强度");
    opInput.min = "5";
    opInput.max = "90";
    opInput.step = "1";
    opInput.value = String(Math.round(state.opacity * 100));
    opInput.addEventListener("input", function (e) {
      e.stopPropagation();
      userTouched = true;
      state.opacity = Number(opInput.value) / 100;
      opVal.textContent = opInput.value + "%";
      if (!state.enabled) {
        state.enabled = true;
        syncToggleVisual();
      }
      renderWallpaper(false);
    });
    opInput.addEventListener("change", function (e) {
      e.stopPropagation();
      saveConfig();
    });
    opRow.appendChild(opHead);
    opRow.appendChild(opInput);
    pane.appendChild(opRow);

    // 5) 柔和模糊滑块
    var blRow = document.createElement("div");
    blRow.className = "agp-wp-slider-row";
    var blVal = document.createElement("span");
    blVal.textContent = state.blur.toFixed(0) + " px";
    var blHead = document.createElement("div");
    blHead.className = "agp-wp-slider-head";
    var blLbl = document.createElement("span");
    blLbl.textContent = "柔和模糊";
    blHead.appendChild(blLbl);
    blHead.appendChild(blVal);
    var blInput = document.createElement("input");
    blInput.type = "range";
    blInput.setAttribute("aria-label", "柔和模糊");
    blInput.min = "0";
    blInput.max = "12";
    blInput.step = "1";
    blInput.value = String(Math.round(state.blur));
    blInput.addEventListener("input", function (e) {
      e.stopPropagation();
      userTouched = true;
      state.blur = Number(blInput.value);
      blVal.textContent = blInput.value + " px";
      if (!state.enabled) {
        state.enabled = true;
        syncToggleVisual();
      }
      renderWallpaper(false);
    });
    blInput.addEventListener("change", function (e) {
      e.stopPropagation();
      saveConfig();
    });
    blRow.appendChild(blHead);
    blRow.appendChild(blInput);
    pane.appendChild(blRow);

    // 6) 显示模式切换：墨韵融合 vs 清透底层
    var modeSeg = document.createElement("div");
    modeSeg.className = "agp-wp-seg";
    var modes = [["blend", "墨韵融合"], ["clear", "清透底层"]];
    for (var mi = 0; mi < modes.length; mi++) {
      (function (m) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = state.mode === m[0] ? "active" : "";
        b.textContent = m[1];
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          userTouched = true;
          state.mode = m[0];
          saveConfig();
          renderWallpaper(true);
          enhanceMenu(menu);
        });
        modeSeg.appendChild(b);
      })(modes[mi]);
    }
    pane.appendChild(modeSeg);

    // 6.5) 动态意境 vs 静态省电切换（切后台自动休眠）
    if (!(state.preset === "custom" && state.hasCustom)) {
      var animSeg = document.createElement("div");
      animSeg.className = "agp-wp-seg";
      animSeg.classList.add("agp-wp-motion");
      var anims = [["normal", "动态意境"], ["gentle", "轻动省电"], ["off", "静态"]];
      var level = state.animated ? (state.gentle ? "gentle" : "normal") : "off";
      for (var ai = 0; ai < anims.length; ai++) {
        (function (am) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = level === am[0] ? "active" : "";
          b.setAttribute("aria-pressed", String(level === am[0]));
          b.textContent = am[1];
          b.addEventListener("click", function (e) {
            e.stopPropagation();
            userTouched = true;
            state.gentle = am[0] === "gentle";
            state.animated = am[0] !== "off";
            if (state.animated) state.enabled = true;
            saveConfig();
            renderWallpaper(false);
            enhanceMenu(menu);
          });
          animSeg.appendChild(b);
        })(anims[ai]);
      }
      pane.appendChild(animSeg);
    }

    // 7) 本地图片填充方式
    if (state.preset === "custom" && state.hasCustom) {
      var fitSeg = document.createElement("div");
      fitSeg.className = "agp-wp-seg";
      var fits = [["cover", "铺满窗口"], ["contain", "完整居中"]];
      for (var fi = 0; fi < fits.length; fi++) {
        (function (ft) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = state.fit === ft[0] ? "active" : "";
          b.textContent = ft[1];
          b.addEventListener("click", function (e) {
            e.stopPropagation();
            userTouched = true;
            state.fit = ft[0];
            saveConfig();
            renderWallpaper(false);
            enhanceMenu(menu);
          });
          fitSeg.appendChild(b);
        })(fits[fi]);
      }
      pane.appendChild(fitSeg);
    }

    var statusText = state.statusText;
    if (!statusText && state.enabled && state.preset !== "custom" && bridgeAssets && isDark()) {
      var darkKey = effectivePreset() + ":dark";
      if (PAPER_NIGHT_FALLBACK[effectivePreset()] && !artBlobUrls[darkKey] && bridgeAssets.indexOf(darkKey) < 0) {
        statusText = "当前使用柔夜效果。重启 Antigravity 后可加载独立夜景。";
      }
    }
    if (statusText) {
      var note = document.createElement("div");
      note.className = "agp-wp-note";
      note.textContent = statusText;
      pane.appendChild(note);
    }
    return pane;
  }

  function enhanceMenu(menu) {
    if (!menu) return;
    clearPreview(true);
    menu.classList.remove("agp-wp-folded");
    // 重建面板前记录当前焦点，重建后恢复，避免键盘/点击操作中断
    var focusKey = null;
    var activeEl = document.activeElement;
    if (activeEl && menu.contains(activeEl)) {
      if (activeEl.getAttribute("data-wp-preset")) focusKey = ["data-wp-preset", activeEl.getAttribute("data-wp-preset")];
      else if (activeEl.getAttribute("data-wp-group")) focusKey = ["data-wp-group", activeEl.getAttribute("data-wp-group")];
      else if (activeEl.getAttribute("data-wp-pager")) focusKey = ["data-wp-pager", activeEl.getAttribute("data-wp-pager")];
    }
    menu.classList.add("agp-wp-enhanced");
    menu.setAttribute("data-wp-dark", isDark() ? "1" : "0");
    // 清理之前注入的标签与壁纸面板（避免重复）
    var oldTabs = menu.querySelector(".agp-wp-tabs");
    if (oldTabs) oldTabs.remove();
    var oldPane = menu.querySelector(".agp-wp-pane");
    if (oldPane) oldPane.remove();

    var head = menu.querySelector(".head");
    if (head) {
      var titleSpan = head.querySelector("span");
      if (titleSpan) titleSpan.textContent = "视觉装扮";
    }
    // 联动皮肤使用宿主原生选择和持久化流程，放在动效页首行以便发现。
    var matchRow = Array.prototype.find.call(menu.querySelectorAll(".row[role='menuitemradio']"), function (row) {
      return row.querySelector("span:nth-child(2)") && row.querySelector("span:nth-child(2)").textContent === "跟随壁纸";
    });
    if (matchRow) {
      matchRow.setAttribute("data-wp-match", "1");
      matchRow.title = "开启中式意境壁纸后，输入框会显示对应的配色和边饰。";
      if (head && head.nextSibling !== matchRow) menu.insertBefore(matchRow, head.nextSibling);
    }
    var skinNodes = [];
    for (var i = 0; i < menu.children.length; i++) {
      var ch = menu.children[i];
      if (ch !== head) skinNodes.push(ch);
    }

    var tabs = document.createElement("div");
    tabs.className = "agp-wp-tabs";
    var tSkin = document.createElement("button");
    tSkin.type = "button";
    tSkin.className = "agp-wp-tab" + (state.activeTab === "skin" ? " active" : "");
    tSkin.textContent = "动效皮肤";
    var tWp = document.createElement("button");
    tWp.type = "button";
    tWp.className = "agp-wp-tab" + (state.activeTab === "wallpaper" ? " active" : "") + (state.enabled ? " wp-on" : "");
    tWp.textContent = "背景壁纸";

    function syncVisibility() {
      var showWp = state.activeTab === "wallpaper";
      if (!showWp) clearPreview(true);
      tSkin.classList.toggle("active", !showWp);
      tWp.classList.toggle("active", showWp);
      for (var j = 0; j < skinNodes.length; j++) {
        skinNodes[j].style.display = showWp ? "none" : "";
      }
      pane.classList.toggle("open", showWp);
      repositionMenu(menu);
    }

    tSkin.addEventListener("click", function (e) {
      e.stopPropagation();
      state.activeTab = "skin";
      syncVisibility();
    });
    tWp.addEventListener("click", function (e) {
      e.stopPropagation();
      state.activeTab = "wallpaper";
      syncVisibility();
    });
    tabs.appendChild(tSkin);
    tabs.appendChild(tWp);

    var pane = buildWallpaperPane(menu);
    if (head && head.nextSibling) menu.insertBefore(tabs, head.nextSibling);
    else menu.appendChild(tabs);
    menu.appendChild(pane);
    syncVisibility();
    if (focusKey) {
      var restoreEl = pane.querySelector("[" + focusKey[0] + "='" + focusKey[1] + "']");
      if (restoreEl && typeof restoreEl.focus === "function") {
        try { restoreEl.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      }
    }
  }

  function refreshOpenMenu() {
    var menu = document.querySelector(".agp-skin-menu.open");
    if (menu) enhanceMenu(menu);
  }

  function watchSkinMenu() {
    var menu = document.querySelector(".agp-skin-menu");
    if (!menu || menu === observedMenu || !window.MutationObserver) return;
    if (menuObs) menuObs.disconnect();
    clearPreview(true);
    observedMenu = menu;
    menuObs = new MutationObserver(function () {
      if (!menu.classList.contains("open")) {
        clearPreview(true);
        if (menu.classList.contains("agp-wp-folded")) menu.classList.remove("agp-wp-folded");
        return;
      }
      if (menu.classList.contains("open") && !menu.querySelector(".agp-wp-tabs")) {
        enhanceMenu(menu);
      }
    });
    menuObs.observe(menu, { attributes: true, attributeFilter: ["class"] });
    if (menu.classList.contains("open") && !menu.querySelector(".agp-wp-tabs")) {
      enhanceMenu(menu);
    }
  }

  /* ---------------- 生命周期与监听 ---------------- */

  var saved = ckRead();
  if (saved) {
    state.enabled = saved.enabled;
    state.preset = saved.preset;
    state.opacity = saved.opacity;
    state.blur = saved.blur;
    state.mode = saved.mode;
    state.fit = saved.fit;
    state.gentle = saved.gentle;
    if (typeof saved.animated === "boolean") state.animated = saved.animated;
  }

  // 启动伊始先清扫任何历史异常残留的僵尸图层
  purgeStaleDom(null, null, null);
  ensureLayer();

  function checkSkinFollowNow() {
    var sid = currentSkinId();
    if (sid !== lastSkin) {
      lastSkin = sid;
      if (state.preset === "follow") {
        state.activeGroup = "";
        if (state.enabled) renderWallpaper(true);
      }
    }
  }

  // 捕获阶段监听双星芒按钮与皮肤切换项点击：增强菜单 + 0ms 瞬时皮肤壁纸联动
  listen(document, "click", function (e) {
    var target = e.target;
    if (!target || !target.closest) return;
    if (target.closest("#agp-skin-toggle")) {
      state.chinesePage = -1;
      window.setTimeout(function () {
        watchSkinMenu();
        var menu = document.querySelector(".agp-skin-menu.open");
        if (menu) enhanceMenu(menu);
      }, 0);
      return;
    }
    if (target.closest("[data-wp-match]") && state.preset === "follow") {
      // 从“壁纸跟随皮肤”反向切换时，把当前画面固定下来，避免双方循环选择。
      state.preset = effectivePreset();
      userTouched = true;
      saveConfig();
    }
    if (target.closest(".agp-skin-menu .row")) {
      window.setTimeout(checkSkinFollowNow, 0);
      return;
    }
    // 任意工具栏点击（如收起/展开左侧导航栏）后合并防抖检查侧栏宽度变化
    if (state.enabled) {
      if (clickLayoutTimer) window.clearTimeout(clickLayoutTimer);
      clickLayoutTimer = window.setTimeout(function () {
        clickLayoutTimer = 0;
        if (!destroyed && state.enabled && syncLayoutTargets(false) !== lastSideW) renderWallpaper(false);
      }, 220);
    }
  }, true);

  listen(window, "pointermove", function (e) {
    if (!fxRaf || !fxState || fxState.preset !== "ink-koi" || e.pointerType !== "mouse" || e.buttons) return;
    if (e.target && e.target.closest && e.target.closest(".agp-skin-menu, [data-agp-wp-sidebar], [data-testid='agent-input-box']")) return;
    touchPond(fxState, e.clientX, e.clientY, e.timeStamp);
  }, { passive: true });

  // 窗口失焦时自适应降频至 10fps 节能，重新聚焦瞬间恢复 30fps 流畅渲染
  listen(window, "blur", function () { winFocused = false; clearPreview(true); });
  listen(window, "focus", function () {
    winFocused = true;
    lastFxAt = 0;
  });

  listen(window, "agp-symphony-note", function () {
    if (state.enabled && state.animated && fxState && fxState.preset === "star-symphony") fxState.pulse = 1;
  });

  listen(window, "agp-symphony-chord", function () {
    if (state.enabled && state.animated && fxState && fxState.preset === "star-symphony") fxState.chord = 0;
  });

  // 窗口尺寸变化时节流重绘矢量画卷
  listen(window, "resize", function () {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      resizeTimer = 0;
      renderWallpaper(true);
    }, 120);
  });

  // 桌面桥就绪后重新核对可用的原画档位。
  listen(window, "agp-bridge-ready", function () {
    artGen++;
    bridgeHydrated = false;
    bridgeAssets = null;
    artFetching = {};
    artBridgeMiss = {};
    artRetryKeys = {};
    void hydrateFromBridge();
  });

  // 窗口切到后台自动暂停动态壁纸 rAF 省电，切回前台自动恢复
  listen(document, "visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      stopFxLoop();
    } else if (state.enabled && state.animated) {
      renderWallpaper(false);
    }
  });

  // 监听明暗主题切换与菜单挂载（仅在主题或侧栏宽度真正变化时重绘，避免 Tooltip/悬停浮层频繁触发闪烁）
  function scheduleThemeCheck() {
    if (destroyed || themeCheckRaf) return;
    themeCheckRaf = window.requestAnimationFrame(function () {
      themeCheckRaf = 0;
      if (destroyed) return;
      if (!observedMenu || !observedMenu.isConnected) watchSkinMenu();
      if (!state.enabled) return;
      var curTheme = isDark() ? "dark" : "light";
      var themeChanged = !rootEl || !rootEl.isConnected || rootEl.getAttribute("data-theme") !== curTheme;
      var previousBox = lastReadBoxKey;
      var sideChanged = syncLayoutTargets(false) !== lastSideW;
      if (themeChanged || sideChanged || lastReadBoxKey !== previousBox || (observedInputEl && !observedInputEl.isConnected)) renderWallpaper(false);
      if (themeChanged) refreshOpenMenu();
    });
  }

  var obs = null;
  if (window.MutationObserver && document.body) {
    obs = new MutationObserver(scheduleThemeCheck);
    obs.observe(document.body, { attributes: true, attributeFilter: ["class", "data-theme"], childList: true });
    if (document.documentElement) {
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    }
  }
  watchSkinMenu();

  // 皮肤切换、DOM 自愈、数据桥延迟恢复与侧边栏显隐低频兜底轮询（2.5s；侧栏由 ResizeObserver 监听时零重排跳过）
  var lastSkin = currentSkinId();
  var syncIv = window.setInterval(function () {
    if (destroyed) return;
    if (!observedMenu || !observedMenu.isConnected) watchSkinMenu();
    checkSkinFollowNow();
    if (!bridgeHydrated && window.__agpSummary && typeof window.__agpSummary.wallpaperFetch === "function" && Date.now() - lastHydrateTry >= 2000) {
      void hydrateFromBridge();
    }
    if (!state.enabled) return;
    retryCurrentArt();
    var domDetached = !rootEl || !rootEl.isConnected || !styleEl || !styleEl.isConnected;
    var sideObserved = Boolean(layoutObs && observedSidebarEl && observedSidebarEl.isConnected && markedSidebarEl === observedSidebarEl);
    if (domDetached || (!sideObserved && syncLayoutTargets(false) !== lastSideW)) {
      renderWallpaper(false);
    }
  }, 2500);

  // 启动时尝试从数据桥加载跨重启保存的壁纸
  void hydrateFromBridge();

  var wallpaperApi = {
    listPresets: function () { return THEME_PRESETS.slice(); },
    getEffectivePreset: effectivePreset,
    getMatchedScene: function () {
      if (!previewPreset && (!state.enabled || state.preset === "custom")) return "";
      return effectivePreset();
    },
    getState: function () { return Object.assign({}, state); },
    getArtStatus: function () { return { key: artActiveKey, source: artActiveSource }; },
    getGlStatus: function () {
      return { supported: !glFailed, active: glActive, ready: glArtReady, hasMask: glMaskReady, preset: glPreset };
    },
    getSidebarWidth: function () { return lastSideW > 0 ? lastSideW : 0; },
    isFxRunning: function () { return Boolean(fxRaf); },
    stepFx: function (dt) { stepFxNow(typeof dt === "number" && dt > 0 ? dt : 0.033); },
    setConfig: function (patch) {
      if (!patch || typeof patch !== "object") return;
      clearPreview(false);
      userTouched = true;
      if (typeof patch.enabled === "boolean") state.enabled = patch.enabled;
      if (typeof patch.preset === "string") state.preset = patch.preset;
      if (patch.opacity !== undefined) state.opacity = clamp(patch.opacity, 0.05, 0.95, state.opacity);
      if (patch.blur !== undefined) state.blur = clamp(patch.blur, 0, 20, state.blur);
      if (patch.mode === "blend" || patch.mode === "clear") state.mode = patch.mode;
      if (patch.fit === "cover" || patch.fit === "contain") state.fit = patch.fit;
      if (typeof patch.gentle === "boolean") state.gentle = patch.gentle;
      if (typeof patch.animated === "boolean") state.animated = patch.animated;
      saveConfig();
      renderWallpaper(true);
    },
    destroy: function () {
      destroyed = true;
      clearPreview(false);
      stopFxLoop();
      cleanups.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
      cleanups = [];
      if (obs) { obs.disconnect(); obs = null; }
      if (menuObs) { menuObs.disconnect(); menuObs = null; }
      if (layoutObs) { layoutObs.disconnect(); layoutObs = null; }
      observedSidebarEl = null;
      observedInputEl = null;
      observedMenu = null;
      window.clearInterval(syncIv);
      if (clickLayoutTimer) { window.clearTimeout(clickLayoutTimer); clickLayoutTimer = 0; }
      if (resizeTimer) { window.clearTimeout(resizeTimer); resizeTimer = 0; }
      if (statusTimer) { window.clearTimeout(statusTimer); statusTimer = 0; }
      if (themeCheckRaf) { window.cancelAnimationFrame(themeCheckRaf); themeCheckRaf = 0; }
      fxState = null;
      fxCtx2d = null;
      fxKey = "";
      fxMistSprite = null;
      fxMistKey = "";
      fxGlowCache = {};
      fxGlowCount = 0;
      lastReadBoxKey = "";
      koiLeafOverlay = null;
      koiLeafKey = "";
      spriteImgs = {};
      spriteReady = {};
      spriteLoading = {};
      destroyGlEngine();
      revokeAllArtBlobUrls();
      artActiveKey = "";
      artActiveSource = "";
      setCustomObjectUrl("");
      clearLayoutMarks();
      if (document.body) {
        document.body.removeAttribute("data-agp-wp-on");
        document.body.removeAttribute("data-agp-wp-clear");
        document.body.removeAttribute("data-agp-wp-theme");
      }
      if (rootEl && rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
      if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
      if (fileInputEl && fileInputEl.parentNode) fileInputEl.parentNode.removeChild(fileInputEl);
      purgeStaleDom(null, null, null);
      rootEl = canvasEl = artImgEl = glCanvasEl = veilEl = fxCanvasEl = imgEl = styleEl = fileInputEl = null;
      svgNightEl = svgNightMatEl = null;
      svgNightKey = "";
      state.chinesePage = -1;
      if (window.__AGP_WALLPAPER__ === wallpaperApi) window.__AGP_WALLPAPER__ = null;
    }
  };
  window.__AGP_WALLPAPER__ = wallpaperApi;

  // 链式挂载至 __AGP_INPUT_SKINS__.destroy：卸载回原版热重载时自动同步清掉壁纸层与样式
  if (window.__AGP_INPUT_SKINS__ && typeof window.__AGP_INPUT_SKINS__.destroy === "function" && !window.__AGP_INPUT_SKINS__.__wpChained) {
    var origSkinsDestroy = window.__AGP_INPUT_SKINS__.destroy;
    window.__AGP_INPUT_SKINS__.destroy = function () {
      try { wallpaperApi.destroy(); } catch (e) { /* ignore */ }
      return origSkinsDestroy.apply(this, arguments);
    };
    window.__AGP_INPUT_SKINS__.__wpChained = true;
  }

  // API 与链式清理挂载完毕后再执行首次渲染，确保即便单帧异常也绝不遗留僵尸图层
  try { renderWallpaper(true); } catch (e) { /* ignore */ }
})();
