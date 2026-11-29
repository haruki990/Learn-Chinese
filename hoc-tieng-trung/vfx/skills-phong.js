// =====================================================================
// PHONG TU — Phiêu Miểu Phong (character id: phong)
//   normal   = Thanh Phong Trảm 清风斩 (900 ms, mốc combo lẻ)
//   ultimate = Cửu Thiên Phong Bạo 九天风暴 (2400 ms, mốc combo chẵn)
// Ưu tiên luồng khí mỏng và tốc độ: phong nhận nhỏ, bay nhanh, vệt khí dài, vẽ lighter.
// Asset: vfx/phong/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py phong)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('phong', {
    // phong nhận: lưỡi trăng khuyết bên trái, vệt khí kéo về phải-trên
    phong_blade: { src: 'vfx/phong/wind_blade.webp', w: 300, h: 212, px: .104, py: .651, nativeDeg: 157.6, tail: [.904, .186], tip: [.104, .651], blend: 'lighter', cat: 'projectile' },
    phong_swirl: { src: 'vfx/phong/wind_swirl.webp', w: 320, h: 294, blend: 'lighter', cat: 'energy' },
    phong_tornado: { src: 'vfx/phong/tornado.webp', w: 360, h: 357, py: .97, nativeDeg: -90, blend: 'lighter', cat: 'impact' },
    // trận pháp và vòng gió đã vẽ sẵn phối cảnh: ép nhẹ, không xoay
    phong_circle: { src: 'vfx/phong/magic_circle.webp', w: 420, h: 366, blend: 'lighter', cat: 'ground' },
    phong_burst: { src: 'vfx/phong/pressure_burst.webp', w: 330, h: 322, blend: 'lighter', cat: 'impact' },
    phong_ring: { src: 'vfx/phong/wind_ring.webp', w: 320, h: 257, blend: 'lighter', cat: 'shockwave' },
    phong_trail: { src: 'vfx/phong/wind_trail.webp', w: 300, h: 165, px: 0, py: .792, nativeDeg: 166.8, tail: [.966, .375], tip: [0, .792], blend: 'lighter', cat: 'trail' },
    phong_orb: { src: 'vfx/phong/wind_orb.webp', w: 253, h: 260, blend: 'lighter', cat: 'glow' },
  });
  const JD = '#5FE3B5', MT = '#BFFBE6', WH = '#F2FFF9', LF = '#7BD86A', AIR = [MT, WH, JD, LF];

  V.registerCharacter('phong', {
    group: 'phong', label: 'Phong Tu',
    normal: {
      skillId: 'phong_normal', characterId: 'phong', skillName: 'Thanh Phong Trảm', chineseName: '清风斩', comboThreshold: 5, duration: 900,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .28, dur: 420 },
        { at: 0, fx: 'glow', tex: 'phong_orb', attach: 'casterHand', s0: .2, s1: .5, dur: 260, fin: .4, fout: .45, spin: 5, alpha: .8 },
        { at: 0, fx: 'gather', attach: 'casterHand', kind: 'streak', count: 10, r: .6, life: 150, colors: AIR },
        // ba lưỡi phong nhận mỏng, phóng liên tiếp, rất nhanh
        { at: 110, fx: 'volley', tex: 'phong_blade', trail: 'phong_trail', hitTex: 'phong_burst', hitGlow: 'phong_orb', count: 3, summonAt: 110, stagger: 25, launchAt: 230, interval: [65, 75], launchWindow: 200, travel: [170, 200], size: .46,
          center: 'casterCenter', centerOff: [-.35, -.1], rx: .25, ry: .38, arc: [165, 215], hitSize: .28, merge: 70, glowColor: JD, lineColor: WH, colors: AIR },
        // vụ nổ áp suất
        { at: 470, event: 'impact' },
        { at: 540, fx: 'impact', tex: 'phong_burst', glow: 'phong_orb', s0: .35, s1: .9, cap: .8, dur: 330, fout: .6, coreAlpha: .35 },
        { at: 540, fx: 'shockwave', tex: 'phong_ring', attach: 'targetGround', s0: .4, s1: 1.4, dur: 340, flat: 1, alpha: .75 },
        { at: 540, fx: 'flash', r: .45, dur: 120, alpha: .25, color: MT },
        { at: 470, fx: 'burst', impact: true, unit: 'target', count: 22, kinds: ['streak', 'streak', 'dot'], colors: AIR, speed: [1.6, 4], life: [180, 360], dir: 'attack', cone: 1.4, drag: .07, jitter: .05 },
        { at: 470, fx: 'react', who: 'target', type: 'hit', amp: 5, dur: 140 },
        { at: 540, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 160 },
      ],
    },
    ultimate: {
      skillId: 'phong_ultimate', characterId: 'phong', skillName: 'Cửu Thiên Phong Bạo', chineseName: '九天风暴', comboThreshold: 10, duration: 2400,
      timeline: [
        // phong trận (ảnh có phối cảnh sẵn và tia sáng dựng đứng: chỉ ép .55, không xoay)
        { at: 0, fx: 'magicCircle', tex: 'phong_circle', attach: 'casterGround', size: 1.3, flat: .55, spin: 1e-6, in: 300, out: 250, dur: 2400 },
        { at: 0, fx: 'gather', attach: 'casterCenter', kind: 'streak', count: 16, r: .85, life: 280, stagger: 6, colors: AIR },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 420 },
        { at: 100, fx: 'glow', tex: 'phong_swirl', attach: 'casterCenter', s0: .4, s1: 1.1, dur: 600, spin: 9, fin: .25, fout: .5, alpha: .6 },
        // phong nhận xoay quanh nhân vật rồi phóng theo quỹ đạo cong
        { at: 250, fx: 'volley', tex: 'phong_blade', trail: 'phong_trail', hitTex: 'phong_burst', hitGlow: 'phong_orb', count: 'quality', countScale: .6,
          summonAt: 250, stagger: 30, launchAt: 680, interval: [40, 60], launchWindow: 440, travel: [260, 320], size: .38,
          center: 'casterCenter', centerOff: [-.2, -.1], rx: .75, ry: .6, arc: [90, 340], hitSize: .3, merge: 60, glowColor: JD, lineColor: WH, colors: AIR },
        { at: 680, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 280 },
        // lốc xoáy lớn bao quanh mục tiêu
        { at: 1250, fx: 'pillar', tex: 'phong_tornado', offs: [[0, 0]], h: 1.3, rise: 300, dur: 800, alpha: .85 },
        { at: 1250, fx: 'glow', tex: 'phong_swirl', attach: 'targetCenter', unit: 'target', s0: .7, s1: 1.4, dur: 800, spin: 10, flat: .55, fin: .2, fout: .3, alpha: .7, ease: 'out' },
        { at: 1280, fx: 'orbit', tex: 'phong_trail', rx: .75, ry: .3, turns: 2, a0: 0, size: .45, dur: 720, tighten: .25 },
        { at: 1300, fx: 'react', who: 'target', type: 'hit', amp: 3, dur: 600, always: true },
        // phong áp mạnh + sóng khí lan rộng
        { at: 1950, event: 'impact' },
        { at: 1950, fx: 'flash', r: .9, dur: 200, alpha: .35, color: MT },
        { at: 1950, fx: 'impact', tex: 'phong_burst', glow: 'phong_orb', s0: .45, s1: 1.2, cap: .95, dur: 400, fout: .65, coreAlpha: .4 },
        { at: 1950, fx: 'shockwave', tex: 'phong_ring', attach: 'targetGround', s0: .4, s1: 1.9, dur: 400, flat: 1, alpha: .85 },
        { at: 2030, fx: 'shockwave', tex: 'phong_ring', attach: 'targetGround', s0: .3, s1: 2.5, dur: 340, flat: .8, alpha: .55, extra: true },
        { at: 1950, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['streak', 'streak', 'dot', 'shard'], colors: AIR, speed: [1.8, 4.4], life: [220, 440], cone: Math.PI, drag: .06, jitter: .12, size: 1.1 },
        { at: 1950, fx: 'react', who: 'target', type: 'hit', amp: 10, dur: 230 },
        { at: 1950, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
