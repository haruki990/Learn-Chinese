// =====================================================================
// BĂNG TU — Thiên Sơn Băng Cung (character id: bang)
//   normal   = Hàn Băng Thương 寒冰枪 (1000 ms, mốc combo lẻ)
//   ultimate = Vạn Lý Băng Phong 万里冰封 (2500 ms, mốc combo chẵn)
// Ưu tiên tinh thể rắn: băng thương / trụ băng vẽ source-over (không trong suốt kiểu ánh sáng), vỡ thành mảnh sắc.
// Asset: vfx/bang/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py bang)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('bang', {
    // băng thương: mũi nhọn bên trái, đuôi sương phải-trên
    bang_spear: { src: 'vfx/bang/ice_spear.webp', w: 300, h: 127, px: .014, py: .705, nativeDeg: 167.4, tail: [.966, .205], tip: [.014, .705], blend: 'source-over', cat: 'projectile' },
    // sói băng nhìn sang trái, dùng trong chiêu cuối (vồ vào boss)
    bang_wolf: { src: 'vfx/bang/frost_wolf.webp', w: 420, h: 269, nativeDeg: 180, blend: 'source-over', cat: 'summon' },
    bang_pillar: { src: 'vfx/bang/ice_pillar.webp', w: 337, h: 340, py: .97, nativeDeg: -90, blend: 'source-over', cat: 'impact' },
    bang_circle: { src: 'vfx/bang/magic_circle.webp', w: 414, h: 398, blend: 'lighter', cat: 'ground' },
    bang_shatter: { src: 'vfx/bang/shatter.webp', w: 330, h: 266, blend: 'source-over', cat: 'impact' },
    bang_ring: { src: 'vfx/bang/frost_ring.webp', w: 320, h: 188, blend: 'lighter', cat: 'shockwave' },
    bang_trail: { src: 'vfx/bang/frost_trail.webp', w: 300, h: 177, px: .026, py: .907, nativeDeg: 152.7, tail: [.9, .142], tip: [.026, .907], blend: 'lighter', cat: 'trail' },
    bang_bloom: { src: 'vfx/bang/ice_bloom.webp', w: 320, h: 319, py: .95, blend: 'lighter', cat: 'impact' },
  });
  const IB = '#7FD8FF', LB = '#CFF3FF', WH = '#F4FCFF', DB = '#4BA3E8', ICE = [LB, WH, IB, DB];

  V.registerCharacter('bang', {
    group: 'bang', label: 'Băng Tu',
    normal: {
      skillId: 'bang_normal', characterId: 'bang', skillName: 'Hàn Băng Thương', chineseName: '寒冰枪', comboThreshold: 5, duration: 1000,
      timeline: [
        // tụ hàn khí: ấn hoa tuyết nhỏ trên tay + tinh thể hút vào
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 520 },
        { at: 0, fx: 'glow', tex: 'bang_circle', attach: 'casterHand', s0: .12, s1: .3, dur: 300, fin: .4, fout: .45, spin: 1.5, alpha: .7 },
        { at: 0, fx: 'gather', attach: 'casterHand', kind: 'shard', count: 12, r: .6, life: 200, stagger: 4, colors: ICE },
        // băng thương phóng phải -> trái, sương lạnh + tinh thể rơi theo
        { at: 200, fx: 'slash', tex: 'bang_spear', trail: 'bang_trail', from: 'casterFront', to: 'targetCenter', dur: 290, s0: .5, s1: .72, ease: 'in', streaks: 4, streakColors: [WH, LB], trailLen: 1, trailW: .7, fade: 80, glowColor: IB, glowAlpha: .35, blend: 'source-over' },
        { at: 260, fx: 'burst', unit: 'caster', attach: 'casterFront', count: 8, kinds: ['diamond', 'dot'], colors: ICE, speed: [.2, .6], life: [260, 420], dir: Math.PI, cone: 1.2, g: .8, drag: .04 },
        // vỡ tung thành mảnh băng sắc
        { at: 490, event: 'impact' },
        { at: 490, fx: 'flash', r: .5, dur: 130, alpha: .3, color: LB },
        { at: 490, fx: 'impact', tex: 'bang_shatter', s0: .35, s1: .85, cap: .8, dur: 440, fout: .6, spin: .05, coreAlpha: .3 },
        { at: 495, fx: 'shockwave', tex: 'bang_ring', attach: 'targetGround', s0: .4, s1: 1.4, dur: 440, flat: .75, alpha: .8 },
        { at: 490, fx: 'burst', impact: true, unit: 'target', count: 28, kinds: ['shard', 'shard', 'diamond', 'dot'], colors: ICE, speed: [1.2, 3.4], life: [320, 600], dir: 'attack', cone: 2, g: 3.5, drag: .03, jitter: .06, size: 1.15 },
        { at: 490, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'bang_ultimate', characterId: 'bang', skillName: 'Vạn Lý Băng Phong', chineseName: '万里冰封', comboThreshold: 10, duration: 2500,
      timeline: [
        // băng trận
        { at: 0, fx: 'magicCircle', tex: 'bang_circle', attach: 'casterGround', size: 1.35, flat: .32, spin: 30, in: 320, out: 250, dur: 2500 },
        { at: 0, fx: 'gather', attach: 'casterCenter', kind: 'shard', count: 16, r: .8, life: 300, stagger: 6, colors: ICE },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // hàng loạt băng thương lơ lửng rồi phóng
        { at: 250, fx: 'volley', tex: 'bang_spear', trail: 'bang_trail', hitTex: 'bang_shatter', count: 'quality', countScale: .7,
          summonAt: 250, stagger: 35, launchAt: 760, interval: [40, 60], launchWindow: 480, travel: [240, 300], size: .32,
          center: 'casterCenter', centerOff: [-.6, -.25], rx: .5, ry: .45, arc: [130, 300], hitSize: .32, merge: 60, glowColor: IB, lineColor: WH, colors: ICE },
        { at: 760, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        // sói băng lao ra từ băng trận, vồ vào mục tiêu
        { at: 1000, fx: 'glow', tex: 'bang_circle', attach: 'casterCenter', off: [-.55, .05], s0: .2, s1: .7, dur: 360, flat: .5, spin: 2, fin: .3, fout: .5, alpha: .7 },
        { at: 1020, fx: 'bigProjectile', tex: 'bang_wolf', trail: 'bang_trail', glow: 'bang_bloom', from: 'casterCenter', off: [-.6, .05], to: 'targetCenter', size: 1.05, appear: 200, hold: 130, travel: 320, arc: .3, bob: .02, ease: 'in', pivot: 'center', tipGlow: false, trailLen: .45, trailW: .55 },
        { at: 1670, fx: 'flash', r: .5, dur: 130, alpha: .3, color: LB },
        { at: 1670, fx: 'burst', impact: true, unit: 'target', count: 18, kinds: ['shard', 'diamond', 'dot'], colors: ICE, speed: [1, 2.8], life: [300, 520], dir: 'attack', cone: 2, g: 3, drag: .03, jitter: .06 },
        { at: 1670, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 180 },
        // trụ băng mọc bao quanh mục tiêu
        { at: 1680, fx: 'pillar', tex: 'bang_pillar', offs: [[-.6, 0], [.6, 60], [-.95, 130], [.25, 190]], h: .85, rise: 180, dur: 700, blend: 'source-over' },
        { at: 1680, fx: 'burst', impact: true, unit: 'target', attach: 'targetGround', count: 14, kinds: ['shard', 'diamond'], colors: ICE, speed: [.8, 2], life: [300, 500], dir: -Math.PI / 2, cone: 2.2, g: 3 },
        // hoa băng khổng lồ nở rộ
        { at: 1800, fx: 'pillar', tex: 'bang_bloom', offs: [[0, 0]], h: 1.3, rise: 260, dur: 420, alpha: .9, py: .95 },
        { at: 1800, fx: 'glow', tex: 'bang_circle', attach: 'targetGround', unit: 'target', s0: .4, s1: 1.3, dur: 420, flat: .3, spin: 1, fin: .3, fout: .4, alpha: .8 },
        // nổ tinh thể + hàn khí lan rộng
        { at: 2100, event: 'impact' },
        { at: 2100, fx: 'flash', r: .95, dur: 230, alpha: .45, color: LB },
        { at: 2100, fx: 'impact', tex: 'bang_shatter', s0: .45, s1: 1.2, cap: .95, dur: 400, fout: .6, spin: .05, coreAlpha: .4 },
        { at: 2100, fx: 'shockwave', tex: 'bang_ring', attach: 'targetGround', s0: .4, s1: 1.9, dur: 400, flat: .7, alpha: .9 },
        { at: 2170, fx: 'shockwave', tex: 'bang_ring', attach: 'targetGround', s0: .3, s1: 2.6, dur: 330, flat: .5, alpha: .6, extra: true },
        { at: 2100, fx: 'burst', impact: true, unit: 'target', count: 44, kinds: ['shard', 'shard', 'diamond', 'dot', 'shard'], colors: ICE, speed: [1.4, 4.0], life: [320, 600], cone: Math.PI, g: 3, drag: .03, jitter: .12, size: 1.2 },
        { at: 2120, fx: 'burst', impact: true, unit: 'target', attach: 'targetGround', count: 14, kinds: ['dot'], colors: [WH, LB], speed: [.6, 1.6], life: [360, 380], cone: Math.PI, g: -.3, drag: .02, jitter: .2, size: 1.4 },
        { at: 2100, fx: 'react', who: 'target', type: 'hit', amp: 10, dur: 240 },
        { at: 2100, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
