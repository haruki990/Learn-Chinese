// =====================================================================
// KHÍ TU — Thiên Công Các (character id: khi)
//   normal   = Thiên Công Phi Luân 天工飞轮 (1000 ms, mốc combo lẻ)
//   ultimate = Thiên Công Cự Chùy 天工巨锤 (2500 ms, mốc combo chẵn)
// Chuyển động cơ khí, tia lửa kim loại; cự chùy dùng primitive 'slam' (xoay quanh cán: nâng, lấy đà, giáng xuống tăng tốc).
// Asset: vfx/khi/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py khi)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('khi', {
    khi_wheel: { src: 'vfx/khi/wheel.webp', w: 300, h: 276, blend: 'source-over', cat: 'projectile' },
    // cự chùy: tail = đuôi cán (trục xoay), tip = tâm đầu búa
    khi_hammer: { src: 'vfx/khi/hammer.webp', w: 371, h: 400, nativeDeg: -68.2, tail: [.259, .926], tip: [.507, .349], blend: 'source-over', cat: 'summon' },
    khi_darts: { src: 'vfx/khi/darts.webp', w: 320, h: 247, px: .1, py: .803, nativeDeg: 151.6, tail: [.918, .229], tip: [.1, .803], blend: 'source-over', cat: 'projectile' },
    // thiên công pháp trận vẽ sẵn phối cảnh
    khi_circle: { src: 'vfx/khi/magic_circle.webp', w: 420, h: 368, blend: 'lighter', cat: 'ground' },
    khi_burst: { src: 'vfx/khi/burst.webp', w: 330, h: 300, blend: 'lighter', cat: 'impact' },
    khi_ring: { src: 'vfx/khi/ring.webp', w: 320, h: 274, blend: 'lighter', cat: 'shockwave' },
    khi_gears: { src: 'vfx/khi/gears.webp', w: 320, h: 262, blend: 'source-over', cat: 'energy' },
    khi_spikes: { src: 'vfx/khi/spikes.webp', w: 320, h: 279, blend: 'lighter', cat: 'shockwave' },
  });
  const OR = '#FFA53A', YE = '#FFD36B', ST = '#C9CED6', WH = '#FFF3DC', SPARK = [YE, OR, WH], METAL = [ST, '#8C929C', OR, YE];

  V.registerCharacter('khi', {
    group: 'khi', label: 'Khí Tu',
    normal: {
      skillId: 'khi_normal', characterId: 'khi', skillName: 'Thiên Công Phi Luân', chineseName: '天工飞轮', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .035, split: .35, dur: 520 },
        { at: 0, fx: 'gather', attach: 'casterFront', kind: 'streak', count: 12, r: .6, life: 200, stagger: 4, colors: SPARK },
        // phi luân hiện ra, xoay nhanh dần
        { at: 40, fx: 'glow', tex: 'khi_wheel', attach: 'casterFront', off: [-.2, 0], s0: .2, s1: .45, dur: 200, fin: .5, fout: .05, spin: 14, blend: 'source-over', ease: 'outBack' },
        // phóng phải -> trái, tia lửa + vệt năng lượng cam vàng
        { at: 230, fx: 'slash', tex: 'khi_wheel', from: 'casterFront', fromOff: [-.2, 0], to: 'targetCenter', dur: 270, s0: .45, s1: .52, ease: 'in', noDir: true, spin: 24, streaks: 6, streakColors: [YE, OR, WH], fade: 60, glowColor: OR, glowAlpha: .5, blend: 'source-over' },
        { at: 260, fx: 'burst', unit: 'caster', attach: 'casterFront', off: [-.6, 0], count: 12, kinds: ['streak', 'dot'], colors: SPARK, speed: [.6, 1.6], life: [200, 380], dir: 0, cone: 1.8, g: 2.5, drag: .03 },
        // vụ nổ mảnh kim loại + sóng va đập
        { at: 500, event: 'impact' },
        { at: 500, fx: 'flash', r: .5, dur: 120, alpha: .35, color: WH },
        { at: 500, fx: 'impact', tex: 'khi_burst', s0: .35, s1: .9, cap: .8, dur: 420, fout: .6, spin: .05, coreAlpha: .35 },
        { at: 505, fx: 'shockwave', tex: 'khi_spikes', attach: 'targetGround', off: [0, -.1], s0: .4, s1: 1.4, dur: 400, flat: .9, alpha: .8 },
        { at: 500, fx: 'burst', impact: true, unit: 'target', count: 18, kinds: ['shard', 'shard', 'diamond'], colors: METAL, speed: [1.2, 3.4], life: [360, 600], dir: 'attack', cone: 2, g: 4.5, drag: .02, jitter: .06, size: 1.15 },
        { at: 500, fx: 'burst', impact: true, unit: 'target', count: 16, kinds: ['streak'], colors: SPARK, speed: [2, 4.4], life: [180, 340], cone: Math.PI, g: 3, drag: .04 },
        { at: 500, fx: 'react', who: 'target', type: 'hit', amp: 8, dur: 190 },
        { at: 500, fx: 'react', who: 'arena', type: 'hit', amp: 2, dur: 150 },
      ],
    },
    ultimate: {
      skillId: 'khi_ultimate', characterId: 'khi', skillName: 'Thiên Công Cự Chùy', chineseName: '天工巨锤', comboThreshold: 10, duration: 2500,
      timeline: [
        // thiên công pháp trận
        { at: 0, fx: 'magicCircle', tex: 'khi_circle', attach: 'casterGround', size: 1.3, flat: .75, spin: 1e-6, in: 320, out: 250, dur: 2500, alpha: .9 },
        { at: 0, fx: 'gather', attach: 'casterCenter', kind: 'streak', count: 16, r: .8, life: 300, stagger: 6, colors: SPARK },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // pháp bảo xoay quanh nhân vật rồi lần lượt phóng
        { at: 150, fx: 'orbit', tex: 'khi_gears', attach: 'casterCenter', rx: .45, ry: .3, turns: 1.2, a0: 90, size: .3, dur: 650, blend: 'source-over' },
        { at: 250, fx: 'volley', tex: 'khi_darts', hitTex: 'khi_burst', count: 'quality', countScale: .6, summonAt: 250, stagger: 35, launchAt: 680, interval: [40, 60], launchWindow: 440, travel: [200, 250], size: .32,
          center: 'casterCenter', centerOff: [-.25, -.1], rx: .65, ry: .55, arc: [100, 330], hitSize: .28, merge: 60, glowColor: OR, lineColor: YE, colors: SPARK },
        { at: 680, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        // linh lực kim loại hội tụ thành cự chùy cạnh mục tiêu (sân đấu thấp, không đủ chỗ phía trên boss)
        { at: 1100, fx: 'gather', attach: 'targetCenter', off: [.8, -.25], kind: 'shard', count: 18, r: .9, life: 300, stagger: 8, colors: METAL },
        // nâng cao, xoay lấy đà, giáng mạnh (chạm lúc 1150 + 220 + 200 + 330 + 130 = 2030)
        { at: 1150, fx: 'slam', tex: 'khi_hammer', glow: 'khi_burst', size: .95, hit: 'targetCenter', hitOff: [0, -.05], endDeg: -200, raiseDeg: -25, windDeg: 35, appear: 220, hover: 200, wind: 330, strike: 130, hold: 230, out: 200, lift: .05, sweepColor: OR },
        // nứt đất, mảnh kim loại, tia lửa, sóng chấn động
        { at: 2030, event: 'impact' },
        { at: 2030, fx: 'flash', r: 1, dur: 240, alpha: .5, color: WH },
        { at: 2030, fx: 'impact', tex: 'khi_burst', s0: .45, s1: 1.25, cap: .95, dur: 450, fout: .6, spin: .05, coreAlpha: .35 },
        { at: 2030, fx: 'lightning', mode: 'radial', attach: 'targetGround', count: 7, len: 1.1, life: 420, w: .8, disp: .1, depth: 4, branch: .4, color: OR, core: YE, flicker: 1000, endGlow: false, prio: 'ground' },
        { at: 2030, fx: 'shockwave', tex: 'khi_spikes', attach: 'targetGround', off: [0, -.1], s0: .4, s1: 1.9, dur: 430, flat: .9, alpha: .9 },
        { at: 2090, fx: 'shockwave', tex: 'khi_ring', attach: 'targetGround', s0: .4, s1: 2.6, dur: 380, flat: .4, alpha: .7, extra: true },
        { at: 2030, fx: 'burst', impact: true, unit: 'target', count: 32, kinds: ['shard', 'shard', 'diamond'], colors: METAL, speed: [1.6, 4.6], life: [380, 620], cone: Math.PI, g: 5, drag: .02, jitter: .12, size: 1.3 },
        { at: 2030, fx: 'burst', impact: true, unit: 'target', attach: 'targetGround', count: 24, kinds: ['streak'], colors: SPARK, speed: [2.4, 5], life: [200, 380], dir: -Math.PI / 2, cone: 2.8, g: 3.5, drag: .03 },
        { at: 2030, fx: 'react', who: 'target', type: 'hit', amp: 14, dur: 280 },
        { at: 2030, fx: 'react', who: 'arena', type: 'hit', amp: 8, dur: 300 },
      ],
    },
  });
})();
