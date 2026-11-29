// =====================================================================
// ĐAN TU — Dược Vọng Cốc (character id: dan)
//   normal   = Ngọc Diễm Linh Đan 玉焰灵丹 (1000 ms, mốc combo lẻ)
//   ultimate = Cửu Chuyển Đan Lô 九转丹炉 (2500 ms, mốc combo chẵn)
// Ưu tiên ngọc diễm (lửa xanh ngọc) và dược khí bốc lên sau nổ.
// Asset: vfx/dan/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py dan)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('dan', {
    dan_pills: { src: 'vfx/dan/pills.webp', w: 300, h: 258, blend: 'source-over', cat: 'projectile' },
    dan_furnace: { src: 'vfx/dan/furnace.webp', w: 380, h: 378, blend: 'source-over', cat: 'summon' },
    dan_flame: { src: 'vfx/dan/flame.webp', w: 320, h: 319, blend: 'lighter', cat: 'energy' },
    // luyện đan trận vẽ sẵn phối cảnh, trụ ngọc dựng đứng: ép nhẹ, không xoay
    dan_circle: { src: 'vfx/dan/magic_circle.webp', w: 420, h: 391, blend: 'lighter', cat: 'ground' },
    dan_burst: { src: 'vfx/dan/burst.webp', w: 330, h: 284, blend: 'lighter', cat: 'impact' },
    dan_ring: { src: 'vfx/dan/ring.webp', w: 320, h: 191, blend: 'lighter', cat: 'shockwave' },
    dan_trail: { src: 'vfx/dan/trail.webp', w: 300, h: 181, px: .021, py: .921, nativeDeg: 151, tail: [.966, .053], tip: [.021, .921], blend: 'lighter', cat: 'trail' },
    dan_gold: { src: 'vfx/dan/golden_pill.webp', w: 300, h: 278, blend: 'source-over', cat: 'projectile' },
  });
  const JG = '#3FE0A0', LG = '#B8FFD9', GD = '#FFD66B', WH = '#F2FFF8', JADE = [JG, LG, WH, GD];

  V.registerCharacter('dan', {
    group: 'dan', label: 'Đan Tu',
    normal: {
      skillId: 'dan_normal', characterId: 'dan', skillName: 'Ngọc Diễm Linh Đan', chineseName: '玉焰灵丹', comboThreshold: 5, duration: 1000,
      timeline: [
        // tụ ngọc diễm, ngưng kết linh đan
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 520 },
        { at: 0, fx: 'glow', tex: 'dan_flame', attach: 'casterHand', s0: .2, s1: .5, dur: 320, fin: .35, fout: .45, alpha: .85 },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 12, r: .6, life: 220, stagger: 4, colors: JADE },
        // linh đan bay phải -> trái, vệt linh hỏa xanh ngọc
        { at: 220, fx: 'slash', tex: 'dan_pills', trail: 'dan_trail', from: 'casterFront', to: 'targetCenter', dur: 290, s0: .36, s1: .48, ease: 'in', noDir: true, spin: 5, streaks: 3, streakColors: [LG, JG], trailLen: 1, trailW: .65, fade: 70, glowColor: JG, glowAlpha: .45 },
        // linh đan nổ, dược khí + hạt linh lực bốc lên
        { at: 510, event: 'impact' },
        { at: 510, fx: 'flash', r: .45, dur: 120, alpha: .3, color: LG },
        { at: 510, fx: 'impact', tex: 'dan_burst', glow: 'dan_flame', s0: .35, s1: .9, cap: .8, dur: 420, fout: .65, coreAlpha: .35 },
        { at: 540, fx: 'glow', tex: 'dan_flame', attach: 'targetCenter', off: [0, -.15], unit: 'target', s0: .5, s1: 1.0, dur: 450, fin: .2, fout: .6, alpha: .55, ease: 'out' },
        { at: 520, fx: 'shockwave', tex: 'dan_ring', attach: 'targetGround', off: [0, -.06], s0: .35, s1: 1.4, dur: 440, flat: .9, alpha: .8 },
        { at: 510, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['dot', 'dot', 'diamond', 'streak'], colors: JADE, speed: [.6, 2.4], life: [380, 650], dir: -Math.PI / 2, cone: 2.6, g: -.7, drag: .04, jitter: .08, size: 1.15 },
        { at: 510, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'dan_ultimate', characterId: 'dan', skillName: 'Cửu Chuyển Đan Lô', chineseName: '九转丹炉', comboThreshold: 10, duration: 2500,
      timeline: [
        // luyện đan trận
        { at: 0, fx: 'magicCircle', tex: 'dan_circle', attach: 'casterGround', size: 1.3, flat: .7, spin: 1e-6, in: 320, out: 250, dur: 2500, alpha: .9 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: JADE },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // đan lô cổ đại lơ lửng, ngọc diễm bùng cháy bên dưới
        { at: 200, fx: 'glow', tex: 'dan_flame', attach: 'casterHead', off: [-.85, .55], s0: .25, s1: .55, dur: 1650, fin: .12, fout: .1, alpha: .85, ease: 'outBack' },
        { at: 200, fx: 'glow', tex: 'dan_furnace', attach: 'casterHead', off: [-.85, .2], s0: .3, s1: .62, dur: 1700, fin: .12, fout: .1, blend: 'source-over', ease: 'outBack' },
        // đan lô phóng liên tiếp nhiều linh đan
        { at: 450, fx: 'volley', tex: 'dan_pills', trail: 'dan_trail', hitTex: 'dan_burst', hitGlow: 'dan_flame', count: 'quality', countScale: .5, summonAt: 450, stagger: 35, launchAt: 700, interval: [70, 95], launchWindow: 620, travel: [240, 290], size: .2, spin: 4,
          center: 'casterHead', centerOff: [-.85, 0], rx: .18, ry: .1, arc: [200, 340], hitSize: .3, merge: 60, glowColor: JG, lineColor: LG, colors: JADE },
        { at: 700, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        // cửu chuyển kim đan khổng lồ
        { at: 1450, fx: 'gather', attach: 'casterHead', off: [-.85, -.02], count: 18, r: .7, life: 300, stagger: 8, colors: [GD, LG, WH] },
        { at: 1500, fx: 'bigProjectile', tex: 'dan_gold', trail: 'dan_trail', glow: 'dan_flame', from: 'casterHead', off: [-.85, -.05], to: 'targetCenter', size: .6, appear: 260, hold: 170, travel: 270, arc: .25, bob: .02, pivot: 'center', tipGlow: false, trailLen: .8, trailW: .9 },
        { at: 1900, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 300 },
        // nổ lớn, sóng ngọc diễm lan rộng
        { at: 2200, event: 'impact' },
        { at: 2200, fx: 'flash', r: .95, dur: 230, alpha: .45, color: LG },
        { at: 2200, fx: 'impact', tex: 'dan_burst', glow: 'dan_flame', s0: .45, s1: 1.25, cap: .95, dur: 300, fout: .6, coreAlpha: .4 },
        { at: 2210, fx: 'glow', tex: 'dan_flame', attach: 'targetCenter', off: [0, -.2], unit: 'target', s0: .7, s1: 1.4, dur: 290, fin: .1, fout: .6, alpha: .6, ease: 'out' },
        { at: 2200, fx: 'shockwave', tex: 'dan_ring', attach: 'targetGround', off: [0, -.06], s0: .4, s1: 2.0, dur: 300, flat: .9, alpha: .9 },
        { at: 2250, fx: 'shockwave', tex: 'dan_circle', attach: 'targetGround', s0: .3, s1: 2.2, dur: 250, flat: .4, alpha: .5, extra: true },
        { at: 2200, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['dot', 'diamond', 'streak', 'dot'], colors: JADE, speed: [1, 3.6], life: [240, 300], cone: Math.PI, g: -.5, drag: .04, jitter: .12, size: 1.2 },
        { at: 2200, fx: 'react', who: 'target', type: 'hit', amp: 10, dur: 240 },
        { at: 2200, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
