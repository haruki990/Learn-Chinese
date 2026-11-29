// =====================================================================
// HUYỄN TU — Vạn Hóa Môn (character id: hoa2)
//   normal   = Huyễn Điệp Phi Vũ 幻蝶飞舞 (1000 ms, mốc combo lẻ)
//   ultimate = Vạn Hóa Mộng Cảnh 万化梦境 (2500 ms, mốc combo chẵn)
// Bướm bay uốn lượn, dư ảnh hồng tím, khúc xạ gương, ảo ảnh phân tách (gương + bướm tách ra hai phía).
// Asset: vfx/hoa2/*.webp (tools/vfx/split_atlas.py --thr=160; magic_circle/swirl/shards cắt theo ô lưới; tools/vfx/process_vfx.py hoa2)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('hoa2', {
    // bướm 3/4 nhìn về trái: nativeDeg 180 để bay sang trái vẫn đứng thẳng
    hoa2_butterfly: { src: 'vfx/hoa2/butterfly.webp', w: 260, h: 248, nativeDeg: 180, blend: 'lighter', cat: 'projectile' },
    hoa2_swarm: { src: 'vfx/hoa2/swarm.webp', w: 360, h: 343, px: .041, py: .804, nativeDeg: 143, tail: [.917, .111], tip: [.041, .804], blend: 'lighter', cat: 'trail' },
    hoa2_mirror: { src: 'vfx/hoa2/mirror.webp', w: 360, h: 349, blend: 'lighter', cat: 'projectile' },
    hoa2_big: { src: 'vfx/hoa2/butterfly_big.webp', w: 420, h: 407, nativeDeg: 180, blend: 'lighter', cat: 'summon' },
    hoa2_burst: { src: 'vfx/hoa2/burst.webp', w: 380, h: 319, blend: 'lighter', cat: 'impact' },
    hoa2_circle: { src: 'vfx/hoa2/magic_circle.webp', w: 420, h: 388, blend: 'lighter', cat: 'ground' },
    hoa2_swirl: { src: 'vfx/hoa2/swirl.webp', w: 380, h: 322, blend: 'lighter', cat: 'energy' },
    hoa2_shards: { src: 'vfx/hoa2/shards.webp', w: 360, h: 312, blend: 'lighter', cat: 'impact' },
  });
  const PK = '#FF8FD8', VI = '#B07CFF', CY = '#8FF3FF', WH = '#FFF0FF', DREAM = [PK, VI, CY, WH];

  V.registerCharacter('hoa2', {
    group: 'hoa2', label: 'Huyễn Tu',
    normal: {
      skillId: 'hoa2_normal', characterId: 'hoa2', skillName: 'Huyễn Điệp Phi Vũ', chineseName: '幻蝶飞舞', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 500 },
        { at: 0, fx: 'gather', attach: 'casterFront', kind: 'diamond', count: 12, r: .55, life: 200, stagger: 4, colors: DREAM },
        { at: 40, fx: 'glow', tex: 'hoa2_swirl', attach: 'casterFront', off: [-.2, 0], s0: .2, s1: .5, dur: 320, spin: 1.5, fin: .2, fout: .5, alpha: .6 },
        // bầy bướm bay uốn lượn phải sang trái, kéo dư ảnh hồng tím
        ...[160, 220, 280, 340].map((t, i) => ({ at: t, fx: 'bigProjectile', tex: 'hoa2_butterfly', trail: 'hoa2_swarm', from: 'casterFront', off: [-.2, (i - 1.5) * .12], to: 'targetCenter', toOff: [0, (i - 1.5) * .1], size: .3, appear: 80, hold: 20, travel: 360, arc: .15, wave: .25, waves: 2 + i * .5, ease: 'inOut', pivot: 'center', tipGlow: false, trailLen: .5, trailW: .7 })),
        // bùng sáng + mảnh ảo ảnh
        { at: 620, event: 'impact' },
        { at: 620, fx: 'flash', r: .45, dur: 120, alpha: .3, color: WH },
        { at: 620, fx: 'impact', tex: 'hoa2_burst', s0: .35, s1: .95, cap: .85, dur: 360, fout: .6, spin: .05, coreAlpha: .3 },
        { at: 630, fx: 'glow', tex: 'hoa2_shards', attach: 'targetCenter', unit: 'target', s0: .5, s1: 1.4, dur: 340, spin: .5, fin: .08, fout: .6, alpha: .8, ease: 'out' },
        { at: 620, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['diamond', 'shard', 'dot', 'dot'], colors: DREAM, speed: [1.2, 3.2], life: [300, 520], dir: 'attack', cone: 2.2, g: .8, drag: .04, jitter: .06, size: 1.1 },
        { at: 620, fx: 'react', who: 'target', type: 'hit', amp: 7, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'hoa2_ultimate', characterId: 'hoa2', skillName: 'Vạn Hóa Mộng Cảnh', chineseName: '万化梦境', comboThreshold: 10, duration: 2500,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        { at: 0, fx: 'gather', attach: 'casterCenter', kind: 'diamond', count: 16, r: .8, life: 300, stagger: 6, colors: DREAM },
        // ảo trận mở dưới chân boss
        { at: 150, fx: 'magicCircle', tex: 'hoa2_circle', attach: 'targetGround', size: 1.1, flat: .8, spin: 1e-6, in: 350, out: 300, dur: 2100, alpha: .5 },
        { at: 250, fx: 'volley', tex: 'hoa2_butterfly', trail: 'hoa2_swarm', count: 'quality', countScale: .45, summonAt: 250, stagger: 30, launchAt: 550, interval: [35, 50], launchWindow: 380, travel: [320, 400], size: .2,
          to: 'targetCenter', spread: .8, noHit: true, center: 'casterCenter', centerOff: [-.25, -.15], rx: .6, ry: .45, arc: [100, 320], glowColor: PK, lineColor: VI, colors: DREAM },
        { at: 550, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        // bướm và mảnh gương xoay quanh boss
        { at: 800, fx: 'orbit', tex: 'hoa2_butterfly', rx: .8, ry: .33, turns: 1.4, a0: 0, size: .26, dur: 1000 },
        { at: 850, fx: 'orbit', tex: 'hoa2_mirror', rx: .65, ry: .27, turns: 1.1, a0: 180, size: .3, dur: 950, ccw: true },
        { at: 900, fx: 'glow', tex: 'hoa2_swirl', attach: 'targetCenter', unit: 'target', s0: .8, s1: 1.3, dur: 900, spin: 1.2, fin: .2, fout: .2, alpha: .4 },
        // ảo ảnh tách rời
        { at: 1050, fx: 'glow', tex: 'hoa2_mirror', attach: 'targetCenter', unit: 'target', off: [-.55, -.1], s0: .3, s1: .6, dur: 600, spin: -.4, fin: .2, fout: .4, alpha: .55 },
        { at: 1100, fx: 'glow', tex: 'hoa2_mirror', attach: 'targetCenter', unit: 'target', off: [.55, -.05], s0: .3, s1: .55, dur: 560, spin: .4, fin: .2, fout: .4, alpha: .5 },
        { at: 1150, fx: 'glow', tex: 'hoa2_butterfly', attach: 'targetCenter', unit: 'target', off: [-.35, -.35], s0: .2, s1: .4, dur: 450, fin: .2, fout: .5, alpha: .6 },
        { at: 1180, fx: 'glow', tex: 'hoa2_butterfly', attach: 'targetCenter', unit: 'target', off: [.35, -.3], s0: .2, s1: .4, dur: 450, fin: .2, fout: .5, alpha: .6 },
        { at: 1000, fx: 'react', who: 'target', type: 'hit', amp: 2.5, dur: 650, always: true },
        // hợp nhất thành bướm khổng lồ xuyên qua mục tiêu
        { at: 1400, fx: 'bigProjectile', tex: 'hoa2_big', trail: 'hoa2_swarm', glow: 'hoa2_burst', from: 'casterHead', off: [-.75, .1], to: 'targetCenter', toOff: [-.3, 0], size: .85, appear: 260, hold: 150, travel: 300, arc: .12, bob: .03, ease: 'in', pivot: 'center', tipGlow: false, trailLen: .5, trailW: .7 },
        { at: 1660, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 300 },
        // ảo cảnh vỡ như gương + sóng đa sắc
        { at: 2060, event: 'impact' },
        { at: 2060, fx: 'flash', r: .95, dur: 230, alpha: .45, color: WH },
        { at: 2060, fx: 'impact', tex: 'hoa2_burst', s0: .45, s1: 1.25, cap: .95, dur: 420, fout: .6, spin: .05, coreAlpha: .35 },
        { at: 2070, fx: 'glow', tex: 'hoa2_shards', attach: 'targetCenter', unit: 'target', s0: .8, s1: 2.0, dur: 420, spin: .4, fin: .05, fout: .7, alpha: .85, ease: 'out' },
        { at: 2060, fx: 'shockwave', tex: 'hoa2_swirl', attach: 'targetGround', s0: .4, s1: 2.1, dur: 420, flat: .35, alpha: .6 },
        { at: 2080, fx: 'rays', count: 12, len: 1.3, width: .05, dur: 400, colors: [WH, PK, CY, VI], spin: .3 },
        { at: 2060, fx: 'burst', impact: true, unit: 'target', count: 42, kinds: ['diamond', 'shard', 'dot', 'dot'], colors: DREAM, speed: [1.4, 4.2], life: [320, 560], cone: Math.PI, g: .8, drag: .04, jitter: .12, size: 1.2 },
        { at: 2060, fx: 'react', who: 'target', type: 'hit', amp: 11, dur: 240 },
        { at: 2060, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
