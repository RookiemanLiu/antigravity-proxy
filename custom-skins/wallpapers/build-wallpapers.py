# -*- coding: utf-8 -*-
"""
将 custom-skins/wallpapers/raw/ 下的 6 套壁纸原图（浅色 + 深色共 12 张）
统一转码优化为：
  1. wallpapers/<preset>-<theme>.webp（高清 16:9 WebP 原画，供本地数据桥 /v1/wallpaper/asset 按需下发）
  2. wallpapers/inline-art-bundle.js（免重启 1 秒热生效的轻量高清 WebP 内嵌兜底包，总注入体积须低于 1 MB）
"""

import base64
import io
import json
import os
import sys
from PIL import Image, ImageFilter

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(BASE_DIR, "raw")
# 经典双版高清 + 免重启内嵌预览（6 套）
LEGACY_DUAL_PRESETS = ["ink-wash", "ink-koi", "bamboo-wind", "peach-blossom", "rain-ripple", "star-symphony"]
# 宋韵雅景：仅导出 1600x900 日景高清 WebP 外置（深色走真·宣纸柔夜着色器，0 内嵌占用）
DAY_ONLY_EXTERNAL_PRESETS = ["plum-snow", "celadon-tea", "orchid-pavilion", "autumn-egret", "pine-moon", "suzhou-garden"]
# 全部 11 套中式 RGB 语义遮罩内嵌，保证 0 数据桥 / 免重启态也能立刻运行满血 WebGL2 活山水
INLINE_MASK_PRESETS = [
    "ink-wash", "ink-koi", "bamboo-wind", "peach-blossom", "rain-ripple",
    "plum-snow", "celadon-tea", "orchid-pavilion", "autumn-egret", "pine-moon", "suzhou-garden",
]
PRESETS = LEGACY_DUAL_PRESETS + DAY_ONLY_EXTERNAL_PRESETS
THEMES = ["light", "dark"]

# 目标高清尺寸（保持 16:9 高锐度，外置磁盘 WebP 质量拉升至 93，不占注入体积）
HD_MAX_W = 1600
HD_QUALITY = 93

# 将内嵌预览包严格收敛至 <= 452 KiB，确保合并后的 input-skins.js 始终 <= 1,015 KiB（安全低于 1,024 KiB 上限）
INLINE_MAX_JS_BYTES = 452 * 1024


def find_raw_file(preset: str, theme: str):
    # 若存在已移除静态主体的净底原画（Clean Plate，如清池荷影去静态锦鲤、淡墨山水卷去静态双鹤），优先采用以无缝融合动态精灵
    candidates = [f"{preset}-clean-{theme}", f"{preset}-{theme}"]
    for stem in candidates:
        for ext in (".png", ".jpg", ".jpeg", ".webp"):
            p = os.path.join(RAW_DIR, f"{stem}{ext}")
            if os.path.isfile(p):
                return p
    return None


def prepare_image(src_path: str, max_w: int, preset: str = "", theme: str = "") -> Image.Image:
    im = Image.open(src_path).convert("RGB")
    w, h = im.size
    if w > max_w:
        nh = max(1, round(h * max_w / w))
        im = im.resize((max_w, nh), Image.Resampling.LANCZOS)
    # 针对质检反馈：柔和收敛 peach-blossom 深色版偏亮前景桃花，使深色夜幕氛围更沉静统一
    if preset == "peach-blossom" and theme == "dark":
        night_tint = Image.new("RGB", im.size, (16, 22, 38))
        im = Image.blend(im, night_tint, 0.16)
    return im


def encode_webp_bytes(im: Image.Image, quality: int, method: int = 6) -> bytes:
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=quality, method=method)
    return buf.getvalue()


