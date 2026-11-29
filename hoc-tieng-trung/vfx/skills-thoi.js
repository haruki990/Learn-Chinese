// =====================================================================
// THỜI GIAN TU — Tuế Nguyệt Cung (character id: thoi)
//   normal   = Tuế Nguyệt Phi Luân 岁月飞轮 (1000 ms, mốc combo lẻ)
//   ultimate = Thời Không Ngưng Trệ 时空凝滞 (2500 ms, mốc combo chẵn)
// Ưu tiên vòng đồng hồ, dư ảnh ('echo' vẽ lại ảnh boss) và biến đổi tốc độ (kim đồng hồ tăng tốc, ngưng đọng ngắn).
// Ngưng đọng chỉ là hình ảnh: không đổi lượt, thời gian trận hay sát thương.
// Asset: vfx/thoi/*.webp (tools/vfx/split_atlas.py --thr=130 + tools/vfx/process_vfx.py thoi)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('thoi', {
    thoi_clock: { src: 'vfx/thoi/clock.webp', w: 420, h: 372, blend: 'lighter', cat: 'summon' },
    thoi_wheel: { src: 'vfx/thoi/time_wheel.webp', w: 340, h: 280, blend: 'lighter', cat: 'projectile' },
    thoi_gears: { src: 'vfx/thoi/gears.webp', w: 300, h: 236, blend: 'source-over', cat: 'energy' },
    thoi_circle: { src: 'vfx/thoi/magic_circle.webp', w: 410, h: 404, blend: 'lighter', cat: 'ground' },
    thoi_burst: { src: 'vfx/thoi/burst.webp', w: 330, h: 279, blend: 'lighter', cat: 'impact' },
    // sóng thời gian vẽ sẵn phối cảnh
    thoi_ripple: { src: 'vfx/thoi/ripple.webp', w: 320, h: 232, blend: 'lighter', cat: 'shockwave' },
    // dư ảnh người chạy (nhìn sang phải), dùng mờ làm vệt tốc độ
    thoi_after: { src: 'vfx/thoi/afterimage.webp', w: 340, h: 263, nativeDeg: 0, blend: 'lighter', cat: 'trail' },
    thoi_hourglass: { src: 'vfx/thoi/hourglass.webp', w: 260, h: 226, blend: 'lighter', cat: 'glow' },
  });
  const GD = '#FFD37A', BL = '#7FB6FF', WH = '#FFF6DD', LB = '#C6DCFF', TIME = [GD, BL, WH, LB];

  V.registerCharacter('thoi', {
    group: 'thoi', label: 'Thời Gian Tu',
    normal: {
      skillId: 'thoi_normal', characterId: 'thoi', skillName: 'Tuế Nguyệt Phi Luân', chineseName: '岁月飞轮', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 520 },
        { at: 0, fx: 'glow', tex: 'thoi_hourglass', attach: 'casterHand', s0: .18, s1: .42, dur: 320, fin: .4, fout: .45, alpha: .85 },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 12, r: .6, life: 220, stagger: 4, colors: TIME },
        // pháp luân xoay nhanh bay phải -> trái, mảnh bánh răng văng theo
        { at: 120, fx: 'glow', tex: 'thoi_wheel', attach: 'casterFront', s0: .15, s1: .42, dur: 140, fin: .5, fout: .05, spin: 8 },
        { at: 230, fx: 'slash', tex: 'thoi_wheel', from: 'casterFront', to: 'targetCenter', dur: 290, s0: .42, s1: .55, ease: 'inOut', noDir: true, spin: 16, streaks: 5, streakColors: [WH, GD, BL], fade: 70, glowColor: GD, glowAlpha: .5 },
        { at: 260, fx: 'burst', unit: 'caster', attach: 'casterFront', off: [-.5, 0], count: 10, kinds: ['shard', 'diamond'], colors: [GD, '#C99A3A', WH], speed: [.3, .9], life: [320, 520], dir: 0, cone: 2.2, g: 1.6, drag: .03 },
        // dư ảnh + sóng thời gian
        { at: 520, event: 'impact' },
        { at: 520, fx: 'flash', r: .45, dur: 120, alpha: .3, color: WH },
        { at: 520, fx: 'impact', tex: 'thoi_burst', glow: 'thoi_hourglass', s0: .35, s1: .85, cap: .8, dur: 400, fout: .65, coreAlpha: .4 },
        { at: 520, fx: 'echo', count: 3, dx: -.1, dur: 420, alpha: .25, filter: 'sepia(1) saturate(2) hue-rotate(170deg)' },
        { at: 530, fx: 'shockwave', tex: 'thoi_ripple', attach: 'targetGround', off: [0, -.1], s0: .35, s1: 1.5, dur: 440, flat: .9, alpha: .8 },
        { at: 520, fx: 'burst', impact: true, unit: 'target', count: 22, kinds: ['shard', 'streak', 'dot'], colors: TIME, speed: [1.2, 3.2], life: [260, 480], dir: 'attack', cone: 2.2, g: 1, drag: .04, jitter: .05 },
        { at: 520, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'thoi_ultimate', characterId: 'thoi', skillName: 'Thời Không Ngưng Trệ', chineseName: '时空凝滞', comboThreshold: 10, duration: 2500,
      timeline: [
        // thời gian trận
        { at: 0, fx: 'magicCircle', tex: 'thoi_circle', attach: 'casterGround', size: 1.35, flat: .32, spin: 30, in: 320, out: 250, dur: 2500 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: TIME },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        { at: 120, fx: 'glow', tex: 'thoi_hourglass', attach: 'casterCenter', s0: .3, s1: .7, dur: 520, fin: .3, fout: .5, alpha: .5 },
        // đồng hồ cổ khổng lồ quanh boss (vẽ lighter để vẫn thấy boss), hai vòng thời gian xoay ngược chiều
        { at: 300, fx: 'glow', tex: 'thoi_clock', attach: 'targetCenter', off: [0, -.22], unit: 'target', s0: .5, s1: 1.55, dur: 1800, fin: .12, fout: .12, alpha: .42, ease: 'outBack', prio: 'ground' },
        { at: 450, fx: 'glow', tex: 'thoi_wheel', attach: 'targetCenter', off: [0, -.22], unit: 'target', s0: 1.1, s1: 1.5, dur: 1550, spin: 7, fin: .15, fout: .15, alpha: .3 },
        { at: 450, fx: 'glow', tex: 'thoi_circle', attach: 'targetGround', unit: 'target', s0: 1.0, s1: 1.4, dur: 1550, spin: -6, flat: .3, fin: .15, fout: .15, alpha: .5 },
        { at: 500, fx: 'orbit', tex: 'thoi_gears', rx: .8, ry: .35, turns: 1.5, a0: 0, size: .28, dur: 1300, ccw: true, blend: 'source-over' },
        // ngưng đọng ngắn + dư ảnh
        { at: 900, fx: 'react', who: 'target', type: 'filter', filter: 'grayscale(.85) brightness(1.15) sepia(.25) hue-rotate(170deg)', dur: 650 },
        { at: 900, fx: 'echo', count: 3, dx: .09, dur: 650, alpha: .22, filter: 'sepia(1) saturate(2) hue-rotate(170deg)' },
        { at: 900, fx: 'flash', r: .7, dur: 160, alpha: .25, color: LB },
        // kim đồng hồ tăng tốc, năng lượng hội tụ
        { at: 600, fx: 'clockHands', attach: 'targetCenter', off: [0, -.22], unit: 'target', len: .42, dur: 1550, turns: 7, color: WH },
        { at: 1500, fx: 'gather', attach: 'targetCenter', count: 22, r: 1.4, life: 400, stagger: 10, colors: TIME },
        { at: 1550, fx: 'react', who: 'target', type: 'hit', amp: 3, dur: 500, always: true },
        // bùng nổ sóng thời gian vàng lam
        { at: 2080, event: 'impact' },
        { at: 2080, fx: 'flash', r: 1, dur: 230, alpha: .5, color: WH },
        { at: 2080, fx: 'impact', tex: 'thoi_burst', glow: 'thoi_hourglass', s0: .45, s1: 1.2, cap: .95, dur: 420, fout: .65, coreAlpha: .45 },
        { at: 2080, fx: 'rays', count: 14, len: 1.4, width: .06, dur: 420, colors: [WH, GD, BL], spin: -.3 },
        { at: 2080, fx: 'shockwave', tex: 'thoi_ripple', attach: 'targetGround', off: [0, -.1], s0: .4, s1: 2.0, dur: 420, flat: .9, alpha: .9 },
        { at: 2160, fx: 'shockwave', tex: 'thoi_ripple', attach: 'targetGround', off: [0, -.1], s0: .3, s1: 2.6, dur: 340, flat: .7, alpha: .55, extra: true },
        { at: 2080, fx: 'echo', count: 2, dx: -.14, dur: 360, alpha: .3, filter: 'sepia(1) saturate(2) hue-rotate(170deg)' },
        { at: 2080, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['shard', 'streak', 'dot', 'diamond'], colors: TIME, speed: [1.4, 4], life: [260, 420], cone: Math.PI, drag: .05, jitter: .1, size: 1.1 },
        { at: 2080, fx: 'react', who: 'target', type: 'hit', amp: 10, dur: 240 },
        { at: 2080, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
