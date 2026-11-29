// =====================================================================
// CỔ TU — Vạn Cổ Môn (character id: co)
//   normal   = Huyết Cổ Phi Tập 血蛊飞袭 (1000 ms, mốc combo lẻ)
//   ultimate = Vạn Cổ Phệ Linh 万蛊噬灵 (2500 ms, mốc combo chẵn)
// Bầy đàn, giáp côn trùng, tinh thể huyết sắc sắc nhọn. Không dùng khói độc xanh (khác Độc Tu).
// Asset: vfx/co/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py co; queen.png cắt bỏ con trùng nhỏ lọt sang)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('co', {
    co_beetle: { src: 'vfx/co/beetle.webp', w: 300, h: 257, blend: 'source-over', cat: 'projectile' },
    co_queen: { src: 'vfx/co/queen.webp', w: 380, h: 359, blend: 'source-over', cat: 'summon' },
    // đàn cổ trùng bay về trái-dưới
    co_swarm: { src: 'vfx/co/swarm.webp', w: 320, h: 300, nativeDeg: 150, blend: 'source-over', cat: 'projectile' },
    co_circle: { src: 'vfx/co/magic_circle.webp', w: 420, h: 399, blend: 'lighter', cat: 'ground' },
    co_crystals: { src: 'vfx/co/crystals.webp', w: 330, h: 311, py: .95, blend: 'source-over', cat: 'impact' },
    co_burst: { src: 'vfx/co/crystal_burst.webp', w: 330, h: 312, blend: 'lighter', cat: 'impact' },
    co_field: { src: 'vfx/co/swarm_field.webp', w: 340, h: 316, blend: 'source-over', cat: 'energy' },
    co_trail: { src: 'vfx/co/trail.webp', w: 300, h: 285, px: .032, py: .946, nativeDeg: 134.8, tail: [.891, .034], tip: [.032, .946], blend: 'lighter', cat: 'trail' },
  });
  const CR = '#FF3B6B', MG = '#C2378F', PU = '#7A2E9E', PK = '#FF9CC0', BLOOD = [CR, MG, PU, PK];

  V.registerCharacter('co', {
    group: 'co', label: 'Cổ Tu',
    normal: {
      skillId: 'co_normal', characterId: 'co', skillName: 'Huyết Cổ Phi Tập', chineseName: '血蛊飞袭', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 500 },
        { at: 0, fx: 'gather', attach: 'casterFront', kind: 'shard', count: 12, r: .6, life: 200, stagger: 4, colors: BLOOD },
        { at: 30, fx: 'glow', tex: 'co_beetle', attach: 'casterFront', off: [-.2, 0], s0: .2, s1: .45, dur: 190, fin: .6, fout: .05, blend: 'source-over', ease: 'outBack' },
        // cổ trùng lao nhanh, kéo vệt huyết linh
        { at: 220, fx: 'slash', tex: 'co_beetle', trail: 'co_trail', from: 'casterFront', fromOff: [-.2, 0], to: 'targetCenter', dur: 270, s0: .45, s1: .55, ease: 'in', noDir: true, streaks: 3, streakColors: [PK, CR], trailLen: 1, trailW: .65, fade: 60, glowColor: CR, glowAlpha: .35, blend: 'source-over' },
        // nổ tinh thể + cổ trùng nhỏ tản ra
        { at: 490, event: 'impact' },
        { at: 490, fx: 'flash', r: .45, dur: 120, alpha: .3, color: PK },
        { at: 490, fx: 'impact', tex: 'co_burst', s0: .35, s1: .9, cap: .8, dur: 420, fout: .6, spin: .05, coreAlpha: .3 },
        { at: 500, fx: 'pillar', tex: 'co_crystals', offs: [[0, 0]], h: .6, rise: 120, dur: 420, blend: 'source-over', py: .95 },
        { at: 520, fx: 'glow', tex: 'co_swarm', attach: 'targetCenter', unit: 'target', s0: .5, s1: 1.5, dur: 420, spin: .6, fin: .1, fout: .6, alpha: .85, blend: 'source-over', ease: 'out' },
        { at: 490, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['shard', 'shard', 'diamond', 'dot'], colors: BLOOD, speed: [1.2, 3.4], life: [300, 520], dir: 'attack', cone: 2.2, g: 2.5, drag: .03, jitter: .06, size: 1.1 },
        { at: 490, fx: 'react', who: 'target', type: 'hit', amp: 7, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'co_ultimate', characterId: 'co', skillName: 'Vạn Cổ Phệ Linh', chineseName: '万蛊噬灵', comboThreshold: 10, duration: 2500,
      timeline: [
        { at: 0, fx: 'magicCircle', tex: 'co_circle', attach: 'casterGround', size: 1.3, flat: .7, spin: 1e-6, in: 320, out: 250, dur: 2500, alpha: .9 },
        { at: 0, fx: 'gather', attach: 'casterCenter', kind: 'shard', count: 16, r: .8, life: 300, stagger: 6, colors: BLOOD },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // đàn cổ trùng bay nhiều quỹ đạo bao vây boss
        { at: 200, fx: 'volley', tex: 'co_swarm', trail: 'co_trail', count: 'quality', countScale: .5, summonAt: 200, stagger: 30, launchAt: 550, interval: [35, 50], launchWindow: 400, travel: [300, 380], size: .26,
          to: 'targetCenter', spread: .7, noHit: true, center: 'casterCenter', centerOff: [-.25, -.1], rx: .7, ry: .55, arc: [90, 340], glowColor: CR, lineColor: PK, colors: BLOOD },
        { at: 550, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        { at: 850, fx: 'orbit', tex: 'co_swarm', rx: .8, ry: .35, turns: 1.6, a0: 0, size: .3, dur: 1150, blend: 'source-over' },
        { at: 900, fx: 'orbit', tex: 'co_swarm', rx: .65, ry: .28, turns: 1.4, a0: 180, size: .26, dur: 1100, ccw: true, blend: 'source-over' },
        { at: 900, fx: 'glow', tex: 'co_field', attach: 'targetCenter', unit: 'target', s0: .9, s1: 1.4, dur: 1150, spin: -1.2, fin: .2, fout: .15, alpha: .55, blend: 'source-over' },
        { at: 950, fx: 'react', who: 'target', type: 'hit', amp: 2.5, dur: 700, always: true },
        // tinh thể huyết sắc mọc quanh mục tiêu
        { at: 1250, fx: 'pillar', tex: 'co_crystals', offs: [[-.6, 0], [.6, 60], [-.95, 120], [.3, 180]], h: .55, rise: 160, dur: 900, blend: 'source-over', py: .95 },
        // cổ trùng chúa xuất hiện và lao xuống
        { at: 1350, fx: 'bigProjectile', tex: 'co_queen', glow: 'co_burst', from: 'casterHead', off: [-.85, .15], to: 'targetCenter', size: .9, appear: 240, hold: 160, travel: 300, arc: .05, bob: .03, pivot: 'center', tipGlow: false },
        { at: 1750, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 300 },
        // nổ tinh thể + trùng triều tiêu tán
        { at: 2050, event: 'impact' },
        { at: 2050, fx: 'flash', r: .95, dur: 230, alpha: .45, color: PK },
        { at: 2050, fx: 'impact', tex: 'co_burst', s0: .45, s1: 1.25, cap: .95, dur: 420, fout: .6, spin: .05, coreAlpha: .35 },
        { at: 2060, fx: 'pillar', tex: 'co_crystals', offs: [[0, 0]], h: 1.0, rise: 110, dur: 400, blend: 'source-over', py: .95 },
        { at: 2080, fx: 'glow', tex: 'co_field', attach: 'targetCenter', unit: 'target', s0: 1.1, s1: 2.0, dur: 400, spin: -.8, fin: .05, fout: .7, alpha: .6, blend: 'source-over', ease: 'out' },
        { at: 2050, fx: 'shockwave', tex: 'co_circle', attach: 'targetGround', s0: .4, s1: 2.0, dur: 400, flat: .35, alpha: .7 },
        { at: 2050, fx: 'burst', impact: true, unit: 'target', count: 42, kinds: ['shard', 'shard', 'diamond', 'dot'], colors: BLOOD, speed: [1.4, 4.2], life: [300, 520], cone: Math.PI, g: 2.5, drag: .03, jitter: .12, size: 1.2 },
        { at: 2050, fx: 'react', who: 'target', type: 'hit', amp: 11, dur: 240 },
        { at: 2050, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
