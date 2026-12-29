# -*- coding: utf-8 -*-
"""
将 Codex 生成的原生 RGBA 透明精灵原图（锦鲤 / 花叶彩蝶 / 飞禽振翅序列 / 银杏叶 / 枫叶与柿叶）
自动清除微弱 alpha 噪点、按连通投影紧缩居中排版，导出规范等格透明 WebP 精灵图集：
  - wallpapers/sprites-koi.webp     : 384x384 (1 列 x 3 行，每格 384x128，3 尾直身朝右锦鲤)
  - wallpapers/sprites-nature.webp  : 512x256 (4 列 x 2 行，每格 128x128，4 花瓣 + 2 竹叶 + 2 彩蝶)
  - wallpapers/sprites-birds.webp   : 576x256 (3 列 x 2 行，每格 192x128，3 帧春燕 + 3 帧白鹤)
  - wallpapers/sprites-ginkgo.webp  : 288x96 (3 列 x 1 行，每格 96x96，3 种扇形银杏叶)
  - wallpapers/sprites-autumn.webp  : 216x144 (3 列 x 2 行，每格 72x72，枫叶与柿叶各 3 种)
设置 AGP_SPRITE_PREVIEW_DIR 时另存棋盘格质检图。
"""

import os
import numpy as np
from PIL import Image, ImageDraw

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SPRITE_RAW_DIR = os.path.join(BASE_DIR, "raw", "sprites")
PREVIEW_DIR = os.environ.get("AGP_SPRITE_PREVIEW_DIR")


def clean_alpha(im: Image.Image, thresh: int = 10) -> Image.Image:
    rgba = np.asarray(im.convert("RGBA"), dtype=np.uint8).copy()
    mask = rgba[:, :, 3] <= thresh
    rgba[mask, 3] = 0
    return Image.fromarray(rgba, mode="RGBA")


def trim_and_fit(cell: Image.Image, out_w: int, out_h: int, pad: int = 6) -> Image.Image:
    arr = np.asarray(cell, dtype=np.uint8)
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 14)
    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    if len(xs) == 0 or len(ys) == 0:
        return canvas
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    crop = cell.crop((x0, y0, x1, y1))
    cw, ch = crop.size
    avail_w = max(1, out_w - pad * 2)
    avail_h = max(1, out_h - pad * 2)
    scale = min(avail_w / cw, avail_h / ch)
    nw = max(1, round(cw * scale))
    nh = max(1, round(ch * scale))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (out_w - nw) // 2
    oy = (out_h - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def find_bands(proj: np.ndarray, expected: int):
    """在一维投影中找到 expected 个分离区间；若粘连则回退为等分。"""
    n = len(proj)
    nz = proj > 0
    bands = []
    in_b = False
    start = 0
    for i, v in enumerate(nz):
        if v and not in_b:
            in_b = True
            start = i
        elif not v and in_b:
            in_b = False
            if i - start >= 12:
                bands.append((start, i))
    if in_b and n - start >= 12:
        bands.append((start, n))
    if len(bands) == expected:
        return bands
    # 若恰好检测到超过 expected 个（如细碎噪点），取能量最大的 expected 个并按坐标排序
    if len(bands) > expected:
        scored = sorted(bands, key=lambda b: float(proj[b[0]:b[1]].sum()), reverse=True)[:expected]
        return sorted(scored, key=lambda b: b[0])
    # 回退均匀切分
    step = n / float(expected)
    return [(int(round(k * step)), int(round((k + 1) * step))) for k in range(expected)]


def save_checker_preview(atlas: Image.Image, cols: int, rows: int, out_path: str):
    w, h = atlas.size
    bg = Image.new("RGBA", (w, h), (226, 230, 236, 255))
    draw = ImageDraw.Draw(bg)
    tile = 16
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            if ((x // tile) + (y // tile)) % 2 == 1:
                draw.rectangle([x, y, x + tile - 1, y + tile - 1], fill=(205, 211, 220, 255))
    comp = Image.alpha_composite(bg, atlas)
    d2 = ImageDraw.Draw(comp)
    cw, ch = w // cols, h // rows
    for c in range(1, cols):
        d2.line([(c * cw, 0), (c * cw, h)], fill=(220, 60, 60, 180), width=1)
    for r in range(1, rows):
        d2.line([(0, r * ch), (w, r * ch)], fill=(220, 60, 60, 180), width=1)
    comp.convert("RGB").save(out_path, format="JPEG", quality=88)


def pack_grid(raw_name: str, out_name: str, cols: int, rows: int, cell_w: int, cell_h: int, pad: int = 6, quality: int = 82):
    src_path = os.path.join(SPRITE_RAW_DIR, raw_name)
    if not os.path.isfile(src_path):
        raise FileNotFoundError(f"未找到精灵原图: {src_path}")
    im = clean_alpha(Image.open(src_path), thresh=10)
    arr = np.asarray(im, dtype=np.uint8)
    alpha = (arr[:, :, 3] > 18).astype(np.int32)

    row_bands = find_bands(alpha.sum(axis=1), rows)
    atlas = Image.new("RGBA", (cols * cell_w, rows * cell_h), (0, 0, 0, 0))

    for r_idx, (y0, y1) in enumerate(row_bands):
        sub_a = alpha[y0:y1, :]
        col_bands = find_bands(sub_a.sum(axis=0), cols)
        for c_idx, (x0, x1) in enumerate(col_bands):
            cell = im.crop((x0, y0, x1, y1))
            fitted = trim_and_fit(cell, cell_w, cell_h, pad=pad)
            atlas.paste(fitted, (c_idx * cell_w, r_idx * cell_h), fitted)

    out_path = os.path.join(BASE_DIR, out_name)
    atlas.save(out_path, format="WEBP", quality=quality, method=6)
    sz = os.path.getsize(out_path)
    if PREVIEW_DIR:
        os.makedirs(PREVIEW_DIR, exist_ok=True)
        save_checker_preview(atlas, cols, rows, os.path.join(PREVIEW_DIR, out_name.replace(".webp", "-preview.jpg")))
    print(f"  {out_name:22s} {cols}x{rows} ({cols * cell_w}x{rows * cell_h}) => {sz / 1024:5.1f} KB")
    return sz


def main():
    total = 0
    total += pack_grid("sprites-koi-raw.png",    "sprites-koi.webp",    cols=1, rows=3, cell_w=384, cell_h=128, pad=4, quality=84)
    total += pack_grid("sprites-nature-raw.png", "sprites-nature.webp", cols=4, rows=2, cell_w=128, cell_h=128, pad=6, quality=82)
    total += pack_grid("sprites-birds-raw.png",  "sprites-birds.webp",  cols=3, rows=2, cell_w=192, cell_h=128, pad=6, quality=82)
    total += pack_grid("ginkgo.png", "sprites-ginkgo.webp", cols=3, rows=1, cell_w=96, cell_h=96, pad=3, quality=85)
    total += pack_grid("autumn.png", "sprites-autumn.webp", cols=3, rows=2, cell_w=72, cell_h=72, pad=2, quality=80)
    print(f"合计 5 套高清透明工笔精灵图集: {total / 1024:.1f} KB")


if __name__ == "__main__":
    main()