def main():
    hd_report = []
    available = {}
    for preset in PRESETS:
        themes_for_hd = ["light"] if preset in DAY_ONLY_EXTERNAL_PRESETS else THEMES
        for theme in themes_for_hd:
            src = find_raw_file(preset, theme)
            if not src:
                print(f"[WARN] 缺少原图: {preset}-{theme}", file=sys.stderr)
                continue
            im = prepare_image(src, HD_MAX_W, preset, theme)
            data = encode_webp_bytes(im, HD_QUALITY, method=6)
            out_path = os.path.join(BASE_DIR, f"{preset}-{theme}.webp")
            with open(out_path, "wb") as f:
                f.write(data)
            available[f"{preset}:{theme}"] = src
            hd_report.append((f"{preset}-{theme}.webp", im.size[0], im.size[1], len(data)))

    print("=== 1. 高清 WebP 原画导出完成 ===")
    total_hd = 0
    for name, w, h, sz in hd_report:
        total_hd += sz
        print(f"  {name:28s} {w}x{h}  {sz / 1024:6.1f} KB")
    print(f"  合计 {len(hd_report)} 张: {total_hd / 1024:.1f} KB")

    # 1.5 仅将旧 5 套中式 RGB 语义遮罩内嵌，宋韵五景遮罩外置按需加载
    mask_map = {}
    mask_total = 0
    for preset in INLINE_MASK_PRESETS:
        mp = os.path.join(BASE_DIR, f"{preset}-mask.webp")
        if os.path.isfile(mp):
            with open(mp, "rb") as mf:
                mb = mf.read()
            mask_total += len(mb)
            mask_map[preset] = "data:image/webp;base64," + base64.b64encode(mb).decode("ascii")
    print(f"=== 1.5 已内嵌 {len(mask_map)} 张经典 RGB 语义遮罩 ({mask_total / 1024:.1f} KB) ===")

    # 1.6 读取 3 套高清透明工笔精灵图集（锦鲤 / 花叶彩蝶 / 飞禽振翅序列）
    sprite_map = {}
    sprite_total = 0
    for sname in ("koi", "nature", "birds"):
        sp = os.path.join(BASE_DIR, f"sprites-{sname}.webp")
        if os.path.isfile(sp):
            with open(sp, "rb") as sf:
                sb = sf.read()
            sprite_total += len(sb)
            sprite_map[sname] = "data:image/webp;base64," + base64.b64encode(sb).decode("ascii")
    print(f"=== 1.6 已载入 {len(sprite_map)} 套透明工笔精灵图集 ({sprite_total / 1024:.1f} KB) ===")

    # 2. 构建全套免重启内嵌轻量包：全部 11 套中式日景 + 交响昼夜预览 + 11 张中式 Mask + 3 套精灵（≤ 452 KiB）
    #    即便冷启动数据桥未就绪（数据桥 0 个）或未重启客户端，全部 11 套中式壁纸均 1 秒秒显高清晰度画卷 + WebGL2 活山水
    candidates = [
        (False, 768, 44),
        (False, 736, 42),
        (False, 704, 40),
        (False, 672, 40),
        (False, 640, 40),
        (False, 608, 38),
        (False, 576, 36),
    ]

    chosen_js = None
    chosen_desc = ""
    for include_dark, target_w, q in candidates:
        art_map = {}
        for preset in PRESETS:
            themes_to_pack = THEMES if (include_dark and preset not in DAY_ONLY_EXTERNAL_PRESETS) or preset == "star-symphony" else ["light"]
            for theme in themes_to_pack:
                key = f"{preset}:{theme}"
                src = available.get(key)
                if not src:
                    continue
                im = prepare_image(src, min(target_w, 576) if preset == "star-symphony" else target_w, preset, theme)
                raw_webp = encode_webp_bytes(im, min(q, 38) if preset == "star-symphony" else q, method=6)
                b64 = base64.b64encode(raw_webp).decode("ascii")
                art_map[key] = f"data:image/webp;base64,{b64}"
        js = (
            "/* 自动生成的免重启拟真中式壁纸轻量预览包 + RGB 语义遮罩 + 透明工笔精灵；重启客户端后自动拉取完整高清原画 */\n"
            "(function(){window.__AGP_WP_INLINE_ART__="
            + json.dumps(art_map, ensure_ascii=True, separators=(",", ":"))
            + ";window.__AGP_WP_INLINE_MASK__="
            + json.dumps(mask_map, ensure_ascii=True, separators=(",", ":"))
            + ";window.__AGP_WP_INLINE_SPRITES__="
            + json.dumps(sprite_map, ensure_ascii=True, separators=(",", ":"))
            + ";})();\n"
        )
        js_bytes = len(js.encode("utf-8"))
        if js_bytes <= INLINE_MAX_JS_BYTES:
            chosen_js = js
            chosen_desc = f"{len(art_map)}张预览 {target_w}px Q{q} + {len(mask_map)}张Mask + {len(sprite_map)}套精灵 => {js_bytes / 1024:.1f} KB"
            break

    if chosen_js is None:
        raise RuntimeError("未能将内嵌轻量包压缩到安全体积预算内")

    bundle_path = os.path.join(BASE_DIR, "inline-art-bundle.js")
    with open(bundle_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(chosen_js)
    print(f"=== 2. 免重启内嵌轻量包构建完成 ===\n  {bundle_path}\n  规格: {chosen_desc}")


if __name__ == "__main__":
    main()
