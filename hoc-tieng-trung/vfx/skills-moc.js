// =====================================================================
// MỘC TU — Thanh Mộc Tông (character id: moc)
//   normal   = Thanh Mộc Phi Diệp 青木飞叶 (1000 ms, mốc combo lẻ)
//   ultimate = Vạn Mộc Sinh Trưởng 万木生长 (2500 ms, mốc combo chẵn)
// Asset: vfx/moc/*.webp (atlas có lớp sương trắng phủ nền, đã xoá bằng DESAT trong process_vfx.py)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('moc', {
    moc_vine: { src: 'vfx/moc/vine_whip.webp', w: 380, h: 292, nativeDeg: 150.1, tail: [.886, .182], tip: [.028, .824], blend: 'source-over', cat: 'projectile' },
    moc_leaves: { src: 'vfx/moc/leaf_blades.webp', w: 300, h: 240, nativeDeg: 165.6, tail: [.968, .205], tip: [.215, .447], blend: 'source-over', cat: 'projectile' },
    moc_lotus: { src: 'vfx/moc/lotus.webp', w: 360, h: 326, blend: 'source-over', cat: 'impact' },
    moc_cage: { src: 'vfx/moc/vine_cage.webp', w: 380, h: 339, py: .95, blend: 'source-over', cat: 'impact' },
    moc_storm: { src: 'vfx/moc/leaf_storm.webp', w: 320, h: 284, blend: 'source-over', cat: 'energy' },
    moc_burst: { src: 'vfx/moc/wood_burst.webp', w: 320, h: 278, py: .95, blend: 'source-over', cat: 'impact' },
    moc_circle: { src: 'vfx/moc/magic_circle.webp', w: 420, h: 400, blend: 'source-over', cat: 'ground' },
    moc_glow: { src: 'vfx/moc/glow.webp', w: 220, h: 192, blend: 'lighter', cat: 'glow' },
  });
  const GR = '#7BE04A', LG = '#C8F56A', DG = '#2E9E3A', PK = '#FF9EC4', LEAF = [GR, LG, DG, PK];

  V.registerCharacter('moc', {
    group: 'moc', label: 'Mộc Tu',
    normal: {
      skillId: 'moc_normal', characterId: 'moc', skillName: 'Thanh Mộc Phi Diệp', chineseName: '青木飞叶', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .3, dur: 500 },
        { at: 0, fx: 'glow', tex: 'moc_glow', attach: 'casterHand', s0: .2, s1: .5, dur: 320, fin: .45, fout: .45, alpha: .6 },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 10, r: .6, life: 180, colors: LEAF },
        // 5 lưỡi lá phóng liên tiếp theo quỹ đạo cong
        { at: 150, fx: 'volley', tex: 'moc_leaves', hitTex: 'moc_burst', hitGlow: 'moc_glow', count: 5, summonAt: 150, stagger: 30, launchAt: 330, interval: [50, 60], launchWindow: 260, travel: [230, 290], size: .42,
          center: 'casterCenter', centerOff: [-.35, -.12], rx: .35, ry: .4, arc: [150, 250], hitSize: .3, merge: 80, glowColor: GR, colors: LEAF },
        { at: 600, event: 'impact' },
        { at: 600, fx: 'pillar', tex: 'moc_burst', offs: [[0, 0]], h: .8, rise: 150, dur: 400, blend: 'source-over' },
        { at: 600, fx: 'shockwave', tex: 'moc_glow', attach: 'targetGround', s0: .4, s1: 1.6, dur: 400, flat: .4, alpha: .7 },
        { at: 600, fx: 'burst', impact: true, unit: 'target', count: 26, kinds: ['shard', 'diamond', 'dot', 'shard'], colors: LEAF, speed: [1.0, 2.8], life: [320, 560], dir: 'attack', cone: 1.9, g: .8, drag: .05, jitter: .06 },
        { at: 600, fx: 'react', who: 'target', type: 'hit', amp: 5, dur: 160 },
      ],
    },
    ultimate: {
      skillId: 'moc_ultimate', characterId: 'moc', skillName: 'Vạn Mộc Sinh Trưởng', chineseName: '万木生长', comboThreshold: 10, duration: 2500,
      timeline: [
        { at: 0, fx: 'magicCircle', tex: 'moc_circle', glow: 'moc_glow', attach: 'casterGround', size: 1.35, flat: .32, spin: 30, in: 320, out: 250, dur: 2500, alpha: .9 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: LEAF },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        { at: 120, fx: 'glow', tex: 'moc_glow', attach: 'casterCenter', s0: .3, s1: .8, dur: 520, fin: .3, fout: .5, alpha: .4 },
        // dây leo xoắn lao tới boss theo đường uốn lượn
        { at: 300, fx: 'bigProjectile', tex: 'moc_vine', glow: 'moc_glow', from: 'casterFront', off: [-.15, .1], to: 'targetCenter', size: 1.0, appear: 220, hold: 120, travel: 480, arc: 0, wave: .3, waves: 1.5, tipColor: '#E9FFB8' },
        { at: 640, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        // dây leo mọc từ mặt đất, quấn quanh boss
        { at: 1100, fx: 'pillar', tex: 'moc_cage', offs: [[0, 0]], h: 1.1, rise: 380, dur: 1050, blend: 'source-over', alpha: .85 },
        // bão lá + cánh hoa xoay tròn
        { at: 1200, fx: 'glow', tex: 'moc_storm', attach: 'targetCenter', unit: 'target', s0: .6, s1: 1.35, dur: 900, spin: 7, fin: .2, fout: .3, alpha: .9, blend: 'source-over', ease: 'out' },
        { at: 1250, fx: 'orbit', tex: 'moc_leaves', rx: .7, ry: .3, turns: 1.5, a0: 0, size: .35, dur: 800 },
        // nổ mộc linh lực
        { at: 2000, event: 'impact' },
        { at: 2000, fx: 'flash', r: .9, dur: 220, alpha: .4, color: LG },
        { at: 2000, fx: 'impact', tex: 'moc_lotus', glow: 'moc_glow', s0: .3, s1: 1.0, cap: .9, dur: 460, fout: .6, spin: .1, coreAlpha: .45 },
        { at: 2020, fx: 'pillar', tex: 'moc_burst', offs: [[-.45, 0], [.45, 50]], h: .85, rise: 140, dur: 400, blend: 'source-over' },
        { at: 2000, fx: 'shockwave', tex: 'moc_glow', attach: 'targetGround', s0: .4, s1: 2.0, dur: 420, flat: .4, alpha: .75 },
        { at: 2000, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['shard', 'diamond', 'dot', 'shard', 'streak'], colors: LEAF, speed: [1.2, 3.6], life: [320, 560], cone: Math.PI, g: .8, drag: .04, jitter: .12, size: 1.1 },
        { at: 2000, fx: 'react', who: 'target', type: 'hit', amp: 10, dur: 230 },
      ],
    },
  });
})();
