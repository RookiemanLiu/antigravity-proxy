# -*- coding: utf-8 -*-
"""
将 custom-skins/wallpapers/raw/ 下的昼夜原图
统一转码优化为：
  1. 中式场景按需下发 2560×1440 和 3840×2160 两档 WebP，均由原画经 CNN 超分导出。
  2. wallpapers/inline-art-bundle.js（启动及离线用的中式 AVIF、星穹 WebP、遮罩和精灵，总脚本须小于 1 MiB）

默认从现有成品打包，需带 libaom-av1 的 FFmpeg。用 --hd 重新导出高清图另需 libplacebo / libwebp 及 Vulkan。
超分只在构建时运行，桌面插件不加载模型。模型来自 bloc97/Anime4K (MIT)，保留原文件的许可证。
"""

import argparse
import base64
import io
import json
import os
import subprocess
import tempfile
from PIL import Image

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(BASE_DIR, "raw")
# 经典双版高清 + 免重启内嵌预览（6 套）
LEGACY_DUAL_PRESETS = ["ink-wash", "ink-koi", "bamboo-wind", "peach-blossom", "rain-ripple", "star-symphony"]
# 宋韵和雅韵各有独立夜景，高清图按需加载，内嵌包保留双版缩略图。
EXTERNAL_PRESETS = [
    "plum-snow", "celadon-tea", "orchid-pavilion", "autumn-egret", "pine-moon", "suzhou-garden",
    "wisteria-courtyard", "ginkgo-bell", "persimmon-eaves", "cloud-terrace", "osmanthus-moon",
]
# 经典 5 套中式 RGB 语义遮罩保持内嵌；宋韵/雅韵 11 套遮罩均由数据桥 + IndexedDB 永久缓存按需加载，控制单脚本远低于 1 MB
INLINE_MASK_PRESETS = ["ink-wash", "ink-koi", "bamboo-wind", "peach-blossom", "rain-ripple"]
PRESETS = LEGACY_DUAL_PRESETS + EXTERNAL_PRESETS
THEMES = ["light", "dark"]

HD_QUALITY = 93

# 留出宿主脚本与压缩后的皮肤代码空间，安装时再校验完整脚本的 1 MiB 上限。
INLINE_MAX_JS_BYTES = 585 * 1024

def find_raw_file(preset: str, theme: str):
    if theme == "light" and preset != "star-symphony":
        return os.path.join(RAW_DIR, "daylight", f"{preset}-light.png")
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


def export_hd(src: str, preset: str, theme: str):
    # 同一帧只做一次超分。两档分别从未压缩结果编码，避免 WebP 多代有损压缩。
    name = f"{preset}-{theme}"
    tint = ""
    if name == "peach-blossom-dark":
        tint = "lutrgb=r=val*0.84+2.56:g=val*0.84+3.52:b=val*0.84+6.08,"
    graph = (
        f"[0:v]format=rgba,{tint}hwupload,libplacebo=w=3840:h=2160:format=rgba:"
        "custom_shader_path=Anime4K_Upscale_CNN_x2_L.glsl:upscaler=ewa_lanczos:deband=0,"
        "hwdownload,format=rgba,split=2[uhd][base];[base]scale=2560:1440:flags=lanczos[qhd]"
    )
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
               "-init_hw_device", "vulkan=gpu:0", "-filter_hw_device", "gpu",
               "-i", src, "-filter_complex", graph]
    for label, suffix in (("[uhd]", "-4k"), ("[qhd]", "")):
        command += ["-map", label, "-frames:v", "1", "-c:v", "libwebp", "-quality",
                    str(HD_QUALITY), "-compression_level", "4", f"{name}{suffix}.webp"]
    subprocess.run(command, cwd=BASE_DIR, check=True)


