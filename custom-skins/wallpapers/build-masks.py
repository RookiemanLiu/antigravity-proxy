# -*- coding: utf-8 -*-
"""
高精度内容感知 RGB 语义遮罩图生成器（512x288 WebP）：
  - 先自动采样每幅画正中央干净宣纸底色 bg_rgb，用前景欧氏色差 fg_dist 彻底杜绝空白天空误染；
  - R 通道：水面与倒影折射权重（精确挖空石桥、乌篷船、斜角回廊、5 尾锦鲤、岸石与鹅卵石）；
  - G 通道：自然阵风植被摇曳权重（像素级紧贴真实垂柳、竹林、古松、桃花与大片荷叶，严格避开建筑、窗灯、宝塔、仕女、丹顶鹤与翠鸟）；
  - B 通道：定向活水流动权重（淡墨左崖多级飞瀑、潇湘石间弯溪、十里桃源桥下春溪）。
"""

import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.path.join(BASE_DIR, "raw")
PREVIEW_DIR = r"C:\Users\Administrator\.gemini\antigravity\brain\eaf7b0bb-08c2-42b8-b0c6-39deeeb4c5f0\scratch\mask_preview"
MASK_W, MASK_H = 512, 288


def find_raw(preset: str, theme: str = "light") -> str:
    stems = [f"{preset}-clean-{theme}", f"{preset}-{theme}"]
    for stem in stems:
        for ext in (".png", ".jpg", ".jpeg", ".webp"):
            p = os.path.join(RAW_DIR, f"{stem}{ext}")
            if os.path.isfile(p):
                return p
    raise FileNotFoundError(f"未找到原画: {preset}-{theme}")


