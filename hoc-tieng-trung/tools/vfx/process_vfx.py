"""Xử lý asset VFX của một nhân vật: PNG gốc (tools/vfx/src/<nhóm>) -> WebP runtime (vfx/<nhóm>).
Nhóm hiện có: sword, hoa, thuy, moc, dia, loi, bang, phong. Thêm nhóm mới: thêm mục vào GROUPS bên dưới.

Mỗi ảnh:
 1. Bỏ lớp "sương" alpha rất thấp (alpha 2..14 phủ cả ảnh, tạo khung vuông mờ khi vẽ chế độ lighter).
 2. Làm mềm mép ảnh (một số glow bị cắt sát mép khi tách atlas -> tránh đường kẻ cứng).
 3. Cắt bỏ padding trong suốt thừa (giữ 3px), giữ nguyên tỷ lệ, chỉ thu nhỏ (không bao giờ phóng to).
 4. In ra manifest (kích thước, pivot, hướng gốc) để dán vào vfx/skills-sword.js.

Chạy: python tools/vfx/process_vfx.py <nhóm>   (cần Pillow + numpy). Atlas nhiều asset: tách trước bằng split_atlas.py
"""
import json, math, os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GROUP = sys.argv[1] if len(sys.argv) > 1 else 'sword'
SRC = os.path.join(HERE, 'src', GROUP)
OUT = os.path.join(HERE, '..', '..', 'vfx', GROUP)

