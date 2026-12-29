// @ts-check
"use strict";

/**
 * 桌面端自定义壁纸本地持久化模块（由 summaryBridge.js 在 Host / Origin / 令牌三重校验后委托调用）
 *
 * 安全边界：
 * - 仅桌面桥（bridge.host === "desktop"）可用；
 * - 存储路径严格锁定在 ~/.gemini/antigravity-proxy/custom-wallpaper/，绝不接收客户端传入路径；
 * - 仅允许 PNG / JPEG / WebP / GIF（按二进制魔数校验），单图上限 12 MB；
 * - 所有写入均采用同目录临时文件原子替换。
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const PRESETS = [
  "follow",
  "ink-wash", "ink-koi", "bamboo-wind", "peach-blossom", "rain-ripple",
  "plum-snow", "celadon-tea", "orchid-pavilion", "autumn-egret", "pine-moon", "suzhou-garden",
  "wisteria-courtyard", "ginkgo-bell", "persimmon-eaves", "cloud-terrace", "osmanthus-moon",
  "star-symphony",
  "first-snow", "firefly", "aurora",
  "halloween", "matrix", "cyberpunk",
  "custom",
];
const ART_THEMES = Object.freeze(["light", "dark", "light-4k", "dark-4k", "mask"]);
const ART_PRESET_THEMES = {
  "ink-wash": ART_THEMES,
  "ink-koi": ART_THEMES,
  "bamboo-wind": ART_THEMES,
  "peach-blossom": ART_THEMES,
  "rain-ripple": ART_THEMES,
  "plum-snow": ART_THEMES,
  "celadon-tea": ART_THEMES,
  "orchid-pavilion": ART_THEMES,
  "autumn-egret": ART_THEMES,
  "pine-moon": ART_THEMES,
  "suzhou-garden": ART_THEMES,
  "wisteria-courtyard": ART_THEMES,
  "ginkgo-bell": ART_THEMES,
  "persimmon-eaves": ART_THEMES,
  "cloud-terrace": ART_THEMES,
  "osmanthus-moon": ART_THEMES,
  "star-symphony": ["light", "dark"],
};
const ART_PRESETS = Object.keys(ART_PRESET_THEMES);
const SPRITE_SHEETS = ["koi", "nature", "birds", "ginkgo", "autumn"];
const MODES = ["blend", "clear"];
const FITS = ["cover", "contain"];
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_JSON_BYTES = 18 * 1024 * 1024; // 含 base64 编码开销

const DEFAULT_CONFIG = Object.freeze({
  enabled: false,
  preset: "follow",
  opacity: 0.42,
  blur: 0,
  mode: "blend",
  fit: "cover",
  animated: true,
  gentle: false,
});

/** 轻量串行写队列，防止并发 POST 交错写盘或触发 Windows 文件锁竞争 */
let writeChain = Promise.resolve();
function enqueueWrite(task) {
  const next = writeChain.then(task, task);
  writeChain = next.catch(() => {});
  return next;
}

function storeDir(homeDir = os.homedir()) {
  return path.join(homeDir, ".gemini", "antigravity-proxy", "custom-wallpaper");
}

function resolveAssetDir(bridge) {
  if (bridge && bridge.deps && typeof bridge.deps.wallpaperAssetDir === "string" && bridge.deps.wallpaperAssetDir) {
    return bridge.deps.wallpaperAssetDir;
  }
  return path.resolve(__dirname, "..", "media", "wallpapers");
}

function listAvailableAssets(assetDir) {
  const out = [];
  for (const id of ART_PRESETS) {
    const allowedThemes = ART_PRESET_THEMES[id] || ART_THEMES;
    for (const theme of allowedThemes) {
      try {
        const st = fs.statSync(path.join(assetDir, `${id}-${theme}.webp`));
        if (st.isFile() && st.size > 0) out.push(`${id}:${theme}`);
      } catch { /* ignore */ }
    }
  }
  for (const sheet of SPRITE_SHEETS) {
    try {
      const st = fs.statSync(path.join(assetDir, `sprites-${sheet}.webp`));
      if (st.isFile() && st.size > 0) out.push(`sprites:${sheet}`);
    } catch { /* ignore */ }
  }
  return out;
}