def smoothstep(edge0, edge1, x):
    denom = edge1 - edge0
    if abs(denom) < 1e-6:
        return np.zeros_like(x, dtype=np.float32)
    t = np.clip((x - edge0) / denom, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def soft_box(xx, yy, x0, x1, y0, y1, fx=0.02, fy=0.025):
    mx = smoothstep(x0 - fx, x0 + fx, xx) * (1.0 - smoothstep(x1 - fx, x1 + fx, xx))
    my = smoothstep(y0 - fy, y0 + fy, yy) * (1.0 - smoothstep(y1 - fy, y1 + fy, yy))
    return mx * my


def soft_ellipse(xx, yy, cx, cy, rx, ry, feather=0.20, angle_deg=0.0):
    th = np.deg2rad(angle_deg)
    dx = xx - cx
    dy = yy - cy
    u = dx * np.cos(th) + dy * np.sin(th)
    v = -dx * np.sin(th) + dy * np.cos(th)
    d = np.sqrt((u / max(1e-6, rx)) ** 2 + (v / max(1e-6, ry)) ** 2)
    return 1.0 - smoothstep(1.0 - feather, 1.0 + feather, d)


def poly_mask(pts_norm, blur_r=2.5) -> np.ndarray:
    im = Image.new("L", (MASK_W, MASK_H), 0)
    draw = ImageDraw.Draw(im)
    pts = [(round(x * MASK_W), round(y * MASK_H)) for (x, y) in pts_norm]
    draw.polygon(pts, fill=255)
    if blur_r > 0:
        im = im.filter(ImageFilter.GaussianBlur(radius=blur_r))
    return np.asarray(im, dtype=np.float32) / 255.0


def blur_arr(arr: np.ndarray, radius: float) -> np.ndarray:
    if radius <= 0:
        return np.clip(arr, 0.0, 1.0)
    img = Image.fromarray(np.clip(arr * 255.0, 0, 255).astype(np.uint8), mode="L")
    img = img.filter(ImageFilter.GaussianBlur(radius=radius))
    return np.asarray(img, dtype=np.float32) / 255.0


def dilate_arr(arr: np.ndarray, size: int = 5) -> np.ndarray:
    img = Image.fromarray(np.clip(arr * 255.0, 0, 255).astype(np.uint8), mode="L")
    img = img.filter(ImageFilter.MaxFilter(size=size))
    return np.asarray(img, dtype=np.float32) / 255.0


def load_features(path: str):
    im = Image.open(path).convert("RGB").resize((MASK_W, MASK_H), Image.Resampling.LANCZOS)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = (mx - mn) / np.maximum(mx, 1e-5)

    # 采样中央纯宣纸空白区均色，用于精确分离真实画笔前景与宣纸空白
    c_patch = arr[int(0.18 * MASK_H):int(0.56 * MASK_H), int(0.40 * MASK_W):int(0.60 * MASK_W)]
    bg = np.median(c_patch.reshape(-1, 3), axis=0)
    dr = r - bg[0]
    dg = g - bg[1]
    db = b - bg[2]
    fg_dist = np.sqrt(dr * dr + dg * dg + db * db)

    yy, xx = np.mgrid[0:MASK_H, 0:MASK_W].astype(np.float32)
    xx /= float(MASK_W)
    yy /= float(MASK_H)
    return im, arr, r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy


def build_rain_ripple(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- R: 江面与桥洞水面，精准挖空石拱桥、左码头、右岸石及完整乌篷船+竹篷+挂灯+船夫 ---
    water = smoothstep(0.675, 0.735, yy)
    arch_hole = soft_ellipse(xx, yy, 0.208, 0.725, 0.070, 0.105, feather=0.14) * smoothstep(0.605, 0.638, yy)
    water = np.maximum(water, arch_hole * 0.92)
    bridge_outer = soft_ellipse(xx, yy, 0.208, 0.735, 0.146, 0.176, feather=0.10) * (1.0 - smoothstep(0.735, 0.760, yy))
    bridge_solid = np.clip(bridge_outer - arch_hole * 1.18, 0.0, 1.0)
    water *= (1.0 - bridge_solid * 0.98)
    water *= (1.0 - soft_box(xx, yy, 0.0, 0.12, 0.62, 0.79, 0.015, 0.018) * 0.96)
    water *= (1.0 - soft_box(xx, yy, 0.855, 1.0, 0.62, 0.79, 0.018, 0.018) * 0.95)

    # 精确多边形挖空整艘乌篷船（船头挂灯 + 竹篷顶 + 船身 + 船夫斗笠与撑篙，保留 y >= 0.822 水面倒影！）
    boat_poly = poly_mask([
        (0.686, 0.770), (0.696, 0.685), (0.730, 0.685), (0.742, 0.690),
        (0.818, 0.690), (0.836, 0.640), (0.880, 0.640), (0.912, 0.768),
        (0.892, 0.818), (0.715, 0.820)
    ], blur_r=2.2)
    water *= (1.0 - boat_poly * 0.99)
    water = blur_arr(water, 1.6)

    # --- G: 仅精准提取真实垂柳丝与右岸翠竹（严用 fg_dist 杜绝空白天空发绿，不碰民居木窗与桥上仕女！） ---
    # 相对宣纸底色的偏绿前景：由于前景比宣纸暗，dr/dg/db 为负；绿叶特征是 dg > dr 且 dg > db（即相对宣纸向绿色偏移）
    willow_px = smoothstep(0.08, 0.18, fg_dist) * smoothstep(0.01, 0.06, dg - dr) * smoothstep(0.02, 0.08, dg - db) * smoothstep(0.14, 0.28, lum)

    # 左上垂柳（排除左上粗老树干）
    lu_zone = poly_mask([(0.0, 0.0), (0.39, 0.0), (0.37, 0.32), (0.22, 0.36), (0.14, 0.20), (0.0, 0.22)], blur_r=4.0)
    lu_trunk = poly_mask([(0.0, 0.0), (0.18, 0.0), (0.11, 0.14), (0.04, 0.24), (0.0, 0.24)], blur_r=3.5)
    lu_tip = smoothstep(0.02, 0.25, yy) * 0.75 + 0.25
    w_lu = lu_zone * willow_px * (1.0 - lu_trunk * 0.90) * lu_tip

    # 右上垂柳（排除右角粗树干与远处七层宝塔）
    ru_zone = poly_mask([(0.63, 0.0), (1.0, 0.0), (1.0, 0.34), (0.89, 0.42), (0.74, 0.43), (0.64, 0.22)], blur_r=4.0)
    ru_trunk = poly_mask([(0.92, 0.0), (1.0, 0.0), (1.0, 0.28), (0.94, 0.26)], blur_r=3.5)
    pagoda = soft_box(xx, yy, 0.835, 0.892, 0.24, 0.425, 0.012, 0.015)
    ru_tip = smoothstep(0.02, 0.28, yy) * 0.75 + 0.25
    w_ru = ru_zone * willow_px * (1.0 - ru_trunk * 0.90) * (1.0 - pagoda * 0.99) * ru_tip

    # 右岸竹丛 [0.755..0.865, 0.46..0.69]（远离水阁建筑）
    w_bank = soft_box(xx, yy, 0.755, 0.862, 0.47, 0.68, 0.016, 0.02) * willow_px * 0.75

    # 右岸边粉色花枝 [0.92..1.0, 0.37..0.56]（仅取高前景色差粉花与绿叶，不碰左岸民居木窗）
    pink_px = smoothstep(0.09, 0.22, fg_dist) * smoothstep(0.04, 0.12, dr - dg) * smoothstep(0.42, 0.66, lum)
    w_flw = soft_box(xx, yy, 0.925, 1.0, 0.37, 0.56, 0.014, 0.016) * np.maximum(pink_px, willow_px * 0.7) * 0.65

    wind = np.clip(np.maximum.reduce([w_lu, w_ru, w_bank, w_flw]) * 1.45, 0.0, 1.0)
    wind = blur_arr(wind, 1.4)

    # --- B: 静雨平湖不额外叠定向强流，保留纯粹 R 水波折射 ---
    flow = np.zeros_like(water)
    return water, wind, flow


def build_ink_wash(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- B: 左侧悬崖多级飞瀑（质检已评为优秀，保持原精准提取！） ---
    fall_roi = soft_box(xx, yy, 0.075, 0.155, 0.21, 0.69, 0.012, 0.02)
    fall_px = smoothstep(0.64, 0.83, lum) * (1.0 - smoothstep(0.10, 0.24, sat))
    flow = blur_arr(np.clip(fall_roi * fall_px * 1.45, 0.0, 1.0), 1.8)

    # --- R: 平静湖面与柔和倒影（精确扣除右下渔舟渔翁 + 左右前景岸石与芦苇丛！） ---
    lake_poly = poly_mask([
        (0.0, 0.80), (0.14, 0.75), (0.28, 0.73), (0.72, 0.73),
        (0.84, 0.76), (0.94, 0.86), (1.0, 0.91), (1.0, 1.0), (0.0, 1.0)
    ], blur_r=4.0)
    # 实心多边形精确挖空右下垂钓木船与蓑笠老人（保留船下 y >= 0.875 倒影）
    boat_poly = poly_mask([
        (0.735, 0.835), (0.758, 0.770), (0.832, 0.752), (0.895, 0.790),
        (0.915, 0.832), (0.895, 0.872), (0.750, 0.870)
    ], blur_r=2.2)
    # 排除左右下角暗色实心岸石与浓墨前景草芦（只对偏亮、低对比湖面水体生效）
    left_shore = poly_mask([(0.0, 0.68), (0.18, 0.73), (0.15, 0.87), (0.07, 0.94), (0.0, 1.0)], blur_r=3.5)
    right_shore = poly_mask([(0.89, 0.68), (1.0, 0.68), (1.0, 0.94), (0.92, 0.88)], blur_r=3.5)
    # 前景深暗芦苇穗与暗石也排除
    dark_obj = smoothstep(0.58, 0.42, lum) * (soft_box(xx, yy, 0.0, 0.22, 0.72, 1.0, 0.02, 0.02) + soft_box(xx, yy, 0.56, 1.0, 0.76, 1.0, 0.02, 0.02))
    # 扣除右下底部前景大块岸石，以及中下芦苇上的红水叠色（先生成 wind 芦苇后回扣）
    right_bottom_rock = poly_mask([(0.72, 0.93), (0.85, 0.89), (1.0, 0.84), (1.0, 1.0), (0.68, 1.0)], blur_r=3.0)
    water = lake_poly * (1.0 - boat_poly * 0.99) * (1.0 - left_shore * 0.95) * (1.0 - right_shore * 0.95) * (1.0 - right_bottom_rock * 0.96) * (1.0 - blur_arr(dark_obj, 2.0) * 0.88)
    water = blur_arr(np.clip(water, 0.0, 1.0), 1.8)

    # --- G: 左上/左下古松针梢 + 右下/中下岸边芦苇（用 fg_dist 精准抓松青墨针，彻底避开观瀑亭、崖壁白瀑与寺塔） ---
    # 暖宣纸上古松是较暗青墨色（fg_dist > 0.14, lum 0.14..0.72, 相对暖宣纸偏青冷即 db >= dr - 0.01 或 dg >= dr - 0.01）
    pine_px = smoothstep(0.13, 0.26, fg_dist) * smoothstep(0.10, 0.24, lum) * smoothstep(0.80, 0.56, lum) * smoothstep(-0.015, 0.035, dg - dr)
    w_p1 = poly_mask([(0.0, 0.0), (0.26, 0.0), (0.25, 0.28), (0.08, 0.32), (0.0, 0.28)], blur_r=4.0) * pine_px * 0.90
    w_p2 = poly_mask([(0.0, 0.43), (0.12, 0.44), (0.14, 0.70), (0.0, 0.72)], blur_r=3.5) * pine_px * 0.85
    # 岸边芦苇丛 [0.57..0.74, 0.84..1.0] 和 [0.90..1.0, 0.69..0.91]
    reed_px = smoothstep(0.08, 0.20, fg_dist) * smoothstep(0.88, 0.62, lum)
    w_r1 = soft_box(xx, yy, 0.57, 0.74, 0.845, 1.0, 0.02, 0.02) * reed_px * 0.95
    w_r2 = soft_box(xx, yy, 0.90, 1.0, 0.69, 0.91, 0.018, 0.02) * reed_px * 0.90

    pavilion = soft_box(xx, yy, 0.125, 0.295, 0.31, 0.55, 0.02, 0.02)
    wind = np.clip(np.maximum.reduce([w_p1, w_p2, w_r1, w_r2]) * (1.0 - pavilion * 0.98) * (1.0 - flow * 0.95) * 1.35, 0.0, 1.0)
    wind = blur_arr(wind, 1.5)
    # 避免前景芦苇处叠红呈黄，让芦苇只走绿风不走红水
    water = np.clip(water * (1.0 - np.clip((w_r1 + w_r2) * 1.2, 0.0, 1.0) * 0.95), 0.0, 1.0)
    return water, wind, flow


def build_bamboo_wind(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- G: 精准提取真实竹林枝叶（fg_dist 杜绝空白天空发绿，竹根=0 -> 竹梢=1，严避白墙太湖石木亭丹顶鹤） ---
    bamboo_px = smoothstep(0.095, 0.22, fg_dist) * smoothstep(0.015, 0.070, dg - dr) * smoothstep(0.12, 0.26, lum)
    left_zone = soft_box(xx, yy, 0.0, 0.355, 0.0, 0.86, 0.02, 0.025)
    right_zone = soft_box(xx, yy, 0.635, 1.0, 0.0, 0.86, 0.02, 0.025)
    height_grad = np.clip((0.90 - yy) / 0.82, 0.0, 1.0) ** 1.05
    wind_bam = (left_zone + right_zone) * bamboo_px * height_grad

    # 严格扣除左下白墙太湖石、右下木亭、丹顶鹤
    wall_rock = poly_mask([(0.0, 0.49), (0.315, 0.55), (0.315, 0.94), (0.0, 0.95)], blur_r=3.0)
    pavilion = poly_mask([(0.785, 0.41), (0.86, 0.36), (1.0, 0.36), (1.0, 0.82), (0.84, 0.82), (0.82, 0.58)], blur_r=3.0)
    crane = poly_mask([(0.765, 0.66), (0.868, 0.66), (0.872, 0.91), (0.775, 0.91)], blur_r=2.5)
    wind_bam *= (1.0 - wall_rock * 0.98) * (1.0 - pavilion * 0.98) * (1.0 - crane * 0.99)

    grass = (soft_box(xx, yy, 0.39, 0.50, 0.88, 1.0, 0.02, 0.02) + soft_box(xx, yy, 0.89, 1.0, 0.83, 1.0, 0.018, 0.018)) * bamboo_px * 0.65
    wind = blur_arr(np.clip(np.maximum(wind_bam * 1.55, grass), 0.0, 1.0), 1.5)

    # --- R + B: 严格限定在右下弯溪走廊内，且精确挖空每块鹅卵石与木亭底座、丹顶鹤腿脚 ---
    creek_poly = poly_mask([
        (0.51, 0.995), (0.57, 0.905), (0.64, 0.855), (0.72, 0.820),
        (0.79, 0.825), (0.88, 0.855), (0.93, 0.925), (0.86, 0.995)
    ], blur_r=2.5)
    # 浅溪水面比鹅卵石偏青蓝且亮，进一步抠除溪左 3 块浅色鹅卵石与鹤脚下大溪石
    stone_dark = smoothstep(0.64, 0.47, lum)
    stone_warm = smoothstep(0.025, 0.075, r - b) * smoothstep(0.84, 0.50, lum)
    stone_blocks = np.maximum.reduce([
        soft_ellipse(xx, yy, 0.585, 0.895, 0.038, 0.028, feather=0.22),
        soft_ellipse(xx, yy, 0.635, 0.865, 0.032, 0.024, feather=0.22),
        soft_ellipse(xx, yy, 0.825, 0.910, 0.055, 0.038, feather=0.20),
    ])
    stone_mask = blur_arr(np.clip(np.maximum.reduce([stone_dark, stone_warm, stone_blocks]), 0.0, 1.0), 1.5)
    water_px = smoothstep(0.60, 0.74, lum) * (1.0 - stone_mask * 0.94)
    stream = creek_poly * water_px * (1.0 - crane * 0.98) * (1.0 - pavilion * 0.98)
    water = blur_arr(np.clip(stream * 1.45, 0.0, 1.0), 1.4)
    flow = np.clip(water * 0.92, 0.0, 1.0)
    return water, wind, flow


def build_peach_blossom(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- G: 仅像素级提取真实粉桃花簇与嫩绿叶（fg_dist 杜绝天空矩形溢色，严格避开右侧木格窗棂、灯笼与亭桥！） ---
    petal_px = smoothstep(0.085, 0.20, fg_dist) * smoothstep(0.035, 0.11, dr - dg) * smoothstep(0.36, 0.66, lum)
    leaf_px = smoothstep(0.095, 0.22, fg_dist) * smoothstep(0.015, 0.075, dg - dr) * smoothstep(0.20, 0.36, lum)
    bloom_px = np.maximum(petal_px, leaf_px * 0.90)
    dark_bark = smoothstep(0.40, 0.25, lum)

    # 四个自然轮廓花簇区（严格避开右侧雕花回廊木窗与宫灯 [0.84..1.0, 0.37..0.85]）
    z_lu = poly_mask([(0.0, 0.0), (0.43, 0.0), (0.39, 0.28), (0.24, 0.40), (0.0, 0.38)], blur_r=4.0)
    z_ru = poly_mask([(0.60, 0.0), (1.0, 0.0), (1.0, 0.35), (0.78, 0.36), (0.62, 0.22)], blur_r=4.0)
    z_lm = soft_box(xx, yy, 0.0, 0.19, 0.38, 0.66, 0.02, 0.02) * 0.72
    z_rb = poly_mask([(0.80, 0.72), (1.0, 0.64), (1.0, 1.0), (0.78, 1.0)], blur_r=3.5) * 0.85

    veranda_win = poly_mask([(0.835, 0.36), (1.0, 0.36), (1.0, 0.84), (0.835, 0.84)], blur_r=2.5)
    pavilion_left = poly_mask([(0.0, 0.44), (0.26, 0.48), (0.28, 0.77), (0.0, 0.78)], blur_r=3.0)
    butterflies = soft_box(xx, yy, 0.76, 0.835, 0.61, 0.815, 0.012, 0.012)

    wind = np.clip(np.maximum.reduce([z_lu, z_ru, z_lm, z_rb]) * bloom_px * (1.0 - dark_bark * 0.88) * (1.0 - veranda_win * 0.98) * (1.0 - pavilion_left * 0.85) * (1.0 - butterflies * 0.99) * 1.50, 0.0, 1.0)
    wind = blur_arr(wind, 1.5)

    # --- R + B: 桥下自然弯曲春溪（收顺中景水际上沿，扣除左下岸石与木桥本体） ---
    stream_poly = poly_mask([
        (0.11, 0.995), (0.14, 0.865), (0.21, 0.815), (0.32, 0.790),
        (0.45, 0.795), (0.56, 0.835), (0.61, 0.915), (0.58, 0.995)
    ], blur_r=4.0)
    stream_px = smoothstep(0.56, 0.76, lum) * (1.0 - smoothstep(0.18, 0.34, sat))
    water = blur_arr(np.clip(stream_poly * stream_px * 1.25, 0.0, 1.0), 1.8)
    flow = np.clip(water * 0.82, 0.0, 1.0)
    return water, wind, flow


def build_ink_koi(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- G: 全面精准提取大片荷叶、粉白莲花、右上垂柳与左侧芦苇（严避翠鸟、蜻蜓、斜角回廊与太湖石） ---
    # 荷叶/芦苇/柳丝在暖宣纸上明显偏青绿且比宣纸暗（dg - dr >= 0.005 或 dg - db >= 0.03，且 fg_dist >= 0.09）
    leaf_px = smoothstep(0.085, 0.19, fg_dist) * smoothstep(0.005, 0.060, dg - dr) * smoothstep(0.16, 0.30, lum)
    reed_willow_px = smoothstep(0.085, 0.20, fg_dist) * smoothstep(0.020, 0.075, dg - db) * smoothstep(0.20, 0.36, lum)
    lotus_px = smoothstep(0.08, 0.19, fg_dist) * smoothstep(0.03, 0.11, dr - dg) * smoothstep(0.58, 0.80, lum)
    plant_px = np.maximum.reduce([leaf_px, reed_willow_px * 0.85, lotus_px * 0.90])

    # 真实斜角多边形抠除左下木雕回廊 + 太湖石 + 石灯笼（沿斜栏杆精准贴合，绝不横切荷叶与栏顶！）
    veranda_poly = poly_mask([
        (0.0, 0.515), (0.145, 0.560), (0.285, 0.612), (0.298, 0.785),
        (0.240, 0.865), (0.235, 1.0), (0.0, 1.0)
    ], blur_r=2.5)
    kingfisher = soft_box(xx, yy, 0.768, 0.832, 0.228, 0.342, 0.010, 0.010)
    dragonfly = soft_box(xx, yy, 0.745, 0.812, 0.345, 0.435, 0.010, 0.010)

    z_left = poly_mask([(0.0, 0.08), (0.34, 0.08), (0.36, 0.55), (0.28, 0.61), (0.0, 0.52)], blur_r=4.0)
    z_right = poly_mask([(0.59, 0.0), (1.0, 0.0), (1.0, 0.76), (0.74, 0.72), (0.64, 0.45), (0.58, 0.18)], blur_r=4.0)
    z_grass = soft_box(xx, yy, 0.17, 0.32, 0.77, 1.0, 0.018, 0.018) * 0.80

    wind = np.clip(np.maximum.reduce([z_left, z_right, z_grass]) * plant_px * (1.0 - veranda_poly * 0.99) * (1.0 - kingfisher * 0.99) * (1.0 - dragonfly * 0.98) * 1.55, 0.0, 1.0)
    wind = blur_arr(wind, 1.5)

    # --- R: 净底荷塘清池水面（已移除静态锦鲤，整片清池平滑连贯荡漾，精准挖空斜角回廊与全部荷叶浮叶！） ---
    pond = smoothstep(0.43, 0.55, yy) * (1.0 - veranda_poly * 0.99)
    float_leaf = blur_arr(dilate_arr(np.clip(leaf_px * smoothstep(0.45, 0.55, yy) * 1.4, 0.0, 1.0), size=5), 1.8)
    water = pond * (1.0 - float_leaf * 0.92) * (1.0 - np.clip(wind * 0.92, 0.0, 1.0))
    water = blur_arr(np.clip(water, 0.0, 1.0), 1.8)

    # 静水荷塘不叠加定向强流
    flow = np.zeros_like(water)
    return water, wind, flow


def build_plum_snow(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- R: 下方未封冻浅溪（严格避开左侧雪坡、底部中右雪坡与右下湖石） ---
    brook_left = soft_box(xx, yy, 0.00, 0.23, 0.90, 1.00, 0.018, 0.015)
    brook_mid = poly_mask([
        (0.18, 0.995), (0.20, 0.875), (0.31, 0.812), (0.55, 0.805),
        (0.63, 0.812), (0.62, 0.862), (0.48, 0.885), (0.36, 0.935), (0.33, 0.995)
    ], blur_r=2.5)
    snow_bank_l = poly_mask([(0.0, 0.77), (0.22, 0.78), (0.20, 0.91), (0.0, 0.92)], blur_r=3.0)
    snow_bank_r = poly_mask([(0.36, 0.91), (0.68, 0.86), (0.72, 1.0), (0.35, 1.0)], blur_r=3.0)
    rocks_rb = np.maximum(
        soft_box(xx, yy, 0.66, 0.92, 0.78, 1.00, 0.018, 0.018),
        soft_box(xx, yy, 0.92, 1.00, 0.63, 0.86, 0.016, 0.018)
    )
    water = np.maximum(brook_left, brook_mid) * (1.0 - snow_bank_l * 0.95) * (1.0 - snow_bank_r * 0.95) * (1.0 - rocks_rb * 0.98)
    water = blur_arr(np.clip(water, 0.0, 1.0), 1.6)

    # --- G: 左侧淡竹叶 + 右侧红梅花簇与细枝梢（严格扣除木窗棂、墙柱与粗主干） ---
    plum_px = smoothstep(0.075, 0.18, fg_dist) * smoothstep(0.035, 0.14, dr - dg) * smoothstep(0.025, 0.11, dr - db)
    twig_px = smoothstep(0.08, 0.20, fg_dist) * smoothstep(0.22, 0.42, lum)
    bam_px = smoothstep(0.04, 0.14, fg_dist) * smoothstep(0.20, 0.86, lum)

    z_bam = soft_box(xx, yy, 0.00, 0.185, 0.31, 0.72, 0.016, 0.02) * np.clip((0.78 - yy) / 0.42, 0.0, 1.0)
    z_plum_low = soft_box(xx, yy, 0.755, 0.835, 0.38, 0.64, 0.015, 0.018)
    z_plum_top = soft_box(xx, yy, 0.785, 0.995, 0.00, 0.43, 0.018, 0.018)
    win_frame = np.maximum(
        soft_box(xx, yy, 0.925, 1.00, 0.00, 0.56, 0.008, 0.010),
        soft_box(xx, yy, 0.865, 0.93, 0.00, 0.74, 0.010, 0.012) * 0.82
    )
    thick_trunk = poly_mask([
        (0.82, 0.45), (0.94, 0.44), (0.96, 0.92), (0.80, 0.92)
    ], blur_r=3.0)
    w_plum = np.maximum(z_plum_low, z_plum_top) * np.maximum(plum_px * 1.25, twig_px * 0.65) * (1.0 - win_frame * 0.96) * (1.0 - thick_trunk * 0.92)
    w_bam = z_bam * bam_px * 0.82
    wind = blur_arr(np.clip(np.maximum(w_plum, w_bam) * 1.35, 0.0, 1.0), 1.4)

    # --- B: 晴窗梅雪无强流水 ---
    flow = np.zeros_like(water)
    return water, wind, flow


def build_celadon_tea(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- R: 仅茶盏内部茶汤椭圆（中心 0.803, 0.690；安全内缩半轴 0.048, 0.019，绝不碰瓷杯口沿） ---
    water = soft_ellipse(xx, yy, 0.803, 0.690, 0.048, 0.019, feather=0.24)
    water = blur_arr(np.clip(water, 0.0, 1.0), 1.2)

    # --- G: 右上墙面纯竹影安全区（u: 0.730..0.883, v: 0.000..0.375，严格避开窗棂 u >= 0.884） ---
    shadow_px = smoothstep(0.03, 0.12, fg_dist) * smoothstep(0.28, 0.85, lum)
    bam_zone = soft_box(xx, yy, 0.730, 0.878, 0.000, 0.370, 0.012, 0.018)
    win_protect = soft_box(xx, yy, 0.882, 1.000, 0.000, 0.445, 0.006, 0.010)
    wind = blur_arr(np.clip(bam_zone * shadow_px * (1.0 - win_protect * 0.99) * 1.45, 0.0, 1.0), 1.8)

    # --- B: 茶盏上方狭长茶烟通道（uFlowKind=1 专用柔升烟气，底部 v>0.635 羽化避开杯口瓷沿） ---
    steam_env = soft_ellipse(xx, yy, 0.805, 0.535, 0.046, 0.135, feather=0.35)
    cup_protect = soft_ellipse(xx, yy, 0.803, 0.730, 0.078, 0.088, feather=0.12)
    flow = blur_arr(np.clip(steam_env * (1.0 - cup_protect * 0.98) * smoothstep(0.665, 0.610, yy), 0.0, 1.0), 2.4)
    return water, wind, flow


def build_orchid_pavilion(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- G: 右下春兰叶片花簇 + 右上翠竹竹叶（严格扣除古亭、水桩与竹竿根部） ---
    leaf_px = smoothstep(0.075, 0.19, fg_dist) * smoothstep(0.008, 0.065, dg - dr) * smoothstep(0.12, 0.30, lum)
    yellow_px = smoothstep(0.055, 0.16, fg_dist) * smoothstep(0.02, 0.10, (dr + dg) * 0.5 - db) * smoothstep(0.45, 0.75, lum)
    orchid_px = np.maximum(leaf_px, yellow_px * 1.1)

    z_orchid = soft_box(xx, yy, 0.675, 0.995, 0.515, 0.880, 0.018, 0.020)
    orchid_root = soft_ellipse(xx, yy, 0.87, 0.885, 0.065, 0.045, feather=0.28)
    tip_gain = np.clip((0.91 - yy) / 0.38, 0.18, 1.0)
    w_orchid = z_orchid * orchid_px * tip_gain * (1.0 - orchid_root * 0.92)

    z_bamboo = soft_box(xx, yy, 0.760, 1.000, 0.000, 0.315, 0.016, 0.018)
    w_bamboo = z_bamboo * leaf_px * np.clip((0.36 - yy) / 0.34, 0.2, 1.0)

    pavilion = soft_box(xx, yy, 0.725, 0.950, 0.205, 0.475, 0.012, 0.014)
    wind = blur_arr(np.clip(np.maximum(w_orchid, w_bamboo) * (1.0 - pavilion * 0.99) * 1.40, 0.0, 1.0), 1.4)

    # --- R + B: 蜿蜒淡玉曲水（亭下水湾 -> 第一弯 -> 第二弯 -> 左下底边流出；严格扣减前景兰叶与左下青石） ---
    creek_poly = poly_mask([
        (0.73, 0.45), (0.85, 0.46), (0.84, 0.54), (0.74, 0.62),
        (0.77, 0.71), (0.73, 0.82), (0.64, 0.995), (0.15, 0.995),
        (0.24, 0.92), (0.43, 0.84), (0.56, 0.75), (0.58, 0.63),
        (0.66, 0.54)
    ], blur_r=3.0)
    left_stones = poly_mask([
        (0.12, 0.79), (0.42, 0.78), (0.43, 0.93), (0.28, 0.96), (0.12, 0.94)
    ], blur_r=2.5)
    water_px = smoothstep(0.52, 0.72, lum) * (1.0 - smoothstep(0.18, 0.34, sat))
    water = creek_poly * water_px * (1.0 - pavilion * 0.98) * (1.0 - left_stones * 0.96) * (1.0 - np.clip(wind * 1.15, 0.0, 1.0))
    water = blur_arr(np.clip(water * 1.30, 0.0, 1.0), 1.6)
    flow = blur_arr(np.clip(water * 0.88 * smoothstep(0.47, 0.55, yy), 0.0, 1.0), 1.8)
    return water, wind, flow


def build_autumn_egret(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- 严格静态保护：小白鹭完整本体及水上双腿（喙头颈 + 躯干 + 腿，入水线 v=0.842） ---
    egret_head = poly_mask([
        (0.742, 0.492), (0.838, 0.492), (0.845, 0.652), (0.768, 0.652)
    ], blur_r=1.8)
    egret_body = poly_mask([
        (0.780, 0.582), (0.924, 0.582), (0.924, 0.772), (0.782, 0.772)
    ], blur_r=2.0)
    egret_legs = soft_box(xx, yy, 0.824, 0.878, 0.735, 0.846, 0.008, 0.008)
    egret_protect = np.clip(np.maximum.reduce([egret_head, egret_body, egret_legs]), 0.0, 1.0)

    # --- G: 右上秋枫枝叶 + 左下秋芦苇 + 右侧白鹭后方芦苇（严避白鹭本体） ---
    maple_px = smoothstep(0.08, 0.22, fg_dist) * smoothstep(0.025, 0.12, dr - dg) * smoothstep(0.035, 0.14, dr - db)
    reed_px = smoothstep(0.06, 0.18, fg_dist) * smoothstep(0.86, 0.55, lum)

    z_maple = soft_box(xx, yy, 0.748, 1.000, 0.000, 0.365, 0.016, 0.018)
    maple_root = soft_box(xx, yy, 0.915, 1.000, 0.000, 0.120, 0.012, 0.014)
    w_maple = z_maple * maple_px * (1.0 - maple_root * 0.75)

    z_reed_l = soft_box(xx, yy, 0.000, 0.222, 0.665, 0.960, 0.015, 0.018) * np.clip((0.96 - yy) / 0.28, 0.12, 1.0)
    z_reed_r = soft_box(xx, yy, 0.855, 1.000, 0.448, 0.752, 0.014, 0.016) * np.clip((0.77 - yy) / 0.30, 0.15, 1.0)
    w_reeds = np.maximum(z_reed_l, z_reed_r) * reed_px

    wind = blur_arr(np.clip(np.maximum(w_maple * 1.35, w_reeds * 1.15) * (1.0 - egret_protect * 0.99), 0.0, 1.0), 1.4)

    # --- R: 主秋水 + 白鹭水中倒影（扣除浅滩土岸、白鹭本体双腿及芦苇根） ---
    bank_l = soft_box(xx, yy, 0.728, 0.842, 0.708, 0.774, 0.012, 0.012)
    bank_r = soft_box(xx, yy, 0.878, 1.000, 0.728, 0.822, 0.012, 0.012)
    water = smoothstep(0.685, 0.740, yy) * (1.0 - egret_protect * 0.99) * (1.0 - bank_l * 0.95) * (1.0 - bank_r * 0.95) * (1.0 - np.clip(w_reeds * 1.1, 0.0, 1.0) * 0.90)
    water = blur_arr(np.clip(water, 0.0, 1.0), 1.6)

    flow = np.zeros_like(water)
    return water, wind, flow


def build_pine_moon(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- 严格静态保护：明月正圆 (0.694, 0.202) + 古松粗主干 + 右侧悬崖峭壁与水际礁石 ---
    moon_protect = soft_ellipse(xx, yy, 0.694, 0.202, 0.025, 0.044, feather=0.22)
    trunk_protect = poly_mask([
        (0.770, 0.335), (0.835, 0.320), (0.902, 0.485), (0.855, 0.515), (0.765, 0.390)
    ], blur_r=2.5)
    cliff_protect = np.maximum.reduce([
        soft_box(xx, yy, 0.880, 1.000, 0.125, 0.460, 0.012, 0.014),
        soft_box(xx, yy, 0.798, 1.000, 0.370, 0.825, 0.014, 0.016),
        soft_box(xx, yy, 0.735, 0.915, 0.715, 0.845, 0.014, 0.014),
    ])

    # --- G: 古松松针冠层（严格扣除月轮、主干与右侧悬崖） ---
    pine_px = smoothstep(0.085, 0.21, fg_dist) * smoothstep(0.10, 0.26, lum) * smoothstep(0.84, 0.54, lum) * smoothstep(-0.015, 0.035, dg - dr)
    canopy = np.maximum.reduce([
        soft_box(xx, yy, 0.698, 0.870, 0.180, 0.318, 0.016, 0.016),
        soft_box(xx, yy, 0.648, 0.778, 0.342, 0.478, 0.016, 0.016),
        soft_box(xx, yy, 0.822, 0.942, 0.292, 0.418, 0.016, 0.016),
        soft_box(xx, yy, 0.772, 0.832, 0.388, 0.462, 0.014, 0.014),
    ])
    wind = blur_arr(np.clip(canopy * pine_px * (1.0 - moon_protect * 0.99) * (1.0 - trunk_protect * 0.94) * (1.0 - cliff_protect * 0.90) * 1.45, 0.0, 1.0), 1.4)

    # --- R: 平静底部清湖与水中月影（中心 0.695, 0.895；扣减浅岸与水际礁石） ---
    shallow_bank = soft_box(xx, yy, 0.505, 0.765, 0.720, 0.782, 0.015, 0.012)
    water = smoothstep(0.758, 0.805, yy) * (1.0 - shallow_bank * 0.94) * (1.0 - cliff_protect * 0.96)
    water = blur_arr(np.clip(water, 0.0, 1.0), 1.8)

    # --- B: 中段山腰横向烟岚雾带（uFlowKind=2 专用横向薄雾，绝不碰明月与松冠） ---
    mist_band = soft_box(xx, yy, 0.04, 0.81, 0.54, 0.73, 0.04, 0.03) * smoothstep(0.66, 0.86, lum)
    flow = blur_arr(np.clip(mist_band * (1.0 - cliff_protect * 0.95) * (1.0 - water * 0.90) * (1.0 - wind * 0.90) * 0.75, 0.0, 1.0), 3.0)
    return water, wind, flow


def build_suzhou_garden(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy):
    # --- 严格静态保护区（粉墙黛瓦、花窗框、太湖石、青石曲桥、临水水榭全建筑、曲廊月洞门、岸石） ---
    wall_roof = poly_mask([(0.000, 0.140), (0.256, 0.246), (0.256, 0.382), (0.000, 0.288)], blur_r=2.0)
    wall_body = soft_box(xx, yy, 0.000, 0.236, 0.280, 0.795, 0.006, 0.008)
    taihu_rock = poly_mask([
        (0.000, 0.688), (0.205, 0.690), (0.230, 0.780), (0.228, 0.985), (0.000, 1.000)
    ], blur_r=2.0)
    bridge = np.maximum.reduce([
        soft_box(xx, yy, 0.148, 0.315, 0.768, 0.916, 0.008, 0.008),
        soft_box(xx, yy, 0.228, 0.390, 0.727, 0.836, 0.008, 0.008),
        soft_box(xx, yy, 0.318, 0.445, 0.710, 0.786, 0.008, 0.008),
    ])
    mid_bank = soft_box(xx, yy, 0.534, 0.680, 0.668, 0.773, 0.008, 0.008)
    pav_roof = poly_mask([
        (0.772, 0.182), (0.952, 0.320), (0.942, 0.448), (0.625, 0.448), (0.615, 0.334)
    ], blur_r=2.0)
    pav_body = np.maximum.reduce([
        soft_box(xx, yy, 0.672, 0.880, 0.442, 0.776, 0.006, 0.008),
        soft_box(xx, yy, 0.665, 0.888, 0.632, 0.710, 0.006, 0.008),
        soft_box(xx, yy, 0.675, 0.706, 0.765, 0.790, 0.004, 0.005),
        soft_box(xx, yy, 0.758, 0.791, 0.772, 0.812, 0.004, 0.005),
        soft_box(xx, yy, 0.837, 0.871, 0.762, 0.793, 0.004, 0.005),
    ])
    corridor_roof = soft_box(xx, yy, 0.858, 1.000, 0.428, 0.526, 0.006, 0.008)
    corridor_wall = soft_box(xx, yy, 0.858, 1.000, 0.518, 0.752, 0.006, 0.008)
    right_bank = soft_box(xx, yy, 0.854, 1.000, 0.732, 0.836, 0.008, 0.008)
    arch_protect = np.maximum.reduce([wall_roof, wall_body, taihu_rock, bridge, mid_bank, pav_roof, pav_body, corridor_roof, corridor_wall, right_bank])

    # --- R: 澄池水面（桥前水域 + 中央开阔水域 + 右侧水榭与曲廊倒影区；严格扣除曲桥/太湖石/岸石/石墩，浮萍轻权重衰减） ---
    pond_poly = poly_mask([
        (0.215, 0.995), (0.220, 0.915), (0.280, 0.888), (0.310, 0.835),
        (0.350, 0.822), (0.385, 0.810), (0.435, 0.785), (0.455, 0.754),
        (0.540, 0.754), (0.675, 0.772), (0.865, 0.790), (0.925, 0.815),
        (1.000, 0.835), (1.000, 1.000), (0.215, 1.000)
    ], blur_r=2.5)
    lily_zone = soft_box(xx, yy, 0.258, 0.390, 0.908, 0.985, 0.012, 0.012)
    green_px = smoothstep(0.045, 0.14, fg_dist) * smoothstep(0.006, 0.055, dg - dr)
    water = pond_poly * (1.0 - arch_protect * 0.98) * (1.0 - lily_zone * green_px * 0.55)
    water = blur_arr(np.clip(water, 0.0, 1.0), 1.6)

    # --- G: 左侧芭蕉叶 + 左上海棠枝叶 + 右上垂柳丝 + 花窗/月洞门内极轻竹影（各具根部锚定与色度保护） ---
    leaf_px = smoothstep(0.055, 0.16, fg_dist) * smoothstep(0.006, 0.055, dg - dr) * smoothstep(0.14, 0.34, lum)
    blossom_px = smoothstep(0.055, 0.17, fg_dist) * smoothstep(0.018, 0.095, dr - dg) * smoothstep(0.38, 0.72, lum)
    twig_px = smoothstep(0.08, 0.20, fg_dist) * smoothstep(0.18, 0.45, lum)

    # 1) 左侧芭蕉（茎基 u:0.015..0.042, v:0.75..0.86 锚定；交叠花窗左下处弱幅色度分离）
    z_banana = soft_box(xx, yy, 0.000, 0.145, 0.480, 0.860, 0.012, 0.015)
    banana_root = soft_ellipse(xx, yy, 0.028, 0.805, 0.028, 0.065, feather=0.30)
    win_box = soft_box(xx, yy, 0.065, 0.190, 0.390, 0.623, 0.008, 0.008)
    w_banana = z_banana * leaf_px * (1.0 - taihu_rock * 0.98) * (1.0 - banana_root * 0.92) * (1.0 - win_box * 0.65)

    # 2) 左上海棠枝叶（靠粉墙 u:0.235..0.258 锚定，向右梢头渐强）
    z_crab = soft_box(xx, yy, 0.236, 0.398, 0.358, 0.650, 0.012, 0.015)
    crab_tip = np.clip((xx - 0.235) / 0.11, 0.12, 1.0)
    w_crab = z_crab * np.maximum(blossom_px * 1.25, np.maximum(leaf_px, twig_px * 0.60)) * crab_tip * (1.0 - wall_body * 0.98)

    # 3) 右上垂柳丝（顶边 v:0.000..0.045 锚定，严格扣除水榭右翘檐与曲廊黛瓦）
    z_willow = soft_box(xx, yy, 0.820, 1.000, 0.000, 0.448, 0.015, 0.015)
    willow_drop = smoothstep(0.025, 0.16, yy)
    w_willow = z_willow * np.maximum(leaf_px * 1.2, twig_px * 0.55) * willow_drop * (1.0 - pav_roof * 0.98) * (1.0 - corridor_roof * 0.98)

    # 4) 冰裂花窗与月洞门内极轻竹影（仅限镂空内绿叶像素）
    win_inner = soft_ellipse(xx, yy, 0.126, 0.507, 0.042, 0.078, feather=0.18)
    moon_inner = soft_ellipse(xx, yy, 0.915, 0.629, 0.024, 0.064, feather=0.18)
    w_inner = np.maximum(win_inner, moon_inner) * leaf_px * 0.36

    wind = blur_arr(np.clip(np.maximum.reduce([w_banana, w_crab, w_willow, w_inner]) * 1.35, 0.0, 1.0), 1.4)

    # --- B: 远景低空轻岚薄雾带（u:0.395..0.615, v:0.565..0.745；uFlowKind=2，避开所有建筑实景与近景水面） ---
    mist_env = soft_box(xx, yy, 0.395, 0.615, 0.565, 0.745, 0.045, 0.040) * smoothstep(0.72, 0.90, lum)
    flow = blur_arr(np.clip(mist_env * (1.0 - arch_protect * 0.98) * (1.0 - water * 0.92) * (1.0 - wind * 0.90) * 0.68, 0.0, 1.0), 3.0)
    return water, wind, flow


BUILDERS = {
    "rain-ripple": build_rain_ripple,
    "ink-wash": build_ink_wash,
    "bamboo-wind": build_bamboo_wind,
    "peach-blossom": build_peach_blossom,
    "ink-koi": build_ink_koi,
    "plum-snow": build_plum_snow,
    "celadon-tea": build_celadon_tea,
    "orchid-pavilion": build_orchid_pavilion,
    "autumn-egret": build_autumn_egret,
    "pine-moon": build_pine_moon,
    "suzhou-garden": build_suzhou_garden,
}


def main():
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    total = 0
    for preset, fn in BUILDERS.items():
        src = find_raw(preset, "light")
        im, arr, r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy = load_features(src)
        water, wind, flow = fn(r, g, b, lum, sat, dr, dg, db, fg_dist, xx, yy)
        mask_rgb = np.stack([water, wind, flow], axis=-1)
        mask_u8 = np.clip(mask_rgb * 255.0, 0, 255).astype(np.uint8)
        mask_im = Image.fromarray(mask_u8, mode="RGB")

        out_webp = os.path.join(BASE_DIR, f"{preset}-mask.webp")
        mask_im.save(out_webp, format="WEBP", quality=84, method=6)
        sz = os.path.getsize(out_webp)
        total += sz

        overlay = np.clip(arr * 0.58 + mask_rgb * 0.60, 0.0, 1.0)
        ov_im = Image.fromarray((overlay * 255.0).astype(np.uint8), mode="RGB")
        ov_im.save(os.path.join(PREVIEW_DIR, f"{preset}-mask-preview.jpg"), format="JPEG", quality=86)

        print(
            f"  {preset:15s} -> {preset}-mask.webp ({sz / 1024:5.1f} KB) | "
            f"R(水)={water.mean():.3f} G(风)={wind.mean():.3f} B(流)={flow.mean():.3f}"
        )
    print(f"合计 {len(BUILDERS)} 张精校 RGB 语义遮罩: {total / 1024:.1f} KB")


if __name__ == "__main__":
    main()
