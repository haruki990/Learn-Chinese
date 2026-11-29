// =====================================================================
// ÂM TU — Thiên Âm Các (character id: am)
//   normal   = Thiên Âm Phi Nhận 天音飞刃 (1000 ms, mốc combo lẻ)
//   ultimate = Cửu Thiên Tiên Khúc 九天仙曲 (2500 ms, mốc combo chẵn)
// Dao động, cộng hưởng, chuyển động uyển chuyển: dải âm quang uốn lượn (bigProjectile wave), sóng âm dồn dập dần.
// am_blade là 1 lưỡi âm nhận tách từ blades.png (3 lưỡi) để phóng liên tiếp từng lưỡi.
// Asset: vfx/am/*.webp (tools/vfx/split_atlas.py --thr=100 + tools/vfx/process_vfx.py am)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('am', {
    am_guqin: { src: 'vfx/am/guqin.webp', w: 340, h: 316, blend: 'source-over', cat: 'summon' },
    am_blade: { src: 'vfx/am/blade.webp', w: 240, h: 184, px: .009, py: .981, nativeDeg: 142.6, tail: [.971, .019], tip: [.009, .981], blend: 'lighter', cat: 'projectile' },
    am_notes: { src: 'vfx/am/notes.webp', w: 266, h: 320, nativeDeg: 180, blend: 'lighter', cat: 'energy' },
    am_circle: { src: 'vfx/am/magic_circle.webp', w: 420, h: 382, blend: 'lighter', cat: 'ground' },
    // sóng âm vẽ sẵn phối cảnh (vòng đồng tâm + nốt nhạc)
    am_waves: { src: 'vfx/am/sound_waves.webp', w: 330, h: 286, blend: 'lighter', cat: 'shockwave' },
    am_burst: { src: 'vfx/am/burst.webp', w: 330, h: 291, blend: 'lighter', cat: 'impact' },
    am_petal: { src: 'vfx/am/petal_trail.webp', w: 280, h: 215, nativeDeg: 180, blend: 'lighter', cat: 'trail' },
    // nón âm: mũi bên trái
    am_cone: { src: 'vfx/am/sonic_cone.webp', w: 320, h: 174, px: .209, py: .65, nativeDeg: 173, tail: [.965, .479], tip: [.209, .65], blend: 'lighter', cat: 'trail' },
  });
  const VI = '#C77DFF', PK = '#FF9BE0', LV = '#EBD6FF', WH = '#FFF5FF', SOUND = [VI, PK, LV, WH];
  // sóng âm dồn dập dần quanh boss (khoảng cách ngắn dần, mạnh dần)
  const PULSE = [1150, 1400, 1600, 1750, 1860, 1940];

  V.registerCharacter('am', {
    group: 'am', label: 'Âm Tu',
    normal: {
      skillId: 'am_normal', characterId: 'am', skillName: 'Thiên Âm Phi Nhận', chineseName: '天音飞刃', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .025, split: .3, dur: 480 },
        // cổ cầm hiện trước nhân vật, dây đàn sáng lên
        { at: 0, fx: 'glow', tex: 'am_guqin', attach: 'casterFront', off: [-.3, .1], s0: .3, s1: .6, dur: 620, fin: .2, fout: .25, alpha: 1, blend: 'source-over', ease: 'outBack' },
        { at: 100, fx: 'glow', tex: 'am_waves', attach: 'casterFront', off: [-.3, .1], s0: .2, s1: .6, dur: 320, flat: .6, fin: .2, fout: .6, alpha: .6 },
        { at: 0, fx: 'gather', attach: 'casterFront', off: [-.3, .1], count: 10, r: .55, life: 200, colors: SOUND },
        // ba lưỡi âm nhận phóng liên tiếp
        { at: 180, fx: 'volley', tex: 'am_blade', trail: 'am_cone', hitTex: 'am_burst', count: 3, summonAt: 180, stagger: 25, launchAt: 260, interval: [70, 80], launchWindow: 220, travel: [200, 230], size: .35,
          center: 'casterFront', centerOff: [-.3, -.05], rx: .12, ry: .3, arc: [160, 210], hitSize: .28, merge: 70, glowColor: VI, lineColor: LV, colors: SOUND },
        // sóng âm cộng hưởng + hạt âm quang
        { at: 520, event: 'impact' },
        { at: 520, fx: 'flash', r: .45, dur: 120, alpha: .3, color: LV },
        { at: 530, fx: 'impact', tex: 'am_burst', s0: .35, s1: .85, cap: .8, dur: 400, fout: .6, coreAlpha: .3 },
        ...[530, 620, 710].map((t, i) => ({ at: t, fx: 'shockwave', tex: 'am_waves', attach: 'targetGround', off: [0, -.15], s0: .4, s1: 1.2 + i * .25, dur: 360, flat: .8, alpha: .75 - i * .15 })),
        { at: 520, fx: 'burst', impact: true, unit: 'target', count: 22, kinds: ['dot', 'diamond', 'dot'], colors: SOUND, speed: [.8, 2.6], life: [360, 620], cone: Math.PI, g: -.4, drag: .04, jitter: .08 },
        { at: 520, fx: 'react', who: 'target', type: 'hit', amp: 5, dur: 160 },
        { at: 620, fx: 'react', who: 'target', type: 'hit', amp: 3, dur: 120 },
      ],
    },
    ultimate: {
      skillId: 'am_ultimate', characterId: 'am', skillName: 'Cửu Thiên Tiên Khúc', chineseName: '九天仙曲', comboThreshold: 10, duration: 2500,
      timeline: [
        { at: 0, fx: 'magicCircle', tex: 'am_circle', attach: 'casterGround', size: 1.3, flat: .7, spin: 1e-6, in: 320, out: 250, dur: 2500, alpha: .9 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: SOUND },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // cổ cầm lơ lửng cạnh nhân vật
        { at: 150, fx: 'glow', tex: 'am_guqin', attach: 'casterHead', off: [-.8, .2], s0: .35, s1: .65, dur: 1900, fin: .1, fout: .1, alpha: 1, blend: 'source-over', ease: 'outBack' },
        // nhiều dải âm quang uốn lượn bay về boss
        ...[450, 620, 790, 960].map((t, i) => ({ at: t, fx: 'bigProjectile', tex: i % 2 ? 'am_petal' : 'am_notes', from: 'casterHead', off: [-.75, .15], to: 'targetCenter', toOff: [0, (i - 1.5) * .15], size: .55, appear: 120, hold: 40, travel: 520, arc: .1, wave: .35, waves: 2.5, ease: 'inOut', pivot: 'center', tipGlow: false })),
        ...[450, 620, 790, 960].map(t => ({ at: t + 160, fx: 'react', who: 'caster', type: 'cast', amp: .02, dur: 200 })),
        // sóng âm hội tụ quanh boss, tần suất và cường độ tăng dần
        ...PULSE.map((t, i) => ({ at: t, fx: 'shockwave', tex: 'am_waves', attach: 'targetGround', off: [0, -.15], s0: 1.7 - i * .1, s1: .5, dur: 300, flat: .8, alpha: .6 + i * .07 })),
        ...PULSE.map((t, i) => ({ at: t, fx: 'react', who: 'target', type: 'hit', amp: 1.5 + i * .6, dur: 140, always: true })),
        { at: 1150, fx: 'orbit', tex: 'am_notes', rx: .75, ry: .3, turns: 2.2, a0: 0, size: .35, dur: 850, tighten: .5, ease: 'in' },
        // nổ cộng hưởng + nhiều vòng sóng âm lan rộng
        { at: 2030, event: 'impact' },
        { at: 2030, fx: 'flash', r: 1, dur: 230, alpha: .45, color: LV },
        { at: 2030, fx: 'impact', tex: 'am_burst', s0: .45, s1: 1.2, cap: .95, dur: 420, fout: .6, coreAlpha: .35 },
        ...[2030, 2110, 2190, 2270].map((t, i) => ({ at: t, fx: 'shockwave', tex: 'am_waves', attach: 'targetGround', off: [0, -.15], s0: .4, s1: 1.6 + i * .35, dur: 380, flat: .8, alpha: .9 - i * .15, extra: i === 3 })),
        { at: 2030, fx: 'rays', count: 12, len: 1.2, width: .05, dur: 380, colors: [WH, PK, VI], spin: .3 },
        { at: 2030, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['dot', 'diamond', 'streak', 'dot'], colors: SOUND, speed: [1.2, 3.8], life: [300, 520], cone: Math.PI, g: -.3, drag: .04, jitter: .12, size: 1.1 },
        { at: 2030, fx: 'react', who: 'target', type: 'hit', amp: 10, dur: 240 },
        { at: 2030, fx: 'react', who: 'arena', type: 'hit', amp: 4, dur: 220 },
      ],
    },
  });
})();