function clamp(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeConfig(raw, base = DEFAULT_CONFIG) {
  const src = raw && typeof raw === "object" ? raw : {};
  const b = base && typeof base === "object" ? base : DEFAULT_CONFIG;
  return {
    enabled: typeof src.enabled === "boolean" ? src.enabled : Boolean(b.enabled),
    preset: PRESETS.includes(src.preset) ? src.preset : (PRESETS.includes(b.preset) ? b.preset : DEFAULT_CONFIG.preset),
    opacity: Math.round(clamp(src.opacity, 0.05, 0.95, b.opacity ?? DEFAULT_CONFIG.opacity) * 100) / 100,
    blur: Math.round(clamp(src.blur, 0, 20, b.blur ?? DEFAULT_CONFIG.blur) * 10) / 10,
    mode: MODES.includes(src.mode) ? src.mode : (MODES.includes(b.mode) ? b.mode : DEFAULT_CONFIG.mode),
    fit: FITS.includes(src.fit) ? src.fit : (FITS.includes(b.fit) ? b.fit : DEFAULT_CONFIG.fit),
    gentle: typeof src.gentle === "boolean" ? src.gentle : Boolean(b.gentle),
    animated: typeof src.animated === "boolean" ? src.animated : (typeof b.animated === "boolean" ? b.animated : DEFAULT_CONFIG.animated),
  };
}

/** 通过文件头魔数识别图片 MIME（不信任前端声明） */
function detectImageMime(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return "";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
      buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  const gif = buf.subarray(0, 6).toString("ascii");
  if (gif === "GIF87a" || gif === "GIF89a") return "image/gif";
  return "";
}

async function writeAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  try {
    fs.writeFileSync(tmp, data, { mode: 0o600 });
    // Windows 上杀软/前序读取可能瞬间占用目标文件，对 EPERM/EBUSY 做非阻塞短退避重试
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        fs.renameSync(tmp, file);
        return;
      } catch (e) {
        const code = e && /** @type {any} */ (e).code;
        if ((code === "EPERM" || code === "EBUSY" || code === "EACCES") && attempt < 3) {
          await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
          continue;
        }
        throw e;
      }
    }
  } finally {
    try { fs.rmSync(tmp, { force: true }); } catch { /* ignore */ }
  }
}

function readMeta(dir) {
  const metaFile = path.join(dir, "meta.json");
  const imgFile = path.join(dir, "wallpaper.bin");
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(metaFile, "utf8"));
  } catch { /* 首次使用 */ }
  const config = sanitizeConfig(parsed && parsed.config);
  let hasCustom = false;
  let customSize = 0;
  try {
    const st = fs.statSync(imgFile);
    if (st.isFile() && st.size > 0 && st.size <= MAX_IMAGE_BYTES) {
      hasCustom = true;
      customSize = st.size;
    }
  } catch { /* 无本地图 */ }
  return {
    config,
    hasCustom,
    customName: hasCustom && parsed && typeof parsed.customName === "string" ? parsed.customName.slice(0, 120) : "",
    customMime: hasCustom && parsed && typeof parsed.customMime === "string" ? parsed.customMime : "image/png",
    customSize,
    updatedAt: (parsed && Number(parsed.updatedAt)) || 0,
  };
}

async function saveMeta(dir, next) {
  await writeAtomic(path.join(dir, "meta.json"), JSON.stringify({
    v: 1,
    config: sanitizeConfig(next.config),
    customName: typeof next.customName === "string" ? next.customName.slice(0, 120) : "",
    customMime: typeof next.customMime === "string" ? next.customMime : "",
    updatedAt: Date.now(),
  }));
}

/**
 * @param {any} bridge SummaryBridge 实例
 * @param {import("http").IncomingMessage} req
 * @param {import("http").ServerResponse} res
 * @param {URL} url
 * @param {string} [homeDir]
 */
