// =====================================================================
// KIM CƯƠNG TU — Kim Cương Tông (character id: kimcuong)
//   normal   = Kim Cương Phật Chưởng 金刚佛掌 (1000 ms, mốc combo lẻ)
//   ultimate = Kim Chung Trấn Thế 金钟镇世 (2500 ms, mốc combo chẵn)
// Ưu tiên hình khối chắc chắn và sức nặng: kim chung / phật chưởng giáng xuống ('drop'), rung mạnh khi chạm.
// Asset: vfx/kimcuong/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py kimcuong)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('kimcuong', {
    kc_palm: { src: 'vfx/kimcuong/palm.webp', w: 360, h: 348, blend: 'lighter', cat: 'summon' },
    kc_bell: { src: 'vfx/kimcuong/bell.webp', w: 395, h: 400, blend: 'source-over', cat: 'summon' },
    kc_seal: { src: 'vfx/kimcuong/lotus_seal.webp', w: 400, h: 378, blend: 'lighter', cat: 'ground' },
    kc_orb: { src: 'vfx/kimcuong/crystal_orb.webp', w: 260, h: 280, blend: 'lighter', cat: 'energy' },
    kc_burst: { src: 'vfx/kimcuong/burst.webp', w: 330, h: 313, blend: 'lighter', cat: 'impact' },
    // vòng chấn động vẽ sẵn phối cảnh
    kc_ring: { src: 'vfx/kimcuong/shockwave.webp', w: 320, h: 253, blend: 'lighter', cat: 'shockwave' },
    // chưởng ảnh: bàn tay dẫn đầu bên trái, vệt kim quang kéo về phải
    kc_palmtrail: { src: 'vfx/kimcuong/palm_trail.webp', w: 340, h: 277, px: .3, py: .5, nativeDeg: 198, blend: 'lighter', cat: 'projectile' },
    kc_glow: { src: 'vfx/kimcuong/crystal.webp', w: 259, h: 260, blend: 'lighter', cat: 'glow' },
  });
  const GD = '#FFC94A', LG = '#FFE7A0', WH = '#FFF8E6', AM = '#E89B2C', GOLD = [GD, LG, WH, AM];

  V.registerCharacter('kimcuong', {
    group: 'kimcuong', label: 'Kim Cương Tu',
    normal: {
      skillId: 'kimcuong_normal', characterId: 'kimcuong', skillName: 'Kim Cương Phật Chưởng', chineseName: '金刚佛掌', comboThreshold: 5, duration: 1000,
      timeline: [
        // tụ kim quang thành bàn tay Phật trước mặt
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .04, split: .4, dur: 560 },
        { at: 0, fx: 'gather', attach: 'casterFront', count: 14, r: .7, life: 220, stagger: 4, colors: GOLD },
        { at: 0, fx: 'glow', tex: 'kc_palm', attach: 'casterFront', off: [-.45, -.05], s0: .25, s1: .7, dur: 300, fin: .35, fout: .2, alpha: .9, ease: 'outBack' },
        // đẩy mạnh phải -> trái
        { at: 240, fx: 'slash', tex: 'kc_palmtrail', from: 'casterFront', fromOff: [-.45, -.05], to: 'targetCenter', dur: 220, s0: .7, s1: 1.0, ease: 'in', streaks: 4, streakColors: [WH, GD], fade: 60, glowColor: GD, glowAlpha: .45 },
        { at: 240, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 280 },
        // nổ kim sắc + pháp ấn + chấn động mạnh
        { at: 480, event: 'impact' },
        { at: 480, fx: 'flash', r: .55, dur: 140, alpha: .4, color: WH },
        { at: 480, fx: 'impact', tex: 'kc_burst', glow: 'kc_glow', s0: .4, s1: .95, cap: .85, dur: 420, fout: .6, spin: .05, coreAlpha: .45 },
        { at: 490, fx: 'glow', tex: 'kc_seal', attach: 'targetGround', unit: 'target', s0: .5, s1: 1.3, dur: 460, flat: .35, spin: .6, fin: .1, fout: .5, alpha: .9 },
        { at: 490, fx: 'shockwave', tex: 'kc_ring', attach: 'targetGround', off: [0, -.1], s0: .4, s1: 1.6, dur: 420, flat: .9, alpha: .85 },
        { at: 480, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['shard', 'shard', 'streak', 'dot'], colors: GOLD, speed: [1.2, 3.4], life: [300, 520], dir: 'attack', cone: 2, g: 3.5, drag: .03, jitter: .06, size: 1.15 },
        { at: 480, fx: 'react', who: 'target', type: 'hit', amp: 9, dur: 200 },
        { at: 480, fx: 'react', who: 'arena', type: 'hit', amp: 3, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'kimcuong_ultimate', characterId: 'kimcuong', skillName: 'Kim Chung Trấn Thế', chineseName: '金钟镇世', comboThreshold: 10, duration: 2500,
      timeline: [
        // kim liên pháp trận
        { at: 0, fx: 'magicCircle', tex: 'kc_seal', glow: 'kc_glow', attach: 'casterGround', size: 1.35, flat: .32, spin: 25, in: 320, out: 250, dur: 2500 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: GOLD },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        { at: 120, fx: 'glow', tex: 'kc_orb', attach: 'casterHead', off: [-.3, -.1], s0: .2, s1: .55, dur: 600, spin: 2, fin: .3, fout: .4, alpha: .8 },
        // kim chung khổng lồ hiện trên boss rồi giáng xuống bao phủ
        { at: 300, fx: 'drop', tex: 'kc_bell', glow: 'kc_glow', h: 1.3, py: .97, lift: .55, s0: .7, appear: 300, hover: 380, fall: 140, hold: 950, out: 250 },
        { at: 300, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 320 },
        { at: 820, fx: 'flash', r: .6, dur: 150, alpha: .35, color: WH },
        { at: 820, fx: 'burst', impact: true, unit: 'target', attach: 'targetGround', count: 18, kinds: ['shard', 'dot'], colors: GOLD, speed: [.8, 2.2], life: [300, 500], dir: -Math.PI / 2, cone: 2.6, g: 3 },
        { at: 820, fx: 'react', who: 'target', type: 'hit', amp: 7, dur: 200 },
        { at: 820, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 200 },
        // nhiều vòng chấn động vàng kim
        ...[830, 1080, 1330].map((t, i) => ({ at: t, fx: 'shockwave', tex: 'kc_ring', attach: 'targetGround', off: [0, -.1], s0: .5, s1: 1.7 + i * .2, dur: 420, flat: .9, alpha: .8 })),
        { at: 1080, fx: 'react', who: 'target', type: 'hit', amp: 3, dur: 150, always: true },
        { at: 1330, fx: 'react', who: 'target', type: 'hit', amp: 3, dur: 150, always: true },
        // Phật chưởng từ trên cao giáng xuống
        { at: 1500, fx: 'drop', tex: 'kc_palm', glow: 'kc_glow', h: 1.25, py: .9, lift: .7, s0: .6, appear: 180, hover: 150, fall: 130, hold: 220, out: 220 },
        { at: 1960, event: 'impact' },
        { at: 1960, fx: 'flash', r: 1, dur: 240, alpha: .55, color: WH },
        { at: 1960, fx: 'impact', tex: 'kc_burst', glow: 'kc_glow', s0: .45, s1: 1.2, cap: .95, dur: 450, fout: .6, spin: .05, coreAlpha: .3 },
        { at: 1970, fx: 'glow', tex: 'kc_seal', attach: 'targetGround', unit: 'target', s0: .6, s1: 1.8, dur: 480, flat: .35, spin: .5, fin: .08, fout: .55, alpha: .9 },
        { at: 1960, fx: 'shockwave', tex: 'kc_ring', attach: 'targetGround', off: [0, -.1], s0: .4, s1: 2.1, dur: 430, flat: .9, alpha: .9 },
        { at: 2040, fx: 'shockwave', tex: 'kc_ring', attach: 'targetGround', off: [0, -.1], s0: .3, s1: 2.7, dur: 380, flat: .7, alpha: .55, extra: true },
        { at: 1960, fx: 'burst', impact: true, unit: 'target', count: 42, kinds: ['shard', 'shard', 'streak', 'dot'], colors: GOLD, speed: [1.4, 4.2], life: [320, 560], cone: Math.PI, g: 3, drag: .03, jitter: .12, size: 1.25 },
        { at: 1960, fx: 'react', who: 'target', type: 'hit', amp: 13, dur: 260 },
        { at: 1960, fx: 'react', who: 'arena', type: 'hit', amp: 6, dur: 260 },
      ],
    },
  });
})();
