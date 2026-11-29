// =====================================================================
// ĐỘC TU — Vạn Độc Cốc (character id: doc)
//   normal   = Bích Độc Phi Cầu 碧毒飞球 (1000 ms, mốc combo lẻ)
//   ultimate = Vạn Độc Phệ Linh 万毒噬灵 (2500 ms, mốc combo chẵn)
// Chất lỏng nhớt (độc cầu vẽ source-over, giọt rơi có trọng lực), bọt khí sủi ('bubbles'), khói độc.
// Asset: vfx/doc/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py doc)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('doc', {
    // độc cầu: khối cầu trái-dưới, đuôi nhớt kéo phải-trên
    doc_orb: { src: 'vfx/doc/poison_orb.webp', w: 300, h: 240, px: .297, py: .625, nativeDeg: 143.6, tail: [.925, .047], tip: [.297, .625], blend: 'source-over', cat: 'projectile' },
    doc_serpent: { src: 'vfx/doc/serpent.webp', w: 420, h: 346, nativeDeg: 180, blend: 'source-over', cat: 'summon' },
    doc_fang: { src: 'vfx/doc/fang_slash.webp', w: 340, h: 327, blend: 'lighter', cat: 'impact' },
    doc_circle: { src: 'vfx/doc/magic_circle.webp', w: 420, h: 357, blend: 'lighter', cat: 'ground' },
    doc_splash: { src: 'vfx/doc/splash.webp', w: 330, h: 296, blend: 'source-over', cat: 'impact' },
    // vũng độc: vẽ sẵn phối cảnh
    doc_pool: { src: 'vfx/doc/pool.webp', w: 340, h: 254, blend: 'lighter', cat: 'shockwave' },
    doc_trail: { src: 'vfx/doc/smoke_trail.webp', w: 300, h: 231, px: .022, py: .731, nativeDeg: 151.3, tail: [.9, .108], tip: [.022, .731], blend: 'lighter', cat: 'trail' },
    doc_cloud: { src: 'vfx/doc/skull_cloud.webp', w: 313, h: 320, blend: 'source-over', cat: 'energy' },
  });
  const GR = '#8BFF3A', LM = '#D7FF6B', DG = '#3E9B1F', YG = '#B8F03A', TOX = [GR, LM, DG, YG];

  V.registerCharacter('doc', {
    group: 'doc', label: 'Độc Tu',
    normal: {
      skillId: 'doc_normal', characterId: 'doc', skillName: 'Bích Độc Phi Cầu', chineseName: '碧毒飞球', comboThreshold: 5, duration: 1000,
      timeline: [
        // ngưng tụ nọc độc
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 520 },
        { at: 0, fx: 'glow', tex: 'doc_circle', attach: 'casterHand', s0: .12, s1: .3, dur: 320, fin: .4, fout: .45, spin: 1.5, alpha: .7 },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 12, r: .55, life: 220, stagger: 4, colors: TOX },
        // độc cầu bay phải -> trái, giọt độc rơi + vệt khói
        { at: 220, fx: 'slash', tex: 'doc_orb', trail: 'doc_trail', from: 'casterFront', to: 'targetCenter', dur: 300, s0: .42, s1: .58, ease: 'in', streaks: 2, streakColors: [LM, GR], trailLen: 1, trailW: .7, fade: 80, glowColor: GR, glowAlpha: .3, blend: 'source-over' },
        { at: 300, fx: 'burst', unit: 'caster', attach: 'casterFront', off: [-.5, 0], count: 8, kinds: ['dot', 'diamond'], colors: TOX, speed: [.2, .6], life: [300, 480], dir: Math.PI / 2, cone: 1.2, g: 3, drag: .02 },
        // vỡ tung, độc bắn ra, sương độc tan
        { at: 520, event: 'impact' },
        { at: 520, fx: 'flash', r: .45, dur: 120, alpha: .25, color: LM },
        { at: 520, fx: 'impact', tex: 'doc_splash', s0: .35, s1: .88, cap: .8, dur: 440, fout: .6, spin: .05, coreAlpha: .3 },
        { at: 530, fx: 'glow', tex: 'doc_cloud', attach: 'targetCenter', unit: 'target', s0: .6, s1: 1.15, dur: 470, fin: .2, fout: .6, alpha: .45, blend: 'source-over', ease: 'out' },
        { at: 520, fx: 'burst', impact: true, unit: 'target', count: 26, kinds: ['dot', 'diamond', 'dot'], colors: TOX, speed: [1, 3], life: [340, 600], dir: 'attack', cone: 2.2, g: 4, drag: .03, jitter: .06, size: 1.2 },
        { at: 540, fx: 'bubbles', count: 12, rx: .45, dur: 460, colors: [GR, LM] },
        { at: 520, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'doc_ultimate', characterId: 'doc', skillName: 'Vạn Độc Phệ Linh', chineseName: '万毒噬灵', comboThreshold: 10, duration: 2500,
      timeline: [
        // độc trận
        { at: 0, fx: 'magicCircle', tex: 'doc_circle', attach: 'casterGround', size: 1.35, flat: .32, spin: 30, in: 320, out: 250, dur: 2500, alpha: .9 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: TOX },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // độc cầu xoay quanh nhân vật rồi phóng liên tiếp
        { at: 250, fx: 'volley', tex: 'doc_orb', trail: 'doc_trail', hitTex: 'doc_splash', count: 'quality', countScale: .5, summonAt: 250, stagger: 40, launchAt: 700, interval: [60, 85], launchWindow: 520, travel: [240, 290], size: .26,
          center: 'casterCenter', centerOff: [-.25, -.1], rx: .7, ry: .55, arc: [90, 340], hitSize: .32, merge: 60, glowColor: GR, lineColor: LM, colors: TOX },
        { at: 700, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        // vũng độc sủi bọt + mây kịch độc bao quanh mục tiêu
        { at: 1300, fx: 'glow', tex: 'doc_pool', attach: 'targetGround', unit: 'target', s0: .5, s1: 1.5, dur: 1050, flat: .7, fin: .15, fout: .2, alpha: .85, ease: 'out' },
        { at: 1300, fx: 'bubbles', count: 28, rx: .7, ry: .1, dur: 1050, size: .05, colors: [GR, LM, YG] },
        { at: 1350, fx: 'glow', tex: 'doc_cloud', attach: 'targetCenter', unit: 'target', s0: .7, s1: 1.25, dur: 900, spin: .3, fin: .25, fout: .3, alpha: .55, blend: 'source-over', ease: 'out' },
        { at: 1350, fx: 'orbit', tex: 'doc_trail', rx: .75, ry: .3, turns: 1.5, a0: 0, size: .42, dur: 800, tighten: .3 },
        { at: 1400, fx: 'react', who: 'target', type: 'hit', amp: 2.5, dur: 600, always: true },
        // nổ độc khí
        { at: 2000, event: 'impact' },
        { at: 2000, fx: 'flash', r: .9, dur: 220, alpha: .35, color: LM },
        { at: 2000, fx: 'impact', tex: 'doc_splash', s0: .45, s1: 1.25, cap: .95, dur: 460, fout: .6, spin: .05, coreAlpha: .35 },
        { at: 2010, fx: 'shockwave', tex: 'doc_pool', attach: 'targetGround', s0: .4, s1: 2.1, dur: 420, flat: .8, alpha: .8 },
        { at: 2020, fx: 'glow', tex: 'doc_cloud', attach: 'targetCenter', unit: 'target', s0: 1.0, s1: 1.7, dur: 480, fin: .05, fout: .7, alpha: .45, blend: 'source-over', ease: 'out' },
        { at: 2000, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['dot', 'diamond', 'dot', 'streak'], colors: TOX, speed: [1.2, 3.8], life: [340, 620], cone: Math.PI, g: 4, drag: .03, jitter: .12, size: 1.25 },
        { at: 2000, fx: 'bubbles', count: 16, rx: .8, dur: 450, colors: [GR, LM] },
        { at: 2000, fx: 'react', who: 'target', type: 'hit', amp: 10, dur: 240 },
        { at: 2000, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
