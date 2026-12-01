"""Thiên Lôi Độ Kiếp: xử lý 5 atlas (thienkiep1..5) + nền tế đàn -> WebP runtime ở vfx/trib/.

Mỗi atlas có 9 texture (trái->phải, trên->dưới): lightning_bolt, lightning_branch, storm_vortex, energy_charge,
impact_flash, shockwave, ground_crack, lightning_particles, dissolve_smoke.

 1. Atlas có alpha thật (thienkiep1) giữ nguyên alpha.
    Atlas bị bake nền caro trắng/xám (thienkiep2..5): "color to alpha" so với nền trắng, trừ ngưỡng caro,
    làm mượt alpha vùng quầng mờ (caro còn in trong quầng sáng), rồi lấp lõi sáng trắng (lỗ trắng nằm giữa hình)
    để không bị thủng lõi khi vẽ chế độ lighter.
 2. Tách 9 texture theo thành phần liên thông thật (KHÔNG cắt lưới 3x3): mỗi mảnh gán cho ô gợi ý (SEEDS) chứa
    phần lớn mảnh đó; mảnh dính 2 ô (vd tia sét chạm vòng linh lực) thì chia pixel theo ô gần nhất.
 3. Cắt sát bounding box thật (+đệm), thu nhỏ theo cạnh dài, lưu WebP alpha, in manifest.

Chạy: python tools/vfx/process_trib.py   (cần Pillow, numpy, scipy). Nguồn ở tools/vfx/src/trib/.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'src', 'trib')
OUT = os.path.join(HERE, '..', '..', 'vfx', 'trib')
DEBUG = os.environ.get('TRIB_DEBUG')
NAMES = ['lightning_bolt', 'lightning_branch', 'storm_vortex', 'energy_charge', 'impact_flash',
         'shockwave', 'ground_crack', 'lightning_particles', 'dissolve_smoke']
# cạnh dài runtime (chỉ thu nhỏ)
SIZE = {'lightning_bolt': 640, 'lightning_branch': 420, 'storm_vortex': 720, 'energy_charge': 420, 'impact_flash': 420,
        'shockwave': 512, 'ground_crack': 480, 'lightning_particles': 360, 'dissolve_smoke': 480}
# ô gợi ý (x0, y0, x1, y1) trên atlas 1536x1024, theo thứ tự NAMES. Chỉ để gán mảnh, bbox thật lấy từ alpha.
SEEDS = {
    1: [(40, 20, 380, 670), (390, 30, 880, 340), (890, 20, 1520, 310), (380, 370, 740, 660), (770, 360, 1080, 690),
        (1140, 410, 1510, 670), (40, 760, 530, 1010), (590, 740, 930, 990), (950, 700, 1500, 1000)],
    2: [(60, 0, 470, 420), (510, 0, 940, 390), (950, 20, 1520, 370), (90, 460, 380, 720), (470, 420, 940, 710),
        (940, 440, 1510, 720), (10, 770, 540, 990), (560, 760, 950, 1020), (940, 720, 1520, 1000)],
    3: [(80, 0, 420, 472), (480, 0, 960, 370), (960, 20, 1510, 350), (20, 480, 510, 730), (530, 420, 960, 710),
        (970, 410, 1510, 670), (20, 740, 500, 1010), (540, 740, 980, 1000), (1010, 720, 1500, 990)],
    4: [(20, 0, 440, 432), (430, 20, 980, 420), (940, 10, 1520, 410), (20, 440, 470, 730), (500, 380, 960, 720),
        (970, 460, 1520, 720), (20, 760, 520, 1010), (520, 770, 950, 1000), (960, 730, 1490, 990)],
    5: [(20, 0, 520, 440), (500, 0, 950, 430), (940, 10, 1520, 430), (20, 444, 510, 730), (500, 420, 930, 730),
        (940, 440, 1520, 720), (20, 730, 540, 1010), (560, 740, 960, 1020), (980, 730, 1520, 1010)],
}


def core_holes(C, m):
    """Lõi sáng trắng = lỗ sáng nằm trong hình, không chứa ô caro xám trung tính."""
    P = np.pad(m, 1, constant_values=True)               # viền ảnh coi như kín (tia sét chạm mép trên)
    holes = (nd.binary_fill_holes(P) & ~P)[1:-1, 1:-1]
    lab, n = nd.label(holes)
    core = np.zeros_like(m)
    if not n: return core
    mx, mn = C.max(2), C.min(2)
    grey = ((mx - mn) < 7) & (C.mean(2) > 222) & (C.mean(2) < 248)
    sizes = nd.sum(np.ones(m.shape), lab, range(1, n + 1))
    gf = nd.sum(grey, lab, range(1, n + 1)) / np.maximum(sizes, 1)
    for i in range(n):
        if gf[i] < .04 and sizes[i] < 60000: core |= lab == i + 1
    return core


def unbake_checker(rgb):
    """Ảnh RGB bị bake nền caro trắng (~254) / xám (~236). Trả 2 bản RGBA:
    glow  (dùng cho blend lighter): màu = màu gốc, alpha = đường bao mượt -> giữ lõi trắng và viền glow;
    solid (dùng cho source-over: mây, khói, đất nứt): color-to-alpha so với nền trắng."""
    C = rgb.astype(np.float32)
    a_raw = (255.0 - C).max(2) / 255.0
    a_s = nd.gaussian_filter(a_raw, 6)
    # --- solid
    w = np.clip((a_raw - .22) / .2, 0, 1)
    a = a_raw * w + np.minimum(a_raw, a_s + .02) * (1 - w)
    a = np.clip((a - .1) / .9, 0, 1)
    a_c = np.maximum(a, 1e-3)[..., None]
    F = np.clip((C - (1 - a_c) * 255.0) / a_c, 0, 255)
    solid = np.dstack([F, a * 255]).round().astype(np.uint8)
    # --- glow
    env = np.clip((np.maximum(a_s, a_raw * w) - .07) / .22, 0, 1)
    core = core_holes(C, env > .3)
    cw = np.clip(nd.gaussian_filter(core.astype(np.float32), 4) * 2.2, 0, 1) if core.any() else np.zeros_like(env)
    # vùng trắng sữa nhạt quanh tia (sáng gần bằng nền) -> giảm alpha để khi cộng sáng không thành màn sương xám
    wh = (C.min(2) / 255.0) ** 3
    # sợi lõi trắng mảnh nằm giữa quầng màu (không kín nên không phải "lỗ"): closing lấp lại, chỉ áp cho pixel gần trắng
    env_c = nd.grey_closing(env, size=(17, 17))
    white = np.clip((C.min(2) - 218) / 30, 0, 1)
    # ...nhưng không lấp túi nền caro kẹt giữa các nhánh: ở đó có ô xám trung tính (lõi trắng thì chuyển sang màu, không xám)
    neutral = ((C.max(2) - C.min(2)) < 8) & (C.mean(2) > 224) & (C.mean(2) < 249)
    gd = nd.uniform_filter(neutral.astype(np.float32), 21)
    fill = nd.gaussian_filter(env_c, 1.5) * white * np.clip(1 - gd * 16, 0, 1)
    env = np.maximum(np.maximum((env ** 1.3) * (1 - .8 * wh), cw), fill)
    glow = np.dstack([C, env * 255]).round().astype(np.uint8)
    return glow, solid


GLOW = {'lightning_bolt', 'lightning_branch', 'energy_charge', 'impact_flash', 'shockwave', 'lightning_particles'}


def load(n):
    im = Image.open(os.path.join(SRC, 'thienkiep%d.png' % n))
    if im.mode == 'RGBA' and np.array(im)[:, :, 3].min() < 5:
        A = np.array(im).copy()
        # bỏ sương alpha cực thấp
        al = A[:, :, 3].astype(np.float32)
        A[:, :, 3] = np.clip((al - 6) / (255 - 6) * 255, 0, 255).astype(np.uint8)
        return A, A
    return unbake_checker(np.array(im.convert('RGB')))


def split(A, seeds):
    al = A[:, :, 3]
    H, W = al.shape
    mask = al > 20
    lab, n = nd.label(nd.binary_dilation(mask, iterations=2))
    boxid = np.full((H, W), -1, int)
    for k, (x0, y0, x1, y1) in enumerate(seeds): boxid[y0:y1, x0:x1] = k
    # pixel ngoài mọi ô -> ô gần nhất
    _, (iy, ix) = nd.distance_transform_edt(boxid < 0, return_indices=True)
    near = boxid[iy, ix]
    owner = np.full((H, W), -1, int)
    for i, sl in enumerate(nd.find_objects(lab)):
        m = lab[sl] == i + 1
        votes = np.bincount(near[sl][m & mask[sl]], minlength=9)
        if votes.sum() == 0: continue
        k = votes.argmax()
        o = owner[sl]
        if votes[k] >= .9 * votes.sum(): o[m] = k
        else: o[m] = near[sl][m]
    # quầng mờ dưới ngưỡng -> mảnh gần nhất
    _, (iy, ix) = nd.distance_transform_edt(owner < 0, return_indices=True)
    pix = owner[iy, ix]
    parts = []
    for k in range(9):
        m = pix == k
        ys, xs = np.where(m & (al > 24))
        g = 10
        y0, y1, x0, x1 = max(0, ys.min() - g), min(H, ys.max() + 1 + g), max(0, xs.min() - g), min(W, xs.max() + 1 + g)
        P = A[y0:y1, x0:x1].copy()
        P[:, :, 3] = np.where(m[y0:y1, x0:x1], P[:, :, 3], 0)
        # mờ mép crop để không có đường cắt cứng
        f = 8
        h, w = P.shape[:2]
        ry = np.minimum(np.arange(h), np.arange(h)[::-1]) / f
        rx = np.minimum(np.arange(w), np.arange(w)[::-1]) / f
        P[:, :, 3] = (P[:, :, 3] * np.clip(np.minimum(ry[:, None], rx[None, :]), 0, 1)).astype(np.uint8)
        parts.append((P, (int(x0), int(y0), int(x1), int(y1))))
    return parts


def main():
    os.makedirs(OUT, exist_ok=True)
    man = {}
    only = [int(x) for x in sys.argv[1:]] or [1, 2, 3, 4, 5]
    for n in only:
        G, S = load(n)
        d = os.path.join(OUT, str(n)); os.makedirs(d, exist_ok=True)
        man[n] = {}
        pg, ps = split(G, SEEDS[n]), split(S, SEEDS[n])
        for k, name in enumerate(NAMES):
            P, box = (pg if name in GLOW else ps)[k]
            im = Image.fromarray(P, 'RGBA')
            if DEBUG:
                q = np.array(im).astype(np.float32); bgc = np.array([10, 12, 24], np.float32)
                al = q[:, :, 3:] / 255
                o = bgc + q[:, :, :3] * al if name in GLOW else bgc * (1 - al) + q[:, :, :3] * al
                Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).save(os.path.join(DEBUG, '%d_%s.jpg' % (n, name)))
            s = SIZE[name] / max(im.size)
            if s < 1: im = im.resize((round(im.size[0] * s), round(im.size[1] * s)), Image.LANCZOS)
            p = os.path.join(d, name + '.webp')
            im.save(p, 'WEBP', quality=82, method=6)
            man[n][name] = [im.size[0], im.size[1]]
            print(n, name, 'atlas box', box, '->', im.size, os.path.getsize(p) // 1024, 'KB')
    bg = Image.open(os.path.join(SRC, 'te-dan.png')).convert('RGB')
    bg.save(os.path.join(OUT, 'altar.webp'), 'WEBP', quality=84, method=6)
    print('altar', bg.size, os.path.getsize(os.path.join(OUT, 'altar.webp')) // 1024, 'KB')
    print(json.dumps(man))


if __name__ == '__main__':
    main()
