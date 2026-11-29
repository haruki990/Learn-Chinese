// =====================================================================
// HỒN TU — U Minh Điện (character id: hon)
//   normal   = U Minh Quỷ Trảo 幽冥鬼爪 (1000 ms, mốc combo lẻ)
//   ultimate = Vạn Hồn Phệ Thiên 万魂噬天 (2500 ms, mốc combo chẵn)
// Chuyển động ma quái: hồn hỏa trôi lên, linh hồn bay xoắn ốc, quỷ ảnh giáng xuống.
// Atlas Hồn không có quỷ trảo: hon_claw là ảnh vuốt của atlas Độc đổi sắc sang tím (process_vfx.py: SRCMAP/HUE).
// Asset: vfx/hon/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py hon)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('hon', {
    hon_orb: { src: 'vfx/hon/skull_orb.webp', w: 280, h: 270, blend: 'source-over', cat: 'projectile' },
    hon_burst: { src: 'vfx/hon/soul_burst.webp', w: 330, h: 314, blend: 'lighter', cat: 'impact' },
    // nhóm u hồn nhìn sang trái
    hon_ghosts: { src: 'vfx/hon/ghost_spirits.webp', w: 400, h: 361, nativeDeg: 180, blend: 'source-over', cat: 'summon' },
    hon_altar: { src: 'vfx/hon/altar.webp', w: 360, h: 352, blend: 'lighter', cat: 'shockwave' },
    hon_vortex: { src: 'vfx/hon/vortex.webp', w: 330, h: 324, blend: 'lighter', cat: 'energy' },
    hon_trail: { src: 'vfx/hon/soul_trail.webp', w: 300, h: 206, px: .026, py: .922, nativeDeg: 150.3, tail: [.958, .149], tip: [.026, .922], blend: 'lighter', cat: 'trail' },
    // trận pháp vẽ sẵn phối cảnh + gai dựng đứng: ép nhẹ, không xoay
    hon_circle: { src: 'vfx/hon/magic_circle.webp', w: 420, h: 366, blend: 'lighter', cat: 'ground' },
    hon_flame: { src: 'vfx/hon/soul_flame.webp', w: 236, h: 240, blend: 'lighter', cat: 'glow' },
    // quỷ trảo: ba vuốt cào chéo từ phải-trên xuống trái-dưới
    hon_claw: { src: 'vfx/hon/claw.webp', w: 340, h: 328, nativeDeg: 130.7, tail: [.937, .034], tip: [.16, .969], blend: 'lighter', cat: 'projectile' },
  });
  const VI = '#9B6BFF', BL = '#6FA8FF', LV = '#C9B8FF', WH = '#EEE6FF', SOUL = [VI, BL, LV, WH];

  V.registerCharacter('hon', {
    group: 'hon', label: 'Hồn Tu',
    normal: {
      skillId: 'hon_normal', characterId: 'hon', skillName: 'U Minh Quỷ Trảo', chineseName: '幽冥鬼爪', comboThreshold: 5, duration: 1000,
      timeline: [
        // tụ hồn hỏa tím đen trước nhân vật
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 520 },
        { at: 0, fx: 'glow', tex: 'hon_flame', attach: 'casterFront', s0: .2, s1: .5, dur: 320, fin: .4, fout: .45, alpha: .8 },
        { at: 0, fx: 'gather', attach: 'casterFront', count: 12, r: .6, life: 220, stagger: 4, colors: SOUL },
        // quỷ trảo khổng lồ lao phải -> trái, kéo vệt u minh
        { at: 220, fx: 'slash', tex: 'hon_claw', trail: 'hon_trail', from: 'casterFront', to: 'targetCenter', dur: 290, s0: .55, s1: .8, ease: 'in', streaks: 3, streakColors: [LV, VI], trailLen: 1, trailW: .75, fade: 70, glowColor: VI, glowAlpha: .4 },
        // cào xé + nổ hồn lực + ma trơi tiêu tán
        { at: 510, event: 'impact' },
        { at: 510, fx: 'impact', tex: 'hon_claw', s0: .6, s1: .95, cap: .85, dur: 300, fout: .5, spin: .15, core: false },
        { at: 540, fx: 'impact', tex: 'hon_burst', glow: 'hon_flame', s0: .35, s1: .9, cap: .8, dur: 420, fout: .65, coreAlpha: .4 },
        { at: 510, fx: 'flash', r: .5, dur: 130, alpha: .3, color: LV },
        { at: 540, fx: 'shockwave', tex: 'hon_altar', attach: 'targetGround', off: [0, -.15], s0: .4, s1: 1.3, dur: 420, flat: .9, alpha: .7 },
        { at: 510, fx: 'burst', impact: true, unit: 'target', count: 22, kinds: ['dot', 'dot', 'streak'], colors: SOUL, speed: [.5, 1.8], life: [450, 750], dir: 'attack', cone: 2.2, g: -.9, drag: .04, jitter: .1, size: 1.2 },
        { at: 510, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 180 },
        { at: 560, fx: 'react', who: 'target', type: 'hit', amp: 4, dur: 140 },
      ],
    },
    ultimate: {
      skillId: 'hon_ultimate', characterId: 'hon', skillName: 'Vạn Hồn Phệ Thiên', chineseName: '万魂噬天', comboThreshold: 10, duration: 2500,
      timeline: [
        // u minh trận
        { at: 0, fx: 'magicCircle', tex: 'hon_circle', attach: 'casterGround', size: 1.3, flat: .6, spin: 1e-6, in: 320, out: 250, dur: 2500, alpha: .9 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: SOUL },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        { at: 100, fx: 'glow', tex: 'hon_flame', attach: 'casterCenter', s0: .3, s1: .6, dur: 520, fin: .3, fout: .5, alpha: .4 },
        // linh hồn bay xoắn ốc, hội tụ trên đầu boss
        { at: 250, fx: 'volley', tex: 'hon_flame', trail: 'hon_trail', count: 'quality', countScale: .6, summonAt: 250, stagger: 35, launchAt: 680, interval: [40, 60], launchWindow: 440, travel: [330, 400], size: .3,
          to: 'targetHead', toOff: [0, -.1], spread: .35, noHit: true, shrink: .6, spin: 6,
          center: 'casterCenter', centerOff: [-.3, -.1], rx: .7, ry: .6, arc: [90, 340], glowColor: VI, lineColor: LV, colors: SOUL },
        { at: 680, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        { at: 950, fx: 'orbit', tex: 'hon_ghosts', rx: .7, ry: .35, turns: 1.4, a0: 0, size: .5, dur: 650, tighten: .65, alpha: .85 },
        { at: 1150, fx: 'glow', tex: 'hon_vortex', attach: 'targetHead', off: [0, -.05], unit: 'target', s0: .3, s1: 1.1, dur: 700, spin: -6, fin: .25, fout: .35, alpha: .85, ease: 'out' },
        // quỷ ảnh khổng lồ giáng xuống
        { at: 1450, fx: 'bigProjectile', tex: 'hon_ghosts', glow: 'hon_flame', from: 'targetHead', off: [.45, -.2], to: 'targetCenter', size: 1.4, appear: 260, hold: 160, travel: 230, arc: 0, bob: .03, pivot: 'center', tipGlow: false },
        // vụ nổ hắc ám + sóng hồn lực
        { at: 2100, event: 'impact' },
        { at: 2100, fx: 'flash', r: .9, dur: 220, alpha: .4, color: LV },
        { at: 2100, fx: 'impact', tex: 'hon_burst', glow: 'hon_flame', s0: .45, s1: 1.2, cap: .95, dur: 450, fout: .65, coreAlpha: .45 },
        { at: 2100, fx: 'impact', tex: 'hon_claw', s0: .7, s1 : 1.05, cap: .95, dur: 280, fout: .5, spin: .1, core: false },
        { at: 2110, fx: 'shockwave', tex: 'hon_altar', attach: 'targetGround', off: [0, -.15], s0: .4, s1: 1.7, dur: 430, flat: .9, alpha: .85 },
        { at: 2180, fx: 'shockwave', tex: 'hon_circle', attach: 'targetGround', s0: .3, s1: 2.3, dur: 360, flat: .55, alpha: .6, extra: true },
        { at: 2100, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['dot', 'streak', 'dot', 'dot'], colors: SOUL, speed: [1, 3.4], life: [420, 700], cone: Math.PI, g: -.8, drag: .04, jitter: .15, size: 1.2 },
        { at: 2100, fx: 'react', who: 'target', type: 'hit', amp: 11, dur: 240 },
        { at: 2100, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
