// =====================================================================
// QUANG TU — Thánh Quang Tông (character id: quang)
//   normal   = Thánh Quang Kích 圣光击 (1000 ms, mốc combo lẻ)
//   ultimate = Thiên Quang Thần Phạt 天光神罚 (2500 ms, mốc combo chẵn)
// Ánh sáng sắc nét: tia sáng xuyên tâm ('rays') và cột thánh quang ('beam') vẽ procedural, texture cho quang cầu / pháp ấn / nổ.
// Asset: vfx/quang/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py quang)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('quang', {
    quang_orb: { src: 'vfx/quang/light_orb.webp', w: 274, h: 280, blend: 'lighter', cat: 'projectile' },
    quang_burst: { src: 'vfx/quang/light_burst.webp', w: 330, h: 306, blend: 'lighter', cat: 'impact' },
    quang_trail: { src: 'vfx/quang/light_trail.webp', w: 300, h: 218, px: .018, py: .972, nativeDeg: 145.7, tail: [.95, .097], tip: [.018, .972], blend: 'lighter', cat: 'trail' },
    // pháp ấn: vòng vàng 4 mũi nhọn
    quang_sigil: { src: 'vfx/quang/sigil.webp', w: 380, h: 371, blend: 'lighter', cat: 'formation' },
    quang_swirl: { src: 'vfx/quang/swirl.webp', w: 320, h: 282, blend: 'lighter', cat: 'energy' },
    // quang thương / tia sáng sắc: mũi trái-dưới
    quang_lance: { src: 'vfx/quang/light_lance.webp', w: 300, h: 208, px: .025, py: .911, nativeDeg: 155.8, tail: [.964, .303], tip: [.025, .911], blend: 'lighter', cat: 'trail' },
    quang_circle: { src: 'vfx/quang/magic_circle.webp', w: 420, h: 394, blend: 'lighter', cat: 'ground' },
    quang_halo: { src: 'vfx/quang/halo.webp', w: 286, h: 300, blend: 'lighter', cat: 'glow' },
  });
  const GD = '#FFD66B', WH = '#FFFBEA', LG = '#FFF0B3', AM = '#FFB547', LIGHT = [WH, LG, GD, AM];

  V.registerCharacter('quang', {
    group: 'quang', label: 'Quang Tu',
    normal: {
      skillId: 'quang_normal', characterId: 'quang', skillName: 'Thánh Quang Kích', chineseName: '圣光击', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .32, dur: 500 },
        { at: 0, fx: 'glow', tex: 'quang_halo', attach: 'casterHand', s0: .18, s1: .45, dur: 300, fin: .4, fout: .45, spin: 1.5, alpha: .8 },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 12, r: .6, life: 200, stagger: 4, colors: LIGHT },
        // quang cầu phóng nhanh, kéo tia sáng sắc nét
        { at: 200, fx: 'slash', tex: 'quang_orb', trail: 'quang_lance', from: 'casterFront', to: 'targetCenter', dur: 270, s0: .38, s1: .5, ease: 'in', noDir: true, spin: 3, streaks: 5, streakColors: [WH, GD], trailLen: 1.15, trailW: .55, fade: 70, glowColor: GD, glowAlpha: .55 },
        // bùng nổ thành tia sáng xuyên tâm
        { at: 470, event: 'impact' },
        { at: 470, fx: 'flash', r: .55, dur: 140, alpha: .4, color: WH },
        { at: 470, fx: 'rays', count: 12, len: 1.15, width: .07, dur: 380, colors: [WH, LG, GD], spin: .3 },
        { at: 470, fx: 'impact', tex: 'quang_burst', glow: 'quang_halo', s0: .35, s1: .85, cap: .8, dur: 400, fout: .65, coreAlpha: .45 },
        { at: 480, fx: 'shockwave', tex: 'quang_sigil', attach: 'targetGround', s0: .3, s1: 1.3, dur: 420, flat: .4, alpha: .75 },
        { at: 470, fx: 'burst', impact: true, unit: 'target', count: 22, kinds: ['streak', 'diamond', 'streak'], colors: LIGHT, speed: [1.6, 3.8], life: [200, 400], dir: 'attack', cone: 2.4, drag: .06, jitter: .05 },
        { at: 470, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 170 },
      ],
    },
    ultimate: {
      skillId: 'quang_ultimate', characterId: 'quang', skillName: 'Thiên Quang Thần Phạt', chineseName: '天光神罚', comboThreshold: 10, duration: 2500,
      timeline: [
        // thánh quang trận
        { at: 0, fx: 'magicCircle', tex: 'quang_circle', glow: 'quang_halo', attach: 'casterGround', size: 1.35, flat: .32, spin: 30, in: 320, out: 250, dur: 2500 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: LIGHT },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        { at: 100, fx: 'glow', tex: 'quang_halo', attach: 'casterCenter', s0: .3, s1: .85, dur: 520, fin: .3, fout: .5, alpha: .45 },
        // quang cầu xoay quanh nhân vật rồi phóng
        { at: 250, fx: 'volley', tex: 'quang_orb', trail: 'quang_lance', hitTex: 'quang_burst', hitGlow: 'quang_halo', count: 'quality', countScale: .5, summonAt: 250, stagger: 40, launchAt: 700, interval: [55, 80], launchWindow: 500, travel: [220, 270], size: .22, spin: 3,
          center: 'casterCenter', centerOff: [-.25, -.1], rx: .7, ry: .55, arc: [90, 340], hitSize: .3, merge: 60, glowColor: GD, lineColor: WH, colors: LIGHT },
        { at: 700, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        // pháp ấn ánh sáng trên đầu mục tiêu
        { at: 1350, fx: 'glow', tex: 'quang_sigil', attach: 'targetHead', off: [0, -.12], unit: 'target', s0: .3, s1: 1.05, dur: 700, flat: .4, spin: 1.2, fin: .25, fout: .25, alpha: .95, ease: 'out' },
        { at: 1350, fx: 'glow', tex: 'quang_halo', attach: 'targetHead', off: [0, -.12], unit: 'target', s0: .3, s1: .7, dur: 700, fin: .3, fout: .3, alpha: .55 },
        // cột thánh quang khổng lồ + hào quang + sóng xung kích vàng trắng
        { at: 1850, event: 'impact' },
        { at: 1840, fx: 'beam', w: .4, rise: 130, dur: 560, color: GD, core: WH },
        { at: 1850, fx: 'flash', r: 1, dur: 240, alpha: .55, color: WH },
        { at: 1860, fx: 'rays', count: 16, len: 1.6, width: .06, dur: 520, colors: [WH, LG, GD], spin: .2 },
        { at: 1860, fx: 'impact', tex: 'quang_burst', glow: 'quang_halo', s0: .45, s1: 1.15, cap: .95, dur: 460, fout: .65, coreAlpha: .45 },
        { at: 1880, fx: 'glow', tex: 'quang_swirl', attach: 'targetCenter', unit: 'target', s0: .6, s1: 1.5, dur: 500, spin: 2, fin: .15, fout: .55, alpha: .65 },
        { at: 1860, fx: 'shockwave', tex: 'quang_sigil', attach: 'targetGround', s0: .4, s1: 1.9, dur: 430, flat: .4, alpha: .9 },
        { at: 1940, fx: 'shockwave', tex: 'quang_circle', attach: 'targetGround', s0: .3, s1: 2.4, dur: 380, flat: .32, alpha: .55, extra: true },
        { at: 1850, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['streak', 'diamond', 'streak', 'dot'], colors: LIGHT, speed: [1.6, 4.2], life: [240, 480], cone: Math.PI, drag: .05, jitter: .12, size: 1.1 },
        { at: 1850, fx: 'react', who: 'target', type: 'hit', amp: 10, dur: 240 },
        { at: 1850, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