def encode_inline_art(preset: str, theme: str, tmp: str) -> str:
    # 从已调色的 1440p 成品缩放。夜景保留更多暗部层次，霜柿小院的瓦线、细枝需要更高采样。
    width, crf = (1216, 56) if theme == "light" else (1024, 53)
    if preset == "persimmon-eaves":
        width, crf = 1440, crf - 2
    out = os.path.join(tmp, "preview.avif")
    subprocess.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
        "-i", f"{preset}-{theme}.webp", "-vf", f"scale={width}:{width * 9 // 16}:flags=lanczos",
        "-frames:v", "1", "-c:v", "libaom-av1", "-still-picture", "1", "-cpu-used", "4",
        "-threads", "2", "-crf", str(crf), "-pix_fmt", "yuv420p", out
    ], cwd=BASE_DIR, check=True)
    with open(out, "rb") as f:
        return "data:image/avif;base64," + base64.b64encode(f.read()).decode("ascii")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--hd", action="store_true", help="使用 FFmpeg 和 Vulkan 离线重建中式双档高清图")
    args = parser.parse_args()
    hd_report = []
    art_map = {}
    for preset in PRESETS:
        for theme in THEMES:
            src = find_raw_file(preset, theme)
            if not src or not os.path.isfile(src):
                raise FileNotFoundError(f"缺少原画: {preset}-{theme}")
            if preset == "star-symphony":
                im = prepare_image(src, 1600, preset, theme)
                output = os.path.join(BASE_DIR, f"{preset}-{theme}.webp")
                if args.hd or not os.path.isfile(output):
                    with open(output, "wb") as f:
                        f.write(encode_webp_bytes(im, HD_QUALITY))
                preview = prepare_image(src, 416)
                art_map[f"{preset}:{theme}"] = "data:image/webp;base64," + base64.b64encode(
                    encode_webp_bytes(preview, 30)).decode("ascii")
                sizes = [("", im.size)]
            else:
                if args.hd:
                    print(f"  超分导出 {preset}-{theme}", flush=True)
                    export_hd(src, preset, theme)
                sizes = [("", (2560, 1440)), ("-4k", (3840, 2160))]
            for suffix, size in sizes:
                name = f"{preset}-{theme}{suffix}.webp"
                path = os.path.join(BASE_DIR, name)
                with Image.open(path) as hd:
                    if hd.size != size or hd.format != "WEBP":
                        raise ValueError(f"{name} 规格有误，请用 --hd 重建")
                hd_report.append((name, *size, os.path.getsize(path)))

    print("=== 1. 高清 WebP 原画导出完成 ===")
    total_hd = 0
    for name, w, h, sz in hd_report:
        total_hd += sz
        print(f"  {name:28s} {w}x{h}  {sz / 1024:6.1f} KB")
    print(f"  合计 {len(hd_report)} 张: {total_hd / 1024:.1f} KB")

    # 1.5 仅将旧 5 套中式 RGB 语义遮罩内嵌，宋韵与雅韵遮罩外置按需加载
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

    # 1.6 读取高清透明工笔精灵图集
    sprite_map = {}
    sprite_total = 0
    for sname in ("koi", "nature", "birds", "ginkgo", "autumn"):
        sp = os.path.join(BASE_DIR, f"sprites-{sname}.webp")
        if os.path.isfile(sp):
            with open(sp, "rb") as sf:
                sb = sf.read()
            sprite_total += len(sb)
            sprite_map[sname] = "data:image/webp;base64," + base64.b64encode(sb).decode("ascii")
    print(f"=== 1.6 已载入 {len(sprite_map)} 套透明工笔精灵图集 ({sprite_total / 1024:.1f} KB) ===")

    # 2. 无数据桥时直接铺满全窗，避免退回到菜单尺寸的缩略图。
    with tempfile.TemporaryDirectory() as tmp:
        for preset in PRESETS:
            if preset != "star-symphony":
                for theme in THEMES:
                    art_map[f"{preset}:{theme}"] = encode_inline_art(preset, theme, tmp)
    js = (
        "/* 中式双版离线画面、星穹预览、RGB 遮罩与透明精灵。高清原画由数据桥按需加载。 */\n"
        "(function(){window.__AGP_WP_INLINE_ART__="
        + json.dumps(art_map, ensure_ascii=True, separators=(",", ":"))
        + ";window.__AGP_WP_INLINE_MASK__="
        + json.dumps(mask_map, ensure_ascii=True, separators=(",", ":"))
        + ";window.__AGP_WP_INLINE_SPRITES__="
        + json.dumps(sprite_map, ensure_ascii=True, separators=(",", ":"))
        + ";})();\n"
    )
    js_bytes = len(js.encode("utf-8"))
    if js_bytes > INLINE_MAX_JS_BYTES:
        raise RuntimeError(f"内嵌包 {js_bytes} 字节超出预算 {INLINE_MAX_JS_BYTES}，保留原文件")

    bundle_path = os.path.join(BASE_DIR, "inline-art-bundle.js")
    with open(bundle_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    print(f"=== 2. 生成 {len(art_map)} 张启动画面及遮罩、精灵，共 {js_bytes / 1024:.1f} KiB ===")


if __name__ == "__main__":
    main()
