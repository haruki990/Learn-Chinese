// =====================================================================
// NHO TU — Hạo Nhiên Thư Viện (character id: nho)
//   normal   = Hạo Nhiên Bút Pháp 浩然笔法 (1000 ms, mốc combo lẻ)
//   ultimate = Thiên Thư Trấn Thế 天书镇世 (2500 ms, mốc combo chẵn)
// Nét bút, mực loang, cổ tự vàng; ấn thư pháp khổng lồ giáng xuống.
// Asset: vfx/nho/*.webp (tools/vfx/split_atlas.py --thr=110; seal/pages cắt theo ô lưới; tools/vfx/process_vfx.py nho)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('nho', {
    // bút linh: cán trên-phải, ngòi dưới-trái
    nho_brush: { src: 'vfx/nho/brush.webp', w: 340, h: 319, nativeDeg: 134, tail: [.922, .023], tip: [.078, .955], blend: 'source-over', cat: 'summon' },
    nho_stroke: { src: 'vfx/nho/stroke.webp', w: 360, h: 322, px: .054, py: .963, nativeDeg: 143.6, tail: [.946, .228], tip: [.054, .963], blend: 'lighter', cat: 'trail' },
    // văn khí sắc bén (3 lưỡi giấy) bay về trái-dưới
    nho_blades: { src: 'vfx/nho/text_blades.webp', w: 330, h: 240, nativeDeg: 147.5, tail: [.92, .216], tip: [.027, 1], blend: 'lighter', cat: 'projectile' },
    nho_inkwave: { src: 'vfx/nho/ink_wave.webp', w: 400, h: 381, blend: 'source-over', cat: 'shockwave' },
    nho_burst: { src: 'vfx/nho/burst.webp', w: 380, h: 365, blend: 'source-over', cat: 'impact' },
    nho_book: { src: 'vfx/nho/book.webp', w: 380, h: 340, blend: 'source-over', cat: 'summon' },
    nho_seal: { src: 'vfx/nho/seal.webp', w: 420, h: 392, blend: 'lighter', cat: 'summon' },
    nho_pages: { src: 'vfx/nho/pages.webp', w: 360, h: 321, blend: 'source-over', cat: 'projectile' },
  });
  const GD = '#FFD36B', LG = '#FFF1C2', AM = '#E0A23A', INK = '#2A2118', GOLD_INK = [GD, LG, AM, INK];

  V.registerCharacter('nho', {
    group: 'nho', label: 'Nho Tu',
    normal: {
      skillId: 'nho_normal', characterId: 'nho', skillName: 'Hạo Nhiên Bút Pháp', chineseName: '浩然笔法', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 520 },
        { at: 0, fx: 'gather', attach: 'casterFront', kind: 'dot', count: 12, r: .55, life: 220, stagger: 4, colors: [GD, LG, AM] },
        // bút linh hiện ra trước mặt, vung một nét thư pháp vàng mực
        { at: 20, fx: 'glow', tex: 'nho_brush', attach: 'casterFront', off: [-.25, -.25], s0: .25, s1: .48, dur: 420, spin: -.9, fin: .25, fout: .3, blend: 'source-over', ease: 'outBack' },
        { at: 150, fx: 'glow', tex: 'nho_stroke', attach: 'casterFront', off: [-.35, -.1], s0: .15, s1: .6, dur: 300, fin: .15, fout: .5, alpha: .85, ease: 'out' },
        // nét chữ hóa văn khí bay phải sang trái
        { at: 330, fx: 'slash', tex: 'nho_blades', trail: 'nho_stroke', from: 'casterFront', fromOff: [-.3, -.1], to: 'targetCenter', dur: 240, s0: .45, s1: .6, ease: 'in', streaks: 3, streakColors: [LG, GD], trailLen: 1, trailW: .6, fade: 60, glowColor: GD, glowAlpha: .35 },
        // nổ chữ + mực loang
        { at: 570, event: 'impact' },
        { at: 570, fx: 'flash', r: .45, dur: 120, alpha: .3, color: LG },
        { at: 570, fx: 'impact', tex: 'nho_burst', s0: .35, s1: .95, cap: .85, dur: 400, fout: .6, spin: .05, coreAlpha: .3 },
        { at: 590, fx: 'glow', tex: 'nho_inkwave', attach: 'targetCenter', unit: 'target', s0: .5, s1: 1.4, dur: 380, spin: -.5, fin: .08, fout: .6, alpha: .75, blend: 'source-over', ease: 'out' },
        { at: 570, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['dot', 'shard', 'diamond', 'dot'], colors: GOLD_INK, speed: [1.2, 3.2], life: [300, 520], dir: 'attack', cone: 2.2, g: 1.5, drag: .04, jitter: .06, size: 1.1 },
        { at: 570, fx: 'react', who: 'target', type: 'hit', amp: 7, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'nho_ultimate', characterId: 'nho', skillName: 'Thiên Thư Trấn Thế', chineseName: '天书镇世', comboThreshold: 10, duration: 2500,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        { at: 0, fx: 'gather', attach: 'casterCenter', kind: 'dot', count: 16, r: .8, life: 300, stagger: 6, colors: [GD, LG, AM] },
        // thiên thư cổ mở ra trước mặt
        { at: 60, fx: 'glow', tex: 'nho_book', attach: 'casterFront', off: [-.35, -.2], s0: .3, s1: .7, dur: 1250, fin: .18, fout: .2, blend: 'source-over', ease: 'outBack' },
        { at: 200, fx: 'rays', attach: 'casterFront', off: [-.35, -.2], count: 8, len: .5, width: .05, dur: 700, colors: [LG, GD], spin: .2 },
        // muôn chữ vàng bay ra phía boss
        { at: 350, fx: 'volley', tex: 'nho_pages', trail: 'nho_stroke', count: 'quality', countScale: .5, summonAt: 350, stagger: 30, launchAt: 650, interval: [35, 50], launchWindow: 400, travel: [300, 380], size: .24,
          to: 'targetCenter', spread: .7, noHit: true, center: 'casterCenter', centerOff: [-.3, -.15], rx: .55, ry: .4, arc: [100, 320], glowColor: GD, lineColor: LG, colors: [GD, LG, AM] },
        { at: 650, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        // chữ xoay quanh mục tiêu
        { at: 950, fx: 'orbit', tex: 'nho_pages', rx: .8, ry: .33, turns: 1.4, a0: 0, size: .28, dur: 1000, blend: 'source-over' },
        { at: 1000, fx: 'orbit', tex: 'nho_pages', rx: .62, ry: .26, turns: 1.2, a0: 180, size: .24, dur: 950, ccw: true, blend: 'source-over' },
        { at: 1050, fx: 'react', who: 'target', type: 'hit', amp: 2.5, dur: 650, always: true },
        // hội tụ thành ấn thư pháp khổng lồ, giáng xuống
        { at: 1450, fx: 'drop', tex: 'nho_seal', glow: 'nho_burst', h: 1.0, py: .9, lift: .5, s0: .6, appear: 260, hover: 230, fall: 130, hold: 200, out: 220, blend: 'lighter' },
        { at: 1700, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 300 },
        // nổ chính khí + sóng mực vàng lan ra
        { at: 2070, event: 'impact' },
        { at: 2070, fx: 'flash', r: .95, dur: 230, alpha: .45, color: LG },
        { at: 2070, fx: 'impact', tex: 'nho_burst', s0: .45, s1: 1.25, cap: .95, dur: 420, fout: .6, spin: .05, coreAlpha: .35 },
        { at: 2080, fx: 'rays', count: 14, len: 1.4, width: .06, dur: 450, colors: [LG, GD, AM], spin: .2 },
        { at: 2090, fx: 'glow', tex: 'nho_inkwave', attach: 'targetCenter', unit: 'target', s0: .8, s1: 2.0, dur: 400, spin: -.6, fin: .05, fout: .7, alpha: .7, blend: 'source-over', ease: 'out' },
        { at: 2070, fx: 'shockwave', tex: 'nho_inkwave', attach: 'targetGround', s0: .4, s1: 2.1, dur: 420, flat: .35, alpha: .6 },
        { at: 2070, fx: 'burst', impact: true, unit: 'target', count: 42, kinds: ['dot', 'shard', 'diamond', 'dot'], colors: GOLD_INK, speed: [1.4, 4.2], life: [300, 540], cone: Math.PI, g: 1.5, drag: .04, jitter: .12, size: 1.2 },
        { at: 2070, fx: 'react', who: 'target', type: 'hit', amp: 11, dur: 240 },
        { at: 2070, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
