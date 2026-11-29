// =====================================================================
// THỦY TU — Huyền Thủy Cung (character id: thuy)
//   normal   = Huyền Thủy Kích 玄水击 (1000 ms, mốc combo lẻ)
//   ultimate = Thủy Long Khiếu Hải 水龙啸海 (2500 ms, mốc combo chẵn)
// Asset: vfx/thuy/*.webp (tools/vfx/split_atlas.py + tools/vfx/process_vfx.py thuy)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('thuy', {
    thuy_orb: { src: 'vfx/thuy/water_orb.webp', w: 256, h: 234, blend: 'source-over', cat: 'projectile' },
    thuy_splash: { src: 'vfx/thuy/splash.webp', w: 320, h: 278, blend: 'source-over', cat: 'impact' },
    // rồng nước quay đầu sang trái (180°), thân chữ S
    thuy_dragon: { src: 'vfx/thuy/dragon.webp', w: 420, h: 418, nativeDeg: 180, blend: 'source-over', cat: 'summon' },
    thuy_ripple: { src: 'vfx/thuy/ripple.webp', w: 320, h: 215, blend: 'lighter', cat: 'shockwave' },
    thuy_vortex: { src: 'vfx/thuy/vortex.webp', w: 332, h: 340, py: .96, blend: 'source-over', cat: 'impact' },
    thuy_stream: { src: 'vfx/thuy/stream.webp', w: 300, h: 177, nativeDeg: 150.6, tail: [.932, .065], tip: [.025, .931], px: .025, py: .931, blend: 'lighter', cat: 'trail' },
    thuy_circle: { src: 'vfx/thuy/magic_circle.webp', w: 420, h: 402, blend: 'lighter', cat: 'ground' },
    thuy_glow: { src: 'vfx/thuy/glow.webp', w: 200, h: 185, blend: 'lighter', cat: 'glow' },
  });
  const BL = '#3FC8FF', LB = '#9BE7FF', WH = '#E8FBFF', DB = '#1E7FD0', DROP = [LB, BL, WH, DB];

  V.registerCharacter('thuy', {
    group: 'thuy', label: 'Thủy Tu',
    normal: {
      skillId: 'thuy_normal', characterId: 'thuy', skillName: 'Huyền Thủy Kích', chineseName: '玄水击', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 520 },
        { at: 0, fx: 'glow', tex: 'thuy_glow', attach: 'casterHand', s0: .25, s1: .8, dur: 320, fin: .45, fout: .45 },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 12, r: .6, life: 200, colors: DROP },
        // thủy cầu xoay tròn bay phải -> trái, kéo dòng nước
        { at: 200, fx: 'slash', tex: 'thuy_orb', trail: 'thuy_stream', from: 'casterFront', to: 'targetCenter', dur: 320, s0: .4, s1: .6, ease: 'in', noDir: true, spin: 9, streaks: 5, streakColors: [LB, WH], trailLen: 1.1, trailW: .75, fade: 90, glowColor: BL, glowAlpha: .4, blend: 'source-over' },
        { at: 520, event: 'impact' },
        { at: 520, fx: 'pillar', tex: 'thuy_splash', offs: [[0, 0]], h: .95, rise: 140, dur: 460, blend: 'source-over', py: .93 },
        { at: 520, fx: 'shockwave', tex: 'thuy_ripple', attach: 'targetGround', s0: .4, s1: 1.5, dur: 460, flat: .8, alpha: .85 },
        { at: 520, fx: 'flash', r: .5, dur: 140, alpha: .3, color: LB },
        { at: 520, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['diamond', 'dot', 'streak'], colors: DROP, speed: [1.0, 3.0], life: [300, 560], dir: 'attack', cone: 1.8, g: 3, drag: .03, jitter: .05 },
        { at: 520, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 170 },
      ],
    },
    ultimate: {
      skillId: 'thuy_ultimate', characterId: 'thuy', skillName: 'Thủy Long Khiếu Hải', chineseName: '水龙啸海', comboThreshold: 10, duration: 2500,
      timeline: [
        // mở thủy trận
        { at: 0, fx: 'magicCircle', tex: 'thuy_circle', glow: 'thuy_glow', attach: 'casterGround', size: 1.35, flat: .32, spin: 35, in: 320, out: 250, dur: 2500 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 18, r: .8, life: 300, stagger: 6, colors: DROP },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // xoáy nước ngưng tụ trước mặt nhân vật
        { at: 250, fx: 'pillar', tex: 'thuy_vortex', attach: 'casterGround', off: [-.75, 0], offs: [[0, 0]], h: 1.05, rise: 320, dur: 800, blend: 'source-over', alpha: .85 },
        // thủy long hiện ra từ xoáy nước, lượn sóng lao tới boss
        { at: 700, fx: 'bigProjectile', tex: 'thuy_dragon', trail: 'thuy_stream', glow: 'thuy_glow', from: 'casterHead', off: [-.85, .15], to: 'targetCenter', size: .95, appear: 300, hold: 400, travel: 480, arc: .15, wave: .45, waves: 2, bob: .03, pivot: 'center', tipGlow: false, trailLen: .65, trailW: .75 },
        { at: 1400, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 320 },
        // cuộn quanh mục tiêu
        { at: 1880, fx: 'orbit', tex: 'thuy_dragon', rx: .55, ry: .22, turns: 1, a0: 0, size: .7, dur: 380, tighten: .3, blend: 'source-over' },
        // bùng nổ thành xoáy nước lớn + sóng nước lan rộng
        { at: 2150, event: 'impact' },
        { at: 2150, fx: 'flash', r: .9, dur: 220, alpha: .4, color: LB },
        { at: 2150, fx: 'pillar', tex: 'thuy_vortex', offs: [[0, 0]], h: 1.15, rise: 160, dur: 350, blend: 'source-over', alpha: .8 },
        { at: 2170, fx: 'pillar', tex: 'thuy_splash', offs: [[-.45, 0], [.45, 50]], h: 1.0, rise: 130, dur: 330, blend: 'source-over' },
        { at: 2150, fx: 'shockwave', tex: 'thuy_ripple', attach: 'targetGround', s0: .4, s1: 1.8, dur: 350, flat: .75, alpha: .9 },
        { at: 2220, fx: 'shockwave', tex: 'thuy_ripple', attach: 'targetGround', s0: .3, s1: 2.3, dur: 280, flat: .6, alpha: .6, extra: true },
        { at: 2150, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['diamond', 'dot', 'streak', 'diamond'], colors: DROP, speed: [1.2, 3.8], life: [300, 520], cone: Math.PI, g: 3, drag: .03, jitter: .12, size: 1.1 },
        { at: 2150, fx: 'react', who: 'target', type: 'hit', amp: 9, dur: 230 },
      ],
    },
  });
})();
