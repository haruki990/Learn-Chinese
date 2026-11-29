"""Tách atlas Yêu Thú Trảo Kích (3x3) thành 9 WebP alpha.

python3 tools/vfx/process_claw.py   (đọc tools/vfx/src/claw/_atlas.png, ghi vfx/monster/*.webp)

Atlas có kênh alpha thật (bản v2): giữ nguyên alpha, chỉ cắt ô, làm mềm mép ô, cắt viền thừa, thu nhỏ.
Nếu atlas KHÔNG có alpha (nền đen phẳng) thì mới tách nền đen theo độ sáng như dưới:
- Texture sáng (blend 'lighter'): alpha = độ sáng lớn nhất của pixel, màu = rgb / alpha (bỏ trộn nền đen),
  vẽ cộng sáng trên sân đấu cho ra đúng như ảnh gốc trên nền đen.
- Texture tối (vết cào sâu, khói: blend 'source-over'): giữ màu gốc (lõi đen vẫn đen), alpha = độ sáng
  cộng với một quầng mờ lan từ vùng sáng ra để lõi đen sâu giữa các vết cào cũng hiện, nền đen xa thì trong suốt.
"""
import os
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'src', 'claw', '_atlas.png')
OUT = os.path.join(HERE, '..', '..', 'vfx', 'monster')
NAMES = ['claw_slash', 'slash_arc', 'dark_claw', 'deep_claw_mark', 'impact_flash', 'shockwave', 'smoke_trail', 'energy_shards', 'claw_afterimage']
DARK = {'deep_claw_mark': 9, 'dark_claw': 7, 'smoke_trail': 7, 'shockwave': 6}  # bán kính quầng (px ảnh gốc)
LONG = {'impact_flash': 320, 'energy_shards': 340}
TOPCUT = {'deep_claw_mark': 55}  # mũi vết trảo của ô trên lấn xuống
FLOOR = 10  # nhiễu nền đen (0..255)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def process(i, name):
    src = Image.open(SRC)
    has_alpha = src.mode in ('RGBA', 'LA') and np.array(src.convert('RGBA'))[..., 3].min() < 250
    im = src.convert('RGBA')
    W, H = im.size; cw, ch = W // 3, H // 3
    cell = np.array(im.crop(((i % 3) * cw, (i // 3) * ch, (i % 3 + 1) * cw, (i // 3 + 1) * ch))).astype(np.float32)
    rgb = cell[..., :3]
    cut = TOPCUT.get(name, 0); rgb[:cut] = 0; cell[:cut, :, 3] = 0
    mx = rgb.max(2)
    lum = np.clip((mx - FLOOR) / (255 - FLOOR), 0, 1)
    if has_alpha:
        al = cell[..., 3] / 255; col = rgb
    elif name in DARK:
        mask = Image.fromarray((smooth(lum * 3) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(DARK[name]))
        halo = np.array(mask).astype(np.float32) / 255
        al = np.maximum(lum ** .7, halo * .9)
        col = rgb
    else:
        al = lum
        col = np.where(al[..., None] > 0, (rgb - FLOOR).clip(0) / np.maximum(al[..., None], 1e-3), 0)
        col = col / np.maximum(1, col.max(2, keepdims=True) / 255) # giữ sắc độ khi vượt 255
    h, w = al.shape
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]).astype(np.float32)
    al = al * smooth((d - 6) / 22)  # mép ô: bỏ phần vết lấn sang từ ô bên cạnh
    a8 = (al * 255).clip(0, 255)
    ys, xs = np.where(a8 > 3)
    x0, y0, x1, y1 = max(0, xs.min() - 3), max(0, ys.min() - 3), min(w, xs.max() + 4), min(h, ys.max() + 4)
    out = Image.fromarray(np.dstack([col.clip(0, 255), a8]).astype(np.uint8), 'RGBA').crop((x0, y0, x1, y1))
    L = LONG.get(name, 400); s = min(1.0, L / max(out.size))
    if s < 1: out = out.resize((round(out.size[0] * s), round(out.size[1] * s)), Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name + '.webp'); out.save(p, 'WEBP', quality=80, alpha_quality=90, method=6)
    return name, out.size, os.path.getsize(p)


if __name__ == '__main__':
    tot = 0
    for i, n in enumerate(NAMES):
        name, (w, h), b = process(i, n); tot += b
        print(f'{name}: w {w}, h {h}, {b // 1024} KB')
    print(f'TOTAL {tot // 1024} KB')
