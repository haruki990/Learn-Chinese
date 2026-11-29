// =====================================================================
// HƯ KHÔNG TU — Hư Không Điện (character id: khong)
//   normal   = Hư Không Liệt Trảm 虚空裂斩 (1000 ms, mốc combo lẻ)
//   ultimate = Hư Không Yên Diệt 虚空湮灭 (2500 ms, mốc combo chẵn)
// Ưu tiên hút và sụp đổ không gian: vết nứt mở rộng rồi co lại, hố đen hút mảnh vỡ vào tâm rồi bùng nổ.
// Asset: vfx/khong/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py khong)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('khong', {
    khong_orb: { src: 'vfx/khong/void_orb.webp', w: 280, h: 234, blend: 'lighter', cat: 'glow' },
    // vết nứt không gian nằm chéo (phải-trên -> trái-dưới): bay giữ nguyên tư thế chéo (noDir)
    khong_rift: { src: 'vfx/khong/rift.webp', w: 330, h: 283, blend: 'lighter', cat: 'projectile' },
    khong_hole: { src: 'vfx/khong/black_hole.webp', w: 360, h: 317, blend: 'source-over', cat: 'energy' },
    khong_circle: { src: 'vfx/khong/magic_circle.webp', w: 394, h: 420, blend: 'lighter', cat: 'ground' },
    khong_burst: { src: 'vfx/khong/burst.webp', w: 330, h: 302, blend: 'lighter', cat: 'impact' },
    // sóng năng lượng vẽ sẵn phối cảnh
    khong_ring: { src: 'vfx/khong/shockwave.webp', w: 320, h: 238, blend: 'lighter', cat: 'shockwave' },
    khong_trail: { src: 'vfx/khong/rift_trail.webp', w: 300, h: 253, px: .037, py: .969, nativeDeg: 144.2, tail: [.98, .164], tip: [.037, .969], blend: 'lighter', cat: 'trail' },
    khong_portal: { src: 'vfx/khong/portal.webp', w: 300, h: 298, blend: 'lighter', cat: 'summon' },
  });
  const VI = '#A46BFF', DV = '#5B2BB8', LV = '#D9C2FF', CY = '#7FB8FF', VOID = [VI, DV, LV, CY];
  // ba cổng không gian quanh nhân vật (lệch theo casterH)
  const PORT = [[-.55, -.55], [-.95, -.1], [-.55, .3]];

  V.registerCharacter('khong', {
    group: 'khong', label: 'Hư Không Tu',
    normal: {
      skillId: 'khong_normal', characterId: 'khong', skillName: 'Hư Không Liệt Trảm', chineseName: '虚空裂斩', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .35, dur: 520 },
        { at: 0, fx: 'glow', tex: 'khong_orb', attach: 'casterFront', s0: .15, s1: .45, dur: 300, fin: .4, fout: .45, spin: 3, alpha: .8 },
        { at: 0, fx: 'gather', attach: 'casterFront', kind: 'shard', count: 12, r: .65, life: 220, stagger: 4, colors: VOID },
        // vết nứt sắc bén phóng phải -> trái, mảnh không gian vỡ rơi theo
        { at: 210, fx: 'slash', tex: 'khong_rift', trail: 'khong_trail', from: 'casterFront', to: 'targetCenter', dur: 290, s0: .5, s1: .75, ease: 'in', noDir: true, streaks: 3, streakColors: [LV, VI], trailLen: .9, trailW: .7, fade: 70, glowColor: VI, glowAlpha: .4 },
        { at: 280, fx: 'burst', unit: 'caster', attach: 'casterFront', off: [-.6, 0], count: 10, kinds: ['shard', 'shard', 'dot'], colors: VOID, speed: [.3, .9], life: [300, 500], dir: 0, cone: 2.4, g: .3, drag: .04 },
        // vết nứt mở rộng rồi sụp đổ, sóng năng lượng tím đen
        { at: 500, event: 'impact' },
        { at: 500, fx: 'glow', tex: 'khong_rift', attach: 'targetCenter', unit: 'target', s0: .6, s1: 1.25, dur: 230, fin: .05, fout: .1, ease: 'outExpo' },
        { at: 720, fx: 'glow', tex: 'khong_rift', attach: 'targetCenter', unit: 'target', s0: 1.25, s1: .1, dur: 200, fin: .02, fout: .3, ease: 'in' },
        { at: 520, fx: 'gather', attach: 'targetCenter', kind: 'shard', count: 12, r: .9, life: 200, colors: VOID },
        { at: 500, fx: 'flash', r: .45, dur: 120, alpha: .3, color: LV },
        { at: 880, fx: 'shockwave', tex: 'khong_ring', attach: 'targetGround', off: [0, -.12], s0: .3, s1: 1.4, dur: 120, flat: .9, alpha: .85, cap: .8 },
        { at: 880, fx: 'burst', impact: true, unit: 'target', count: 20, kinds: ['shard', 'dot', 'streak'], colors: VOID, speed: [1.2, 3.2], life: [160, 300], cone: Math.PI, drag: .06, jitter: .05 },
        { at: 500, fx: 'react', who: 'target', type: 'hit', amp: 5, dur: 160 },
        { at: 880, fx: 'react', who: 'target', type: 'hit', amp: 7, dur: 120 },
      ],
    },
    ultimate: {
      skillId: 'khong_ultimate', characterId: 'khong', skillName: 'Hư Không Yên Diệt', chineseName: '虚空湮灭', comboThreshold: 10, duration: 2500,
      timeline: [
        // hư không trận
        { at: 0, fx: 'magicCircle', tex: 'khong_circle', attach: 'casterGround', size: 1.35, flat: .32, spin: -35, in: 320, out: 250, dur: 2500 },
        { at: 0, fx: 'gather', attach: 'casterCenter', kind: 'shard', count: 16, r: .8, life: 300, stagger: 6, colors: VOID },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // ba cổng không gian mở ra, lần lượt phóng năng lượng
        ...PORT.map((o, i) => ({ at: 200 + i * 90, fx: 'glow', tex: 'khong_portal', attach: 'casterCenter', off: o, s0: .2, s1: .55, dur: 1050 - i * 90, spin: 2.5, fin: .2, fout: .15, alpha: .95 })),
        ...PORT.map((o, i) => ({ at: 620 + i * 150, fx: 'lightning', mode: 'line', from: 'casterCenter', fromOff: o, to: 'targetCenter', count: 2, stagger: 260, life: 190, w: 1.6, disp: .035, depth: 4, branch: .15, color: VI, core: LV })),
        ...PORT.map((o, i) => ({ at: 620 + i * 150, fx: 'slash', tex: 'khong_orb', trail: 'khong_trail', from: 'casterCenter', fromOff: o, to: 'targetCenter', dur: 230, s0: .18, s1: .26, ease: 'in', noDir: true, spin: 6, streaks: 0, trailLen: .7, trailW: .45, fade: 60 })),
        { at: 620, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 300 },
        { at: 850, fx: 'react', who: 'target', type: 'hit', amp: 3, dur: 400, always: true },
        // hố đen tại mục tiêu, hút mảnh không gian và linh lực vào tâm
        { at: 1250, fx: 'glow', tex: 'khong_hole', attach: 'targetCenter', unit: 'target', s0: .2, s1: 1.15, dur: 780, spin: -9, fin: .15, fout: .02, alpha: .95, blend: 'source-over', ease: 'outCubic' },
        { at: 1300, fx: 'gather', attach: 'targetCenter', kind: 'shard', count: 16, r: 1.6, life: 420, stagger: 18, colors: VOID },
        { at: 1550, fx: 'gather', attach: 'targetCenter', kind: 'streak', count: 14, r: 1.5, life: 380, stagger: 14, colors: [LV, CY] },
        { at: 1300, fx: 'orbit', tex: 'khong_trail', rx: .9, ry: .4, turns: 1.6, a0: 0, size: .4, dur: 700, tighten: .85, ccw: true },
        { at: 1350, fx: 'react', who: 'target', type: 'filter', filter: 'brightness(.7) saturate(.55) contrast(1.1)', dur: 700 },
        // co lại rồi bùng nổ mạnh
        { at: 2030, fx: 'glow', tex: 'khong_hole', attach: 'targetCenter', unit: 'target', s0: 1.15, s1: .08, dur: 200, fin: .01, fout: .2, alpha: .95, blend: 'source-over', ease: 'in', spin: -4 },
        { at: 2230, event: 'impact' },
        { at: 2230, fx: 'flash', r: 1, dur: 230, alpha: .5, color: LV },
        { at: 2230, fx: 'impact', tex: 'khong_burst', glow: 'khong_orb', s0: .4, s1: 1.25, cap: .95, dur: 270, fout: .6, coreAlpha: .45 },
        { at: 2230, fx: 'shockwave', tex: 'khong_ring', attach: 'targetGround', off: [0, -.12], s0: .4, s1: 1.9, dur: 270, flat: .9, alpha: .9, cap: .9 },
        { at: 2270, fx: 'shockwave', tex: 'khong_circle', attach: 'targetGround', s0: .3, s1: 2.3, dur: 230, flat: .32, alpha: .6, extra: true },
        { at: 2230, fx: 'lightning', mode: 'radial', count: 7, len: 1.2, life: 230, w: .8, branch: .4, color: VI, core: LV },
        { at: 2230, fx: 'burst', impact: true, unit: 'target', count: 42, kinds: ['shard', 'streak', 'shard', 'dot'], colors: VOID, speed: [1.6, 4.4], life: [200, 270], cone: Math.PI, drag: .05, jitter: .1, size: 1.2 },
        { at: 2230, fx: 'react', who: 'target', type: 'hit', amp: 12, dur: 240 },
        { at: 2230, fx: 'react', who: 'arena', type: 'hit', amp: 5, dur: 240 },
      ],
    },
  });
})();
