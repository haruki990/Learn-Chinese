// =====================================================================
// LÔI TU — Tử Tiêu Tông (character id: loi)
//   normal   = Tử Lôi Kích 紫雷击 (1000 ms, mốc combo lẻ)
//   ultimate = Cửu Thiên Lôi Kiếp 九天雷劫 (2500 ms, mốc combo chẵn)
// Sét phân nhánh vẽ procedural (primitive 'lightning'), texture chỉ dùng cho lôi cầu, trận, nổ, cột thiên lôi.
// Asset: vfx/loi/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py loi)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('loi', {
    // lôi cầu: lõi sáng ở trái-dưới, khói kéo về phải-trên -> bay sang trái hơi chúc xuống
    loi_orb: { src: 'vfx/loi/orb.webp', w: 280, h: 223, px: .312, py: .556, nativeDeg: 161.6, tail: [.979, .276], tip: [.312, .556], blend: 'lighter', cat: 'projectile' },
    loi_serpent: { src: 'vfx/loi/serpent.webp', w: 420, h: 367, nativeDeg: 180, blend: 'lighter', cat: 'summon' },
    loi_pillar: { src: 'vfx/loi/thunder_pillar.webp', w: 324, h: 340, py: .97, nativeDeg: -90, blend: 'lighter', cat: 'impact' },
    loi_circle: { src: 'vfx/loi/magic_circle.webp', w: 420, h: 408, blend: 'lighter', cat: 'ground' },
    loi_explosion: { src: 'vfx/loi/explosion.webp', w: 330, h: 276, blend: 'lighter', cat: 'impact' },
    loi_ring: { src: 'vfx/loi/shockwave.webp', w: 320, h: 181, blend: 'lighter', cat: 'shockwave' },
    loi_trail: { src: 'vfx/loi/trail.webp', w: 300, h: 213, px: .012, py: .961, nativeDeg: 147.2, tail: [.968, .094], tip: [.012, .961], blend: 'lighter', cat: 'trail' },
    loi_glow: { src: 'vfx/loi/glow.webp', w: 218, h: 220, blend: 'lighter', cat: 'glow' },
  });
  const PU = '#B565FF', MG = '#FF5FD2', LV = '#E3C4FF', WH = '#FBF2FF', SPARK = [PU, LV, WH, MG];

  V.registerCharacter('loi', {
    group: 'loi', label: 'Lôi Tu',
    normal: {
      skillId: 'loi_normal', characterId: 'loi', skillName: 'Tử Lôi Kích', chineseName: '紫雷击', comboThreshold: 5, duration: 1000,
      timeline: [
        // tụ điện quang trong lòng bàn tay
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .3, dur: 500 },
        { at: 0, fx: 'glow', tex: 'loi_glow', attach: 'casterHand', s0: .2, s1: .55, dur: 300, fin: .4, fout: .45 },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 10, r: .55, life: 180, colors: SPARK },
        { at: 40, fx: 'lightning', mode: 'radial', attach: 'casterHand', count: 3, len: .35, life: 170, w: .45, depth: 4, branch: .2, color: PU, endGlow: false },
        // lôi cầu bay phải -> trái, sét phân nhánh đuổi theo
        { at: 200, fx: 'slash', tex: 'loi_orb', trail: 'loi_trail', from: 'casterFront', to: 'targetCenter', dur: 300, s0: .5, s1: .66, ease: 'in', streaks: 3, streakColors: [LV, WH], trailLen: .9, trailW: .65, fade: 80, glowColor: PU, glowAlpha: .55, blend: 'lighter' },
        { at: 200, fx: 'lightning', mode: 'line', from: 'casterFront', to: 'targetCenter', life: 330, grow: .91, growEase: 'in', w: .95, branch: .8, brLen: .3, color: PU, alpha: .85, endGlow: false },
        // nổ điện + tia sét toả ra + rung
        { at: 500, event: 'impact' },
        { at: 500, fx: 'flash', r: .5, dur: 130, alpha: .32, color: LV },
        { at: 500, fx: 'impact', tex: 'loi_explosion', glow: 'loi_glow', s0: .35, s1: .9, cap: .8, dur: 420, fout: .65, coreAlpha: .45 },
        { at: 505, fx: 'shockwave', tex: 'loi_ring', attach: 'targetGround', s0: .4, s1: 1.5, dur: 420, flat: .7, alpha: .85 },
        { at: 500, fx: 'lightning', mode: 'radial', count: 6, len: 1.0, life: 260, w: 1.0, branch: .6, color: PU },
        { at: 500, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['streak', 'dot', 'streak'], colors: SPARK, speed: [1.4, 3.6], life: [200, 420], dir: 'attack', cone: 2.2, drag: .06, jitter: .05 },
        { at: 500, fx: 'react', who: 'target', type: 'hit', amp: 7, dur: 200 },
        { at: 500, fx: 'react', who: 'arena', type: 'hit', amp: 2, dur: 150 },
      ],
    },
    ultimate: {
      skillId: 'loi_ultimate', characterId: 'loi', skillName: 'Cửu Thiên Lôi Kiếp', chineseName: '九天雷劫', comboThreshold: 10, duration: 2500,
      timeline: [
        // lôi trận
        { at: 0, fx: 'magicCircle', tex: 'loi_circle', glow: 'loi_glow', attach: 'casterGround', size: 1.35, flat: .32, spin: 45, in: 300, out: 250, dur: 2500 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: SPARK },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        { at: 60, fx: 'lightning', mode: 'radial', attach: 'casterCenter', count: 4, len: .6, life: 220, stagger: 70, w: .5, depth: 4, branch: .3, color: PU, endGlow: false },
        // nhiều lôi cầu quanh nhân vật, phóng liên tiếp
        { at: 200, fx: 'volley', tex: 'loi_orb', trail: 'loi_trail', hitTex: 'loi_explosion', hitGlow: 'loi_glow', count: 'quality', countScale: .5,
          summonAt: 200, stagger: 40, launchAt: 700, interval: [70, 95], launchWindow: 560, travel: [230, 290], size: .32,
          center: 'casterCenter', centerOff: [-.25, -.15], rx: .7, ry: .55, arc: [100, 330], hitSize: .35, merge: 60, glowColor: PU, lineColor: LV, colors: SPARK },
        { at: 720, fx: 'lightning', mode: 'line', from: 'casterFront', to: 'targetCenter', count: 3, stagger: 210, life: 150, w: .8, branch: .6, color: PU, alpha: .75, endGlow: false },
        { at: 700, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        // lôi vân trên đầu mục tiêu, giáng nhiều tia sét nhỏ
        { at: 1250, fx: 'glow', tex: 'loi_ring', attach: 'targetHead', off: [0, -.12], unit: 'target', s0: .7, s1: 1.5, dur: 1050, spin: .8, flat: .35, fin: .2, fout: .25, alpha: .9, ease: 'out' },
        { at: 1250, fx: 'glow', tex: 'loi_serpent', attach: 'targetHead', off: [0, -.05], unit: 'target', s0: .8, s1: 1.0, dur: 800, fin: .3, fout: .4, alpha: .4 },
        { at: 1380, fx: 'lightning', mode: 'sky', count: 6, stagger: 95, life: 170, spread: .6, top: 1.2, w: 1.1, branch: .5, color: PU },
        { at: 1380, fx: 'react', who: 'target', type: 'hit', amp: 3, dur: 520, always: true },
        // cột thiên lôi khổng lồ + sóng điện
        { at: 2000, event: 'impact' },
        { at: 1990, fx: 'lightning', mode: 'sky', count: 1, spread: 0, top: 1.6, life: 330, w: 3, branch: .9, brLen: .45, color: PU, prio: 'impact' },
        { at: 2000, fx: 'flash', r: 1, dur: 240, alpha: .5, color: LV },
        { at: 2000, fx: 'pillar', tex: 'loi_pillar', offs: [[0, 0]], h: 1.35, rise: 110, dur: 460, alpha: .95 },
        { at: 2010, fx: 'impact', tex: 'loi_explosion', glow: 'loi_glow', s0: .45, s1: 1.15, cap: .95, dur: 460, fout: .7, coreAlpha: .5 },
        { at: 2000, fx: 'shockwave', tex: 'loi_ring', attach: 'targetGround', s0: .4, s1: 1.9, dur: 430, flat: .6, alpha: .9 },
        { at: 2090, fx: 'shockwave', tex: 'loi_ring', attach: 'targetGround', s0: .3, s1: 2.5, dur: 380, flat: .45, alpha: .6, extra: true },
        { at: 2030, fx: 'lightning', mode: 'radial', count: 8, len: 1.3, life: 300, w: 1.1, branch: .6, color: PU },
        { at: 2000, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['streak', 'dot', 'streak', 'dot'], colors: SPARK, speed: [1.6, 4.2], life: [240, 480], cone: Math.PI, drag: .05, jitter: .12, size: 1.1 },
        { at: 2000, fx: 'react', who: 'target', type: 'hit', amp: 11, dur: 260 },
        { at: 2000, fx: 'react', who: 'arena', type: 'hit', amp: 5, dur: 260 },
      ],
    },
  });
})();
