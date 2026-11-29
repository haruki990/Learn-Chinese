"""Tách atlas 8 asset (4 cột x 2 hàng, nền alpha) thành 8 PNG riêng, KHÔNG cắt theo lưới cứng
(một số asset tràn sang ô bên cạnh, ví dụ đuôi phượng hoàng). Dùng thành phần liên thông trên alpha:
mảnh lớn = asset chính, tàn lửa nhỏ gán cho asset chính gần nhất. Mỗi asset chỉ giữ pixel của nó.

Chạy: python tools/vfx/split_atlas.py <atlas.png> <thư-mục-ra> tên1 tên2 ... tên8   (thứ tự trái->phải, trên->dưới)
Cần: Pillow, numpy, scipy
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
im = Image.open(src).convert('RGBA'); A = np.array(im); al = A[:, :, 3]
H, W = al.shape
mask = al > 12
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
for cell in range(8):
    ids = [i + 1 for i in range(n) if owner[i] == cell]
    m = np.isin(lab, ids)
    ys, xs = np.where(m & (al > 0))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    part = A[y0:y1, x0:x1].copy(); part[:, :, 3] = np.where(m[y0:y1, x0:x1], part[:, :, 3], 0)
    pad = 6; P = np.zeros((part.shape[0] + 2 * pad, part.shape[1] + 2 * pad, 4), np.uint8); P[pad:-pad, pad:-pad] = part
    Image.fromarray(P, 'RGBA').save(os.path.join(out, names[cell] + '.png'))
    print(names[cell], 'atlas box', (int(x0), int(y0), int(x1), int(y1)), 'size', P.shape[1], 'x', P.shape[0], 'pieces', len(ids))
