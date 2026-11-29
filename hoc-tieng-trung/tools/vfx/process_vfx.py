"""Xử lý asset VFX của một nhân vật: PNG gốc (tools/vfx/src/<nhóm>) -> WebP runtime (vfx/<nhóm>).
Nhóm hiện có: sword, hoa, thuy, moc, dia, loi, bang, phong, hon, quang, doc, khong, thoi, kimcuong, dan, khi, tran, thu, am, co. Thêm nhóm mới: thêm mục vào GROUPS bên dưới.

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
    'hon': dict(  # khói u minh xám tím mờ phủ quanh: HAZE + DESAT. 'claw' = vuốt lấy từ atlas Độc, đổi màu sang tím (atlas Hồn không có quỷ trảo)
        CFG={'skull_orb': (280, 8, 0, 80), 'soul_burst': (330, 8, 0, 80), 'ghost_spirits': (420, 8, 0, 80), 'altar': (360, 8, 0, 80),
             'vortex': (330, 8, 0, 80), 'soul_trail': (300, 8, 0, 80), 'magic_circle': (420, 8, 0, 78), 'soul_flame': (240, 8, 0, 80),
             'claw': (340, 8, 0, 80)},
        GAMMA={'soul_trail': 1.4, 'ghost_spirits': 1.15}, HAZE=30, DESAT=(.12, .18, 170),
        SRCMAP={'claw': ('doc', 'fang_slash')}, HUE={'claw': .76},
        POINTS={'soul_trail': {'tail': (434, 70), 'tip': (34, 298)}, 'claw': {'tail': (400, 40), 'tip': (90, 400)}}),
    'quang': dict(  # quầng vàng kem mờ phủ quanh: HAZE cao
        CFG={'light_orb': (280, 8, 0, 82), 'light_burst': (330, 8, 0, 80), 'light_trail': (300, 8, 0, 80), 'sigil': (380, 8, 0, 80),
             'swirl': (320, 8, 0, 80), 'light_lance': (300, 8, 0, 82), 'magic_circle': (420, 8, 0, 78), 'halo': (300, 8, 0, 80)},
        GAMMA={'light_trail': 1.3, 'light_lance': 1.2}, HAZE=40, DESAT=(.1, .15, 150),
        POINTS={'light_trail': {'tail': (444, 57), 'tip': (34, 337)}, 'light_lance': {'tail': (448, 117), 'tip': (36, 302)}}),
    'doc': dict(
        CFG={'poison_orb': (300, 8, 0, 80), 'serpent': (420, 8, 0, 80), 'fang_slash': (340, 8, 0, 80), 'magic_circle': (420, 8, 0, 78),
             'splash': (330, 8, 0, 80), 'pool': (340, 8, 0, 78), 'smoke_trail': (300, 8, 0, 80), 'skull_cloud': (320, 8, 0, 80)},
        GAMMA={'smoke_trail': 1.2}, HAZE=20,
        POINTS={'poison_orb': {'tail': (440, 44), 'tip': (155, 254)}, 'smoke_trail': {'tail': (439, 64), 'tip': (37, 284)}}),
    'khong': dict(  # sương tím nhạt phủ quanh: HAZE + DESAT
        CFG={'void_orb': (280, 8, 0, 80), 'rift': (330, 8, 0, 80), 'black_hole': (360, 8, 0, 80), 'magic_circle': (420, 8, 0, 78),
             'burst': (330, 8, 0, 80), 'shockwave': (320, 8, 0, 78), 'rift_trail': (300, 8, 0, 80), 'portal': (300, 8, 0, 80)},
        GAMMA={'rift_trail': 1.3, 'rift': 1.1}, HAZE=30, DESAT=(.12, .18, 170),
        POINTS={'rift_trail': {'tail': (470, 90), 'tip': (40, 400)}}),
    'thoi': dict(  # quầng trắng kem dày phủ toàn atlas: tách --thr=130, HAZE cao + DESAT
        CFG={'clock': (420, 8, 0, 80), 'time_wheel': (340, 8, 0, 80), 'gears': (300, 8, 0, 80), 'magic_circle': (420, 8, 0, 78),
             'burst': (330, 8, 0, 80), 'ripple': (320, 8, 0, 78), 'afterimage': (340, 8, 0, 80), 'hourglass': (260, 8, 0, 80)},
        GAMMA={'afterimage': 1.2}, HAZE=40, DESAT=(.1, .15, 150),
        POINTS={}),
    'kimcuong': dict(  # quầng vàng kem dày: HAZE cao + DESAT
        CFG={'palm': (360, 8, 0, 82), 'bell': (400, 8, 0, 82), 'lotus_seal': (400, 8, 0, 80), 'crystal_orb': (280, 8, 0, 80),
             'burst': (330, 8, 0, 80), 'shockwave': (320, 8, 0, 78), 'palm_trail': (340, 8, 0, 80), 'crystal': (260, 8, 0, 80)},
        GAMMA={'palm_trail': 1.2}, HAZE=40, DESAT=(.1, .15, 150),
        POINTS={'palm_trail': {'tail': (470, 300), 'tip': (100, 180)}}),
    'dan': dict(  # quầng ngọc lục mờ: HAZE + DESAT nhẹ
        CFG={'pills': (300, 8, 0, 80), 'furnace': (380, 8, 0, 82), 'flame': (320, 8, 0, 80), 'magic_circle': (420, 8, 0, 78),
             'burst': (330, 8, 0, 80), 'ring': (320, 8, 0, 78), 'trail': (300, 8, 0, 80), 'golden_pill': (300, 8, 0, 82)},
        GAMMA={'trail': 1.3}, HAZE=35, DESAT=(.12, .18, 170),
        POINTS={'trail': {'tail': (450, 40), 'tip': (35, 270)}}),
    'khi': dict(  # quầng cam kem dày: HAZE cao + DESAT
        CFG={'wheel': (300, 8, 0, 82), 'hammer': (400, 8, 0, 82), 'darts': (320, 8, 0, 82), 'magic_circle': (420, 8, 0, 78),
             'burst': (330, 8, 0, 80), 'ring': (320, 8, 0, 78), 'gears': (320, 8, 0, 80), 'spikes': (320, 8, 0, 80)},
        GAMMA={}, HAZE=40, DESAT=(.1, .15, 150),
        # cự chùy: (đuôi cán, tâm đầu búa) để xoay quanh cán; phi tiêu: (đuôi, mũi)
        POINTS={'darts': {'tail': (430, 100), 'tip': (70, 295)}, 'hammer': {'tail': (130, 410), 'tip': (230, 160)}}),
    'tran': dict(
        CFG={'bagua': (380, 8, 0, 80), 'talismans': (320, 8, 0, 80), 'grid_seal': (380, 8, 0, 80), 'star_array': (400, 8, 0, 78),
             'layered_circle': (420, 8, 0, 78), 'pillar': (340, 8, 0, 80), 'rune_burst': (330, 8, 0, 80), 'ring': (320, 8, 0, 78)},
        GAMMA={}, HAZE=30, DESAT=(.12, .18, 170),
        POINTS={}),
    'thu': dict(  # quầng cam kem dày: tách --thr=110, HAZE cao + DESAT
        CFG={'fox': (320, 8, 0, 82), 'tiger': (380, 8, 0, 82), 'claw': (320, 8, 0, 80), 'summon_circle': (420, 8, 0, 78),
             'burst': (330, 8, 0, 80), 'ring': (320, 8, 0, 78), 'trail': (300, 8, 0, 80), 'beast_orb': (280, 8, 0, 80)},
        GAMMA={'trail': 1.2}, HAZE=40, DESAT=(.1, .15, 150),
        POINTS={'fox': {'tail': (440, 160), 'tip': (25, 215)}, 'trail': {'tail': (450, 110), 'tip': (32, 145)}}),
    'am': dict(  # sương tím hồng: tách --thr=100, HAZE + DESAT
        CFG={'guqin': (340, 8, 0, 82), 'blades': (300, 8, 0, 80), 'notes': (320, 8, 0, 80), 'magic_circle': (420, 8, 0, 78),
             'sound_waves': (330, 8, 0, 80), 'burst': (330, 8, 0, 80), 'petal_trail': (280, 8, 0, 80), 'sonic_cone': (320, 8, 0, 80),
             'blade': (240, 8, 0, 82)},  # 1 lưỡi âm nhận tách từ blades.png
        GAMMA={'petal_trail': 1.2}, HAZE=35, DESAT=(.12, .18, 170),
        POINTS={'blades': {'tail': (380, 40), 'tip': (60, 290)}, 'blade': {'tail': (347, 22), 'tip': (20, 272)}, 'sonic_cone': {'tail': (573, 175), 'tip': (140, 228)}}),
    'co': dict(  # cổ trùng giáp tinh thể, huyết sắc (không khói xanh)
        CFG={'beetle': (300, 8, 0, 82), 'queen': (380, 8, 0, 82), 'swarm': (320, 8, 0, 80), 'magic_circle': (420, 8, 0, 78),
             'crystals': (330, 8, 0, 80), 'crystal_burst': (330, 8, 0, 80), 'swarm_field': (340, 8, 0, 80), 'trail': (300, 8, 0, 80)},
        GAMMA={'trail': 1.2}, HAZE=25,
        POINTS={'trail': {'tail': (410, 40), 'tip': (40, 413)}}),
    'nho': dict(  # Nho Tu: bút lông, mực đen + chữ vàng
        CFG={'brush': (340, 8, 0, 82), 'stroke': (360, 8, 0, 80), 'text_blades': (330, 8, 0, 80), 'ink_wave': (400, 8, 0, 80),
             'burst': (380, 8, 0, 80), 'book': (380, 8, 0, 82), 'seal': (420, 8, 0, 80), 'pages': (360, 8, 0, 80)},
        GAMMA={}, HAZE=35, DESAT=(.1, .15, 150),
        POINTS={'brush': {'tail': (405, 30), 'tip': (48, 400)}, 'stroke': {'tail': (422, 113), 'tip': (42, 393)},
                'text_blades': {'tail': (428, 95), 'tip': (36, 345)}}),
    'hoa2': dict(  # Huyễn Tu: bướm ảo, gương vỡ, hồng tím
        CFG={'butterfly': (260, 8, 0, 82), 'swarm': (360, 8, 0, 80), 'mirror': (360, 8, 0, 80), 'butterfly_big': (420, 8, 0, 82),
             'burst': (380, 8, 0, 80), 'magic_circle': (420, 8, 0, 78), 'swirl': (380, 8, 0, 80), 'shards': (360, 8, 0, 80)},
        GAMMA={}, HAZE=35, DESAT=(.1, .15, 150),
        POINTS={'swarm': {'tail': (422, 71), 'tip': (42, 357)}}),
}
CFG, GAMMA, POINTS = GROUPS[GROUP]['CFG'], GROUPS[GROUP]['GAMMA'], GROUPS[GROUP]['POINTS']
HAZE = GROUPS[GROUP].get('HAZE', 14)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def process(name):
    long_edge, fe, fb, q = CFG[name]
    sg, sn = GROUPS[GROUP].get('SRCMAP', {}).get(name, (GROUP, name))
    im = Image.open(os.path.join(HERE, 'src', sg, sn + '.png')).convert('RGBA')
    hue = GROUPS[GROUP].get('HUE', {}).get(name)
    if hue is not None:  # đổi sắc độ (giữ độ sáng, alpha) để dùng lại hình từ nhóm khác
        al0 = im.getchannel('A'); h, sat, v = im.convert('RGB').convert('HSV').split()
        h = h.point(lambda _: int(hue * 255)); im = Image.merge('HSV', (h, sat, v)).convert('RGB').convert('RGBA'); im.putalpha(al0)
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
