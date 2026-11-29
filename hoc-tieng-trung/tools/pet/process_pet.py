"""Chuẩn hoá atlas linh thú (lưới cols x rows, nền alpha) thành 1 atlas WebP đều ô cho pet-engine.js.

Chạy: python tools/pet/process_pet.py <atlas.png> <out.webp> <cols> <rows> [--cell=WxH] [--thr=40]
- Tách theo thành phần liên thông trên alpha (phần tràn sang ô bên vẫn về đúng khung).
- Mỗi khung giữ nguyên tỷ lệ gốc, cùng 1 hệ số thu nhỏ cho mọi khung (không kéo giãn từng khung).
- Pivot: tâm khối alpha đặc (bỏ quầng mờ), đặt vào giữa ô để mọi khung khớp nhau khi đổi khung.
In ra JSON meta (cell, cols, rows, scale) để dán vào PetRegistry.
Cần: Pillow, numpy, scipy
"""
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd

args = [a for a in sys.argv[1:] if not a.startswith('--')]
opt = dict(a[2:].split('=') for a in sys.argv[1:] if a.startswith('--'))
src, out, C, R = args[0], args[1], int(args[2]), int(args[3])
THR = int(opt.get('thr', 40))
CW, CH = (int(v) for v in opt.get('cell', '320x240').split('x'))
A = np.array(Image.open(src).convert('RGBA')); al = A[:, :, 3]; H, W = al.shape
cw, ch = W / C, H / R
mask = al > THR
lab, n = nd.label(nd.binary_dilation(mask, iterations=3))
cents = nd.center_of_mass(mask, lab, range(1, n + 1))
# mỗi thành phần thuộc ô chứa tâm của nó; mỗi pixel (kể cả quầng mờ) thuộc thành phần gần nhất
owner = np.array([-1] + [min(R - 1, int(cy // ch)) * C + min(C - 1, int(cx // cw)) for cy, cx in cents])
_, (iy, ix) = nd.distance_transform_edt(lab == 0, return_indices=True)
pix = owner[lab[iy, ix]]
frames = []
for i in range(R * C):
    m = pix == i
    solid = m & (al > 200)
    ys, xs = np.where(m & (al > 8))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    cy, cx = nd.center_of_mass(solid)
    part = A[y0:y1, x0:x1].copy(); part[:, :, 3] = np.where(m[y0:y1, x0:x1], part[:, :, 3], 0)
    frames.append((part, cx - x0, cy - y0))
# hệ số chung: khung lớn nhất (tính từ pivot) vẫn lọt ô
need = max(max(px, p.shape[1] - px) * 2 / CW for p, px, py in frames)
need = max(need, max(max(py, p.shape[0] - py) * 2 / CH for p, px, py in frames))
k = 1 / need * .98
out_im = Image.new('RGBA', (CW * C, CH * R), (0, 0, 0, 0))
for i, (p, px, py) in enumerate(frames):
    im = Image.fromarray(p, 'RGBA')
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    im = im.resize((w, h), Image.LANCZOS)
    ox = (i % C) * CW + round(CW / 2 - px * k); oy = (i // C) * CH + round(CH / 2 - py * k)
    out_im.alpha_composite(im, (ox, oy))
out_im.save(out, 'WEBP', quality=int(opt.get('q', 80)), method=6, alpha_quality=int(opt.get('aq', 80)))
print(json.dumps({'cols': C, 'rows': R, 'cellW': CW, 'cellH': CH, 'scale': round(k, 4), 'srcFrame': [round(cw), round(ch)]}))