# id: (cạnh dài runtime, feather mép px, feather đáy thêm px, chất lượng webp)
# GAMMA: làm gọn quầng sáng mờ quanh texture (alpha^g) để khi kéo dài bằng blend lighter không thành "hộp sáng"
GROUPS = {
    'sword': dict(
        CFG={'slash': (320, 10, 0, 80), 'spirit_sword': (256, 10, 0, 82), 'giant_sword': (440, 10, 34, 80), 'magic_circle': (420, 10, 0, 78),
             'impact': (300, 10, 0, 80), 'shockwave': (256, 12, 0, 78), 'trail': (256, 12, 0, 80), 'glow': (160, 12, 0, 80)},
        GAMMA={'trail': 1.6, 'giant_sword': 1.5},
        # điểm đo trên ảnh gốc (pixel): kiếm (chuôi, mũi); trail (đuôi xoè, đầu nhọn)
        POINTS={'spirit_sword': {'hilt': (414, 92), 'tip': (46, 385)}, 'giant_sword': {'hilt': (345, 25), 'tip': (110, 440)},
                'trail': {'tail': (430, 135), 'tip': (6, 318)}}),
    'hoa': dict(
        CFG={'fireball': (300, 8, 0, 80), 'phoenix': (420, 8, 0, 80), 'flame_pillar': (320, 8, 0, 80), 'magic_circle': (420, 8, 0, 78),
             'explosion': (320, 8, 0, 80), 'fire_ring': (300, 8, 0, 78), 'trail': (280, 8, 0, 80), 'glow': (160, 10, 0, 80)},
        GAMMA={'trail': 1.4, 'fireball': 1.15},
        # quả cầu lửa: (đuôi, lõi sáng); phượng hoàng: (đuôi, mỏ); trail: (đuôi, đầu nhọn)
        POINTS={'fireball': {'tail': (430, 110), 'tip': (80, 180)}, 'phoenix': {'tail': (380, 400), 'tip': (35, 170)},
                'trail': {'tail': (440, 70), 'tip': (15, 157)}}),
    'thuy': dict(
        CFG={'water_orb': (256, 8, 0, 80), 'splash': (320, 8, 0, 80), 'dragon': (420, 8, 0, 80), 'ripple': (320, 8, 0, 78),
             'vortex': (340, 8, 0, 80), 'stream': (300, 8, 0, 80), 'magic_circle': (420, 8, 0, 78), 'glow': (200, 8, 0, 80)},
        GAMMA={'stream': 1.5, 'dragon': 1.25}, HAZE=30,  # quầng xanh mờ quanh rồng/dòng nước tạo hộp mờ khi vẽ lớn
        POINTS={'stream': {'tail': (440, 45), 'tip': (40, 270)}}),
    'moc': dict(  # atlas Mộc có lớp sương trắng phủ nền (alpha 10–60): HAZE cao hơn
        CFG={'vine_whip': (380, 10, 0, 80), 'leaf_blades': (300, 10, 0, 80), 'lotus': (360, 10, 0, 80), 'vine_cage': (380, 10, 0, 80),
             'leaf_storm': (320, 10, 0, 80), 'wood_burst': (320, 10, 0, 80), 'magic_circle': (420, 10, 0, 78), 'glow': (220, 10, 0, 80)},
        GAMMA={}, HAZE=40, DESAT=(.2, .22, 225),  # sương nền màu trắng xám: bỏ pixel ít bão hoà + alpha thấp
        POINTS={'leaf_blades': {'tail': (450, 100), 'tip': (120, 185)}, 'vine_whip': {'tail': (430, 90), 'tip': (30, 320)}}),
    'dia': dict(
        CFG={'boulder': (300, 8, 0, 82), 'rock_burst': (330, 8, 0, 80), 'mountain': (420, 8, 0, 80), 'quake_ring': (320, 8, 0, 78),
             'rock_spikes': (330, 8, 0, 80), 'dust_trail': (300, 8, 0, 78), 'magic_circle': (420, 8, 0, 78), 'glow': (220, 8, 0, 80)},
        GAMMA={},
        POINTS={'boulder': {'tail': (440, 130), 'tip': (40, 250)}, 'dust_trail': {'tail': (450, 120), 'tip': (40, 250)}}),
    'loi': dict(  # khói tím là một phần hình; chỉ bỏ sương rất mờ
        CFG={'orb': (280, 8, 0, 80), 'serpent': (420, 8, 0, 80), 'thunder_pillar': (340, 8, 0, 80), 'magic_circle': (420, 8, 0, 78),
             'explosion': (330, 8, 0, 80), 'shockwave': (320, 8, 0, 78), 'trail': (300, 8, 0, 80), 'glow': (220, 8, 0, 80)},
        GAMMA={'trail': 1.4, 'serpent': 1.15}, HAZE=24,
        POINTS={'orb': {'tail': (400, 110), 'tip': (145, 195)}, 'trail': {'tail': (445, 55), 'tip': (30, 322)}}),
    'bang': dict(
        CFG={'ice_spear': (300, 8, 0, 82), 'frost_wolf': (420, 8, 0, 80), 'ice_pillar': (340, 8, 0, 80), 'magic_circle': (420, 8, 0, 78),
             'shatter': (330, 8, 0, 80), 'frost_ring': (320, 8, 0, 78), 'frost_trail': (300, 8, 0, 80), 'ice_bloom': (320, 8, 0, 80)},
        GAMMA={'frost_trail': 1.4, 'ice_spear': 1.2, 'frost_wolf': 1.15}, HAZE=30,
        POINTS={'ice_spear': {'tail': (420, 60), 'tip': (25, 148)}, 'frost_trail': {'tail': (400, 60), 'tip': (35, 248)}}),
    'phong': dict(  # atlas Phong có sương xanh nhạt phủ quanh: HAZE cao + bỏ pixel ít bão hoà alpha thấp
        CFG={'wind_blade': (300, 10, 0, 80), 'wind_swirl': (320, 10, 0, 80), 'tornado': (360, 10, 0, 80), 'magic_circle': (420, 10, 0, 78),
             'pressure_burst': (330, 10, 0, 80), 'wind_ring': (320, 10, 0, 78), 'wind_trail': (300, 10, 0, 80), 'wind_orb': (260, 10, 0, 80)},
        GAMMA={'wind_trail': 1.3}, HAZE=36, DESAT=(.12, .18, 170),
        POINTS={'wind_blade': {'tail': (400, 80), 'tip': (60, 220)}, 'wind_trail': {'tail': (450, 118), 'tip': (25, 218)}}),
}
CFG, GAMMA, POINTS = GROUPS[GROUP]['CFG'], GROUPS[GROUP]['GAMMA'], GROUPS[GROUP]['POINTS']
HAZE = GROUPS[GROUP].get('HAZE', 14)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def process(name):
    long_edge, fe, fb, q = CFG[name]
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
    a = np.array(im).astype(np.float32)
    al = a[:, :, 3]
    D = GROUPS[GROUP].get('DESAT')
    if D:  # lớp sương trắng: pixel gần trắng xám (bão hoà thấp) và alpha thấp thì xoá dần
        rgb = a[:, :, :3]; mx = rgb.max(2); sat = (mx - rgb.min(2)) / np.maximum(mx, 1)
        k = smooth((sat - D[0]) / D[1]); al = np.where(al < D[2], al * k, al)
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
