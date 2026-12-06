# Cắt 3 atlas VFX boss thế giới (3x3, alpha thật) + ảnh boss + nền -> WebP runtime
import sys, json
from PIL import Image, ImageFilter
import numpy as np
# Dùng: python tools/vfx/process_wboss.py hoc-tieng-trung <thư mục ảnh gốc Haru gửi>
U = sys.argv[2].rstrip('/') + '/'
OUT = sys.argv[1]  # thư mục hoc-tieng-trung
ATL = {
  'cthulhu': ('2d27daae-Cthulhu_skill.png', ['claw','tentacles','blackhole','seal','explosion','shockwave','rift','shards','smoke']),
  'surtr': ('316b9a90-Surtr_skill.png', ['sword','slash','meteor','seal','explosion','shockwave','crack','embers','smoke']),
  'banco': ('abbd50d6-B_n_C__Fantasy_VFX_Skill_Atlas-3.png', ['slash','axe','orb','seal','explosion','shockwave','fracture','shards','nebula']),
}
BOSS = {'cthulhu': ('cdf0cf8a-Cthulhu.png', 'b3a6fb6e-Cthulhu_background.png'),
        'surtr': ('3a8ef06b-Surtr.png', 'f1e2ad7b-Surtr_background.png'),
        'banco': ('fcd977e1-ban_Co.png', '1b26edbb-banCo_BACKGROUND.png')}
LONG = 420
def best_cut(prof, nom, win=70):
    lo, hi = nom - win, nom + win
    seg = prof[lo:hi]
    return lo + int(np.argmin(seg))
def trim(im, thr=6, pad=4):
    a = np.array(im)[:, :, 3]
    ys, xs = np.where(a > thr)
    x0, x1, y0, y1 = max(0, xs.min()-pad), min(im.width, xs.max()+pad+1), max(0, ys.min()-pad), min(im.height, ys.max()+pad+1)
    return im.crop((x0, y0, x1, y1))
def feather(im, f=14):
    a = np.array(im).astype(np.float32); h, w = a.shape[:2]
    yy = np.minimum(np.arange(h), np.arange(h)[::-1])[:, None]; xx = np.minimum(np.arange(w), np.arange(w)[::-1])[None, :]
    m = np.clip(np.minimum(yy, xx) / f, 0, 1)
    a[:, :, 3] *= m
    return Image.fromarray(a.astype(np.uint8), 'RGBA')
info = {}
for bid, (f, names) in ATL.items():
    im = Image.open(U + f).convert('RGBA'); A = np.array(im)[:, :, 3].astype(np.float64)
    W, H = im.size
    cx = [0, best_cut(A.sum(0), W//3), best_cut(A.sum(0), 2*W//3), W]
    # cắt hàng riêng cho từng cột
    import os; os.makedirs(f'{OUT}/vfx/wboss/{bid}', exist_ok=True)
    k = 0
    cells = {}
    for r in range(3):
        for c in range(3):
            colA = A[:, cx[c]:cx[c+1]].sum(1)
            cy = [0, best_cut(colA, H//3), best_cut(colA, 2*H//3), H]
            cells[(r, c)] = (cx[c], cy[r], cx[c+1], cy[r+1])
    for r in range(3):
        for c in range(3):
            n = names[r*3+c]; box = cells[(r, c)]
            t = trim(feather(im.crop(box)))
            s = min(1, LONG / max(t.size)); t2 = t.resize((max(1, round(t.width*s)), max(1, round(t.height*s))), Image.LANCZOS)
            p = f'{OUT}/vfx/wboss/{bid}/{n}.webp'; t2.save(p, 'WEBP', quality=84, method=6)
            info[f'{bid}/{n}'] = [t2.width, t2.height, t.width, t.height]
    print(bid, 'cuts', cx, cells)
for bid, (bf, gf) in BOSS.items():
    b = trim(Image.open(U + bf).convert('RGBA'), thr=10)
    s = min(1, 820 / max(b.size)); b = b.resize((round(b.width*s), round(b.height*s)), Image.LANCZOS)
    b.save(f'{OUT}/bosses/wb_{bid}.webp', 'WEBP', quality=86, method=6); info['boss/'+bid] = list(b.size)
    g = Image.open(U + gf).convert('RGB')
    # 1672x941 -> 1280x720 (16:9)
    g = g.resize((1280, round(941*1280/1672)), Image.LANCZOS); top = (g.height - 720)//2
    g.crop((0, top, 1280, top+720)).save(f'{OUT}/bg/wb_{bid}.webp', 'WEBP', quality=82, method=6)
print(json.dumps(info))
