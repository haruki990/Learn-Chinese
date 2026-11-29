"""Xử lý 8 asset VFX Kiếm Tu: PNG gốc (tools/vfx/src/sword) -> WebP runtime (vfx/sword).

Mỗi ảnh:
 1. Bỏ lớp "sương" alpha rất thấp (alpha 2..14 phủ cả ảnh, tạo khung vuông mờ khi vẽ chế độ lighter).
 2. Làm mềm mép ảnh (một số glow bị cắt sát mép khi tách atlas -> tránh đường kẻ cứng).
 3. Cắt bỏ padding trong suốt thừa (giữ 3px), giữ nguyên tỷ lệ, chỉ thu nhỏ (không bao giờ phóng to).
 4. In ra manifest (kích thước, pivot, hướng gốc) để dán vào vfx/skills-sword.js.

Chạy: python tools/vfx/process_sword.py   (cần Pillow + numpy)
"""
import json, math, os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'src', 'sword')
OUT = os.path.join(HERE, '..', '..', 'vfx', 'sword')

# id: (cạnh dài runtime, feather mép px, feather đáy thêm px, chất lượng webp)
# GAMMA: làm gọn quầng sáng mờ quanh texture (alpha^g) để khi kéo dài bằng blend lighter không thành "hộp sáng"
GAMMA = {'trail': 1.6, 'giant_sword': 1.5}
CFG = {
    'slash':        (320, 10, 0, 80),
    'spirit_sword': (256, 10, 0, 82),
    'giant_sword':  (440, 10, 34, 80),   # mũi cự kiếm bị cắt phẳng ở đáy ảnh gốc -> làm mờ dần đáy
    'magic_circle': (420, 10, 0, 78),
    'impact':       (300, 10, 0, 80),
    'shockwave':    (256, 12, 0, 78),
    'trail':        (256, 12, 0, 80),
    'glow':         (160, 12, 0, 80),
}
HAZE = 14


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def process(name):
    long_edge, fe, fb, q = CFG[name]
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
    a = np.array(im).astype(np.float32)
    al = a[:, :, 3]
    al = np.clip((al - HAZE) / (255 - HAZE), 0, 1) ** GAMMA.get(name, 1.0) * 255
    h, w = al.shape
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]).astype(np.float32)
    al *= smooth(d / fe)
    if fb:
        al *= smooth((h - 1 - yy) / fb)
    a[:, :, 3] = al
    ys, xs = np.where(al > 2)
    x0, y0, x1, y1 = max(0, xs.min() - 3), max(0, ys.min() - 3), min(w, xs.max() + 4), min(h, ys.max() + 4)
    out = Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA').crop((x0, y0, x1, y1))
    cw, ch = out.size
    s = min(1.0, long_edge / max(cw, ch))
    if s < 1:
        out = out.resize((round(cw * s), round(ch * s)), Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + '.webp')
    out.save(path, 'WEBP', quality=q, alpha_quality=90, method=6)
    return dict(id=name, crop=(int(x0), int(y0), int(x1), int(y1)), scale=s, w=out.size[0], h=out.size[1], bytes=os.path.getsize(path))


# điểm đo trên ảnh gốc 443x444 (toạ độ pixel) -> chuyển sang toạ độ ảnh đã cắt
POINTS = {
    # kiếm: (chuôi, mũi). Hướng gốc = vector chuôi -> mũi
    'spirit_sword': {'hilt': (414, 92), 'tip': (46, 385)},
    'giant_sword': {'hilt': (345, 25), 'tip': (110, 440)},
    # vệt năng lượng: đầu sáng nhọn ở dưới-trái, đuôi xoè ở trên-phải
    'trail': {'tail': (430, 135), 'tip': (6, 318)},
}

if __name__ == '__main__':
    rows = []
    for n in CFG:
        r = process(n)
        x0, y0, _, _ = r['crop']
        sw, sh = (r['crop'][2] - x0), (r['crop'][3] - y0)
        P = POINTS.get(n)
        if P:
            a, b = list(P.values())
            ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
            r['nativeDeg'] = round(ang, 1)
            for k, (px, py) in P.items():
                r[k] = (round((px - x0) / sw, 3), round((py - y0) / sh, 3))
        rows.append(r)
    tot = sum(r['bytes'] for r in rows)
    for r in rows:
        print(json.dumps(r))
    print('TOTAL', tot, 'bytes =', round(tot / 1024, 1), 'KB')
