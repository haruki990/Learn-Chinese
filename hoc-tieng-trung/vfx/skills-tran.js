// =====================================================================
// TRẬN PHÁP SƯ — Cửu Cung Trận Tông (character id: tran)
//   normal   = Bát Quái Linh Kích 八卦灵击 (1000 ms, mốc combo lẻ)
//   ultimate = Cửu Cung Phong Thiên Trận 九宫封天阵 (2500 ms, mốc combo chẵn)
// Hình học, phù văn và các tầng pháp trận xoay ngược chiều đồng bộ; trận bàn nối dây bằng primitive 'links'.
// Asset: vfx/tran/*.webp (tools/vfx/split_atlas.py --thr=90 + tools/vfx/process_vfx.py tran)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('tran', {
    tran_bagua: { src: 'vfx/tran/bagua.webp', w: 380, h: 364, blend: 'lighter', cat: 'formation' },
    tran_talis: { src: 'vfx/tran/talismans.webp', w: 320, h: 317, blend: 'lighter', cat: 'energy' },
    tran_grid: { src: 'vfx/tran/grid_seal.webp', w: 380, h: 363, blend: 'lighter', cat: 'formation' },
    tran_star: { src: 'vfx/tran/star_array.webp', w: 400, h: 330, blend: 'lighter', cat: 'formation' },
    // trận nhiều tầng vẽ sẵn phối cảnh
    tran_layers: { src: 'vfx/tran/layered_circle.webp', w: 420, h: 395, blend: 'lighter', cat: 'ground' },
    tran_pillar: { src: 'vfx/tran/pillar.webp', w: 334, h: 340, py: .97, blend: 'lighter', cat: 'impact' },
    tran_burst: { src: 'vfx/tran/rune_burst.webp', w: 330, h: 288, blend: 'lighter', cat: 'impact' },
    tran_ring: { src: 'vfx/tran/ring.webp', w: 320, h: 217, blend: 'lighter', cat: 'shockwave' },
  });
  const BL = '#6F9BFF', GD = '#FFD27A', WH = '#EEF4FF', LB = '#B9CCFF', RUNE = [BL, GD, WH, LB];

  V.registerCharacter('tran', {
    group: 'tran', label: 'Trận Pháp Sư',
    normal: {
      skillId: 'tran_normal', characterId: 'tran', skillName: 'Bát Quái Linh Kích', chineseName: '八卦灵击', comboThreshold: 5, duration: 1000,
      timeline: [
        // bát quái trận trước nhân vật, phù văn xoay nhanh hội tụ
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .4, dur: 540 },
        { at: 0, fx: 'glow', tex: 'tran_bagua', attach: 'casterFront', off: [-.3, 0], s0: .2, s1: .6, dur: 420, spin: 6, fin: .3, fout: .35, alpha: .95, ease: 'outBack' },
        { at: 40, fx: 'glow', tex: 'tran_talis', attach: 'casterFront', off: [-.3, 0], s0: .7, s1: .2, dur: 300, spin: -10, fin: .2, fout: .2, alpha: .85, ease: 'in' },
        { at: 0, fx: 'gather', attach: 'casterFront', off: [-.3, 0], kind: 'diamond', count: 12, r: .6, life: 240, stagger: 4, colors: RUNE },
        // luồng linh lực bắn phải -> trái
        { at: 260, fx: 'lightning', mode: 'line', from: 'casterFront', fromOff: [-.3, 0], to: 'targetCenter', life: 240, grow: .55, growEase: 'out', w: 1.5, disp: .02, depth: 4, branch: 0, color: BL, core: WH },
        { at: 260, fx: 'slash', tex: 'tran_talis', from: 'casterFront', fromOff: [-.3, 0], to: 'targetCenter', dur: 150, s0: .25, s1: .35, ease: 'out', noDir: true, spin: 12, streaks: 4, streakColors: [GD, WH], fade: 60, glowColor: BL, glowAlpha: .5 },
        // vụ nổ phù văn + sóng trận pháp
        { at: 410, event: 'impact' },
        { at: 410, fx: 'flash', r: .5, dur: 130, alpha: .35, color: WH },
        { at: 410, fx: 'impact', tex: 'tran_burst', s0: .35, s1: .9, cap: .8, dur: 420, fout: .6, coreAlpha: .35 },
        { at: 420, fx: 'glow', tex: 'tran_bagua', attach: 'targetGround', unit: 'target', s0: .4, s1: 1.25, dur: 480, flat: .35, spin: 2, fin: .1, fout: .55, alpha: .85 },
        { at: 420, fx: 'shockwave', tex: 'tran_ring', attach: 'targetGround', off: [0, -.06], s0: .35, s1: 1.5, dur: 440, flat: .9, alpha: .8 },
        { at: 410, fx: 'burst', impact: true, unit: 'target', count: 22, kinds: ['diamond', 'streak', 'diamond'], colors: RUNE, speed: [1.2, 3.2], life: [260, 480], dir: 'attack', cone: 2.2, drag: .05, jitter: .05 },
        { at: 410, fx: 'react', who: 'target', type: 'hit', amp: 6, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'tran_ultimate', characterId: 'tran', skillName: 'Cửu Cung Phong Thiên Trận', chineseName: '九宫封天阵', comboThreshold: 10, duration: 2500,
      timeline: [
        { at: 0, fx: 'magicCircle', tex: 'tran_layers', attach: 'casterGround', size: 1.3, flat: .75, spin: 1e-6, in: 320, out: 250, dur: 2500, alpha: .9 },
        { at: 0, fx: 'gather', attach: 'casterCenter', kind: 'diamond', count: 16, r: .8, life: 300, stagger: 6, colors: RUNE },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        { at: 250, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 320 },
        // trận bàn bao quanh boss, nối bằng đường linh lực thành đại trận Cửu Cung
        { at: 250, fx: 'links', tex: 'tran_grid', count: 8, rx: .85, ry: .42, size: .28, dur: 1650, stagger: 70, link: 380, star: true, center: true, color: BL, flat: .55, spin: 1.5 },
        // các tầng trận xoay ngược chiều nhau
        { at: 700, fx: 'glow', tex: 'tran_bagua', attach: 'targetGround', unit: 'target', s0: .9, s1: 1.3, dur: 1350, flat: .4, spin: 4, fin: .15, fout: .1, alpha: 1 },
        { at: 800, fx: 'glow', tex: 'tran_star', attach: 'targetGround', unit: 'target', s0: 1.2, s1: 1.55, dur: 1250, flat: .35, spin: -3, fin: .15, fout: .1, alpha: .75 },
        { at: 900, fx: 'glow', tex: 'tran_grid', attach: 'targetHead', off: [0, -.12], unit: 'target', s0: .4, s1: .9, dur: 1100, flat: .35, spin: 2.5, fin: .2, fout: .1, alpha: .85 },
        // phù văn lần lượt kích hoạt, hội tụ vào tâm
        { at: 950, fx: 'orbit', tex: 'tran_talis', rx: .8, ry: .32, turns: 1.3, a0: 0, size: .3, dur: 900, tighten: .7 },
        { at: 1000, fx: 'rays', count: 8, len: .7, width: .05, dur: 300, colors: [GD, WH], spin: .2 },
        { at: 1250, fx: 'rays', count: 8, len: .8, width: .05, dur: 300, colors: [BL, WH], spin: -.2 },
        { at: 1450, fx: 'gather', attach: 'targetCenter', kind: 'diamond', count: 22, r: 1.3, life: 380, stagger: 10, colors: RUNE },
        // cột linh lực khổng lồ giáng xuống
        { at: 1850, event: 'impact' },
        { at: 1840, fx: 'beam', w: .22, rise: 120, dur: 480, color: BL, core: WH, alpha: .6 },
        { at: 1850, fx: 'pillar', tex: 'tran_pillar', offs: [[0, 0]], h: 1.35, rise: 140, dur: 520, alpha: .95 },
        { at: 1850, fx: 'flash', r: 1, dur: 220, alpha: .35, color: WH },
        { at: 1870, fx: 'impact', tex: 'tran_burst', s0: .45, s1: 1.15, cap: .9, dur: 450, fout: .6, coreAlpha: .2 },
        { at: 1860, fx: 'shockwave', tex: 'tran_ring', attach: 'targetGround', off: [0, -.06], s0: .4, s1: 2.0, dur: 430, flat: .9, alpha: .9 },
        { at: 1940, fx: 'shockwave', tex: 'tran_bagua', attach: 'targetGround', s0: .3, s1: 2.3, dur: 380, flat: .32, alpha: .6, extra: true },
        { at: 1850, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['diamond', 'streak', 'diamond', 'dot'], colors: RUNE, speed: [1.4, 4], life: [260, 480], cone: Math.PI, drag: .05, jitter: .12, size: 1.1 },
        { at: 1850, fx: 'react', who: 'target', type: 'hit', amp: 11, dur: 240 },
        { at: 1850, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