async function handleWallpaperRoute(bridge, req, res, url, homeDir = os.homedir()) {
  if (bridge.host !== "desktop") return bridge.send(res, req, 404, { error: "wallpaper" });
  const dir = storeDir(homeDir);
  const assetDir = resolveAssetDir(bridge);

  if (req.method === "GET" && url.pathname === "/v1/wallpaper") {
    return bridge.send(res, req, 200, { ok: true, ...readMeta(dir), availableAssets: listAvailableAssets(assetDir) });
  }

  if (req.method === "GET" && url.pathname === "/v1/wallpaper/asset") {
    const id = String(url.searchParams.get("id") || "");
    const theme = String(url.searchParams.get("theme") || "");
    const allowedThemes = Object.prototype.hasOwnProperty.call(ART_PRESET_THEMES, id) ? ART_PRESET_THEMES[id] : null;
    const isArt = Boolean(allowedThemes && allowedThemes.includes(theme));
    const isSprite = id === "sprites" && SPRITE_SHEETS.includes(theme);
    if (!isArt && !isSprite) {
      return bridge.send(res, req, 400, { error: "invalid_asset" });
    }
    const filePath = path.join(assetDir, `${id}-${theme}.webp`);
    try {
      const st = fs.statSync(filePath);
      if (!st.isFile() || st.size <= 0 || st.size > MAX_IMAGE_BYTES) {
        return bridge.send(res, req, 404, { error: "asset_not_found" });
      }
      const buf = fs.readFileSync(filePath);
      const mime = detectImageMime(buf);
      if (mime !== "image/webp") {
        return bridge.send(res, req, 415, { error: "invalid_asset_format" });
      }
      res.writeHead(200, {
        "content-type": "image/webp",
        "content-length": String(buf.length),
        "cache-control": "private, max-age=3600",
        "etag": `W/"${Math.trunc(st.mtimeMs)}-${buf.length}"`,
        "x-content-type-options": "nosniff",
        ...bridge.corsHeaders(req),
      });
      res.end(buf);
      return;
    } catch {
      return bridge.send(res, req, 404, { error: "asset_not_found" });
    }
  }

  if (req.method === "GET" && url.pathname === "/v1/wallpaper/image") {
    const meta = readMeta(dir);
    if (!meta.hasCustom) return bridge.send(res, req, 404, { error: "no_image" });
    try {
      const imgFile = path.join(dir, "wallpaper.bin");
      const st = fs.statSync(imgFile);
      const buf = fs.readFileSync(imgFile);
      const mime = detectImageMime(buf) || meta.customMime || "application/octet-stream";
      res.writeHead(200, {
        "content-type": mime,
        "content-length": String(buf.length),
        "cache-control": "no-store",
        "etag": `W/"${Math.trunc(st.mtimeMs)}-${buf.length}"`,
        "x-content-type-options": "nosniff",
        ...bridge.corsHeaders(req),
      });
      res.end(buf);
      return;
    } catch {
      return bridge.send(res, req, 404, { error: "read_failed" });
    }
  }

  if (req.method === "POST" && url.pathname === "/v1/wallpaper") {
    const origin = String(req.headers.origin || "");
    if (!origin) return bridge.send(res, req, 403, { error: "origin" });
    if (!String(req.headers["content-type"] || "").startsWith("application/json")) {
      return bridge.send(res, req, 415, { error: "type" });
    }
    let body;
    try {
      body = await bridge.readJson(req, MAX_JSON_BYTES);
    } catch (e) {
      const msg = String((e && e.message) || e);
      return bridge.send(res, req, msg.includes("large") ? 413 : 400, { error: msg.includes("large") ? "too_large" : "bad_json" });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return bridge.send(res, req, 400, { error: "bad_body" });
    }

    // 预校验图片载荷（在进入串行写锁前快速拒绝非法请求）
    let imgBuf = null;
    let imgMime = "";
    if (typeof body.dataUrl === "string" && body.dataUrl) {
      const m = /^data:image\/[a-zA-Z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$/.exec(body.dataUrl);
      if (!m) return bridge.send(res, req, 400, { error: "invalid_data_url" });
      imgBuf = Buffer.from(m[1].replace(/\s+/g, ""), "base64");
      if (imgBuf.length === 0 || imgBuf.length > MAX_IMAGE_BYTES) {
        return bridge.send(res, req, 413, { error: "image_too_large" });
      }
      imgMime = detectImageMime(imgBuf);
      if (!imgMime) return bridge.send(res, req, 415, { error: "unsupported_image" });
    }

    const updated = await enqueueWrite(async () => {
      const cur = readMeta(dir);
      let customName = cur.customName;
      let customMime = cur.customMime;

      if (body.clearCustom === true) {
        try { fs.rmSync(path.join(dir, "wallpaper.bin"), { force: true }); } catch { /* ignore */ }
        customName = "";
        customMime = "";
      }

      if (imgBuf) {
        await writeAtomic(path.join(dir, "wallpaper.bin"), imgBuf);
        customMime = imgMime;
        customName = typeof body.name === "string" && body.name.trim()
          ? body.name.trim().replace(/[\\/:*?"<>|]/g, "_").slice(0, 120)
          : "custom-wallpaper";
      }

      const mergedConfig = sanitizeConfig(body.config ? { ...cur.config, ...body.config } : cur.config, cur.config);
      if (body.clearCustom === true && mergedConfig.preset === "custom") {
        mergedConfig.preset = "follow";
      }
      await saveMeta(dir, { config: mergedConfig, customName, customMime });
      return readMeta(dir);
    });
    return bridge.send(res, req, 200, { ok: true, ...updated });
  }

  return bridge.send(res, req, 405, { error: "method" });
}

module.exports = {
  DEFAULT_CONFIG,
  PRESETS,
  ART_PRESETS,
  ART_PRESET_THEMES,
  ART_THEMES,
  MODES,
  FITS,
  detectImageMime,
  sanitizeConfig,
  readMeta,
  listAvailableAssets,
  handleWallpaperRoute,
};
