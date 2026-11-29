"""Tách atlas 8 asset (4 cột x 2 hàng, nền alpha) thành 8 PNG riêng, KHÔNG cắt theo lưới cứng
(một số asset tràn sang ô bên cạnh, ví dụ đuôi phượng hoàng). Dùng thành phần liên thông trên alpha:
mảnh lớn = asset chính, tàn lửa nhỏ gán cho asset chính gần nhất. Mỗi asset chỉ giữ pixel của nó.

Chạy: python tools/vfx/split_atlas.py <atlas.png> <thư-mục-ra> tên1 tên2 ... tên8 [--thr=12]   (thứ tự trái->phải, trên->dưới)
Cần: Pillow, numpy, scipy
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

args = [a for a in sys.argv[1:] if not a.startswith('--thr=')]
THR = int(next((a[6:] for a in sys.argv[1:] if a.startswith('--thr=')), 12))  # atlas có lớp sương nền (vd Mộc): --thr=48
src, out, names = args[0], args[1], args[2:]
im = Image.open(src).convert('RGBA'); A = np.array(im); al = A[:, :, 3]
H, W = al.shape
mask = al > THR
lab, n = nd.label(nd.binary_dilation(mask, iterations=4))
sizes = nd.sum(mask, lab, range(1, n + 1))
objs = nd.find_objects(lab)
cents = nd.center_of_mass(mask, lab, range(1, n + 1))
cw, ch = W / 4, H / 2
# asset chính của mỗi ô = thành phần lớn nhất có tâm nằm trong ô
main = {}
for i in range(n):
    cy, cx = cents[i]
    cell = int(cy // ch) * 4 + int(cx // cw)
    if cell not in main or sizes[i] > sizes[main[cell]]: main[cell] = i
owner = np.zeros(n, int) - 1
for cell, i in main.items(): owner[i] = cell
def dist_to_box(cy, cx, sl):
    y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
    dy = max(y0 - cy, 0, cy - y1); dx = max(x0 - cx, 0, cx - x1); return (dx * dx + dy * dy) ** .5
for i in range(n):
    if owner[i] >= 0: continue
    cy, cx = cents[i]
    owner[i] = min(main, key=lambda c: dist_to_box(cy, cx, objs[main[c]]))
os.makedirs(out, exist_ok=True)
# mỗi pixel (kể cả quầng sáng mờ dưới ngưỡng) thuộc về asset có mảnh gần nhất
cellmap_lab = np.zeros(n + 1, int) - 1; cellmap_lab[1:] = owner
_, (iy, ix) = nd.distance_transform_edt(lab == 0, return_indices=True)
pix_owner = cellmap_lab[lab[iy, ix]]
for cell in range(8):
    m = pix_owner == cell
    ys, xs = np.where(m & (al > THR))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    g = 24  # giữ thêm quầng sáng quanh hình
    y0, y1, x0, x1 = max(0, y0 - g), min(H, y1 + g), max(0, x0 - g), min(W, x1 + g)
    part = A[y0:y1, x0:x1].copy(); part[:, :, 3] = np.where(m[y0:y1, x0:x1], part[:, :, 3], 0)
    pad = 6; P = np.zeros((part.shape[0] + 2 * pad, part.shape[1] + 2 * pad, 4), np.uint8); P[pad:-pad, pad:-pad] = part
    Image.fromarray(P, 'RGBA').save(os.path.join(out, names[cell] + '.png'))
    print(names[cell], 'atlas box', (int(x0), int(y0), int(x1), int(y1)), 'size', P.shape[1], 'x', P.shape[0], 'pieces', int((owner == cell).sum()))
