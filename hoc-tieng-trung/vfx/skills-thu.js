// =====================================================================
// THÚ TU — Vạn Thú Sơn (character id: thu)
//   normal   = Linh Hồ Phi Kích 灵狐飞击 (1000 ms, mốc combo lẻ)
//   ultimate = Vạn Thú Bôn Đằng 万兽奔腾 (2500 ms, mốc combo chẵn)
// Tốc độ và sức mạnh linh thú: linh hồ lao theo hướng bay (đầu nhìn sang trái), thú trảo khi chạm, linh hồ khổng lồ nhảy vồ.
// Asset: vfx/thu/*.webp (tools/vfx/split_atlas.py --thr=110 + tools/vfx/process_vfx.py thu)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('thu', {
    // linh hồ: mõm bên trái, đuôi lửa bên phải
    thu_fox: { src: 'vfx/thu/fox.webp', w: 320, h: 226, px: .018, py: .624, nativeDeg: 172.5, tail: [.977, .444], tip: [.018, .624], blend: 'lighter', cat: 'projectile' },
    thu_tiger: { src: 'vfx/thu/tiger.webp', w: 380, h: 374, blend: 'lighter', cat: 'summon' },
    thu_claw: { src: 'vfx/thu/claw.webp', w: 320, h: 292, blend: 'lighter', cat: 'impact' },
    // triệu thú trận vẽ sẵn phối cảnh, thú hồn dựng đứng: ép nhẹ, không xoay
    thu_circle: { src: 'vfx/thu/summon_circle.webp', w: 420, h: 401, blend: 'lighter', cat: 'ground' },
    thu_burst: { src: 'vfx/thu/burst.webp', w: 330, h: 315, blend: 'lighter', cat: 'impact' },
    thu_ring: { src: 'vfx/thu/ring.webp', w: 320, h: 269, blend: 'lighter', cat: 'shockwave' },
    // thú hồn kéo vệt: đầu bên trái
    thu_trail: { src: 'vfx/thu/trail.webp', w: 300, h: 212, px: .025, py: .38, nativeDeg: 175.2, tail: [.958, .269], tip: [.025, .38], blend: 'lighter', cat: 'trail' },
    thu_orb: { src: 'vfx/thu/beast_orb.webp', w: 280, h: 252, blend: 'lighter', cat: 'glow' },
  });
  const OR = '#FFB04A', YE = '#FFDB8A', WH = '#FFF4E0', RD = '#FF7A2E', FUR = [YE, OR, WH, RD];

  V.registerCharacter('thu', {
    group: 'thu', label: 'Thú Tu',
    normal: {
      skillId: 'thu_normal', characterId: 'thu', skillName: 'Linh Hồ Phi Kích', chineseName: '灵狐飞击', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .035, split: .35, dur: 500 },
        { at: 0, fx: 'glow', tex: 'thu_orb', attach: 'casterHand', s0: .2, s1: .5, dur: 300, spin: 4, fin: .35, fout: .45, alpha: .8 },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 12, r: .6, life: 200, stagger: 4, colors: FUR },
        // linh hồ lao nhanh, dư ảnh (vệt thú hồn) phía sau
        { at: 200, fx: 'slash', tex: 'thu_trail', from: 'casterFront', to: 'targetCenter', dur: 250, s0: .5, s1: .65, ease: 'in', streaks: 0, fade: 50, glowColor: OR, glowAlpha: .2 },
        { at: 230, fx: 'slash', tex: 'thu_fox', trail: 'thu_trail', from: 'casterFront', to: 'targetCenter', dur: 250, s0: .55, s1: .75, ease: 'in', streaks: 5, streakColors: [WH, YE], trailLen: .9, trailW: .6, fade: 60, glowColor: OR, glowAlpha: .4 },
        // thú trảo + nổ + sóng chấn động
        { at: 480, event: 'impact' },
        { at: 480, fx: 'impact', tex: 'thu_claw', s0: .55, s1: .95, cap: .85, dur: 300, fout: .5, spin: .1, core: false },
        { at: 500, fx: 'impact', tex: 'thu_burst', glow: 'thu_orb', s0: .35, s1: .85, cap: .8, dur: 420, fout: .6, coreAlpha: .3 },
        { at: 480, fx: 'flash', r: .5, dur: 130, alpha: .35, color: WH },
        { at: 500, fx: 'shockwave', tex: 'thu_ring', attach: 'targetGround', off: [0, -.08], s0: .4, s1: 1.4, dur: 420, flat: .9, alpha: .8 },
        { at: 480, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['streak', 'shard', 'dot'], colors: FUR, speed: [1.4, 3.6], life: [220, 420], dir: 'attack', cone: 2, g: 2, drag: .05, jitter: .05 },
        { at: 480, fx: 'react', who: 'target', type: 'hit', amp: 8, dur: 190 },
      ],
    },
    ultimate: {
      skillId: 'thu_ultimate', characterId: 'thu', skillName: 'Vạn Thú Bôn Đằng', chineseName: '万兽奔腾', comboThreshold: 10, duration: 2500,
      timeline: [
        { at: 0, fx: 'magicCircle', tex: 'thu_circle', attach: 'casterGround', size: 1.3, flat: .75, spin: 1e-6, in: 320, out: 250, dur: 2500, alpha: .9 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .8, life: 300, stagger: 6, colors: FUR },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // linh thú lao về boss theo hai đợt
        { at: 200, fx: 'volley', tex: 'thu_fox', trail: 'thu_trail', hitTex: 'thu_claw', hitGlow: 'thu_orb', count: 'quality', countScale: .35, summonAt: 200, stagger: 40, launchAt: 500, interval: [45, 60], launchWindow: 260, travel: [220, 260], size: .3,
          center: 'casterCenter', centerOff: [-.35, 0], rx: .4, ry: .45, arc: [150, 230], hitSize: .35, merge: 60, glowColor: OR, lineColor: YE, colors: FUR },
        { at: 550, fx: 'volley', tex: 'thu_trail', hitTex: 'thu_claw', count: 'quality', countScale: .35, summonAt: 550, stagger: 40, launchAt: 850, interval: [45, 60], launchWindow: 260, travel: [220, 260], size: .34,
          center: 'casterCenter', centerOff: [-.35, -.1], rx: .4, ry: .5, arc: [140, 240], hitSize: .35, merge: 60, glowColor: OR, lineColor: YE, colors: FUR },
        { at: 500, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 280 },
        { at: 850, fx: 'react', who: 'caster', type: 'cast', amp: .04, dur: 280 },
        { at: 750, fx: 'react', who: 'target', type: 'hit', amp: 3, dur: 500, always: true },
        // linh hồ khổng lồ nhảy lên rồi giáng xuống
        { at: 1250, fx: 'glow', tex: 'thu_orb', attach: 'casterCenter', off: [-1.0, .05], s0: .3, s1: .9, dur: 360, spin: 4, fin: .3, fout: .5, alpha: .8 },
        { at: 1300, fx: 'bigProjectile', tex: 'thu_fox', trail: 'thu_trail', glow: 'thu_orb', from: 'casterCenter', off: [-1.0, .05], to: 'targetCenter', size: .85, appear: 220, hold: 150, travel: 380, arc: .7, ease: 'in', pivot: 'center', tipGlow: false, trailLen: .5, trailW: .6 },
        { at: 1600, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 300 },
        { at: 2050, event: 'impact' },
        { at: 2050, fx: 'flash', r: 1, dur: 230, alpha: .5, color: WH },
        { at: 2050, fx: 'impact', tex: 'thu_claw', s0: .7, s1: 1.15, cap: .95, dur: 300, fout: .5, spin: .1, core: false },
        { at: 2060, fx: 'impact', tex: 'thu_burst', glow: 'thu_orb', s0: .45, s1: 1.2, cap: .95, dur: 420, fout: .6, coreAlpha: .35 },
        { at: 2080, fx: 'glow', tex: 'thu_tiger', attach: 'targetCenter', off: [0, -.1], unit: 'target', s0: .8, s1: 1.3, dur: 380, fin: .1, fout: .6, alpha: .55, ease: 'out' },
        { at: 2050, fx: 'shockwave', tex: 'thu_ring', attach: 'targetGround', off: [0, -.08], s0: .4, s1: 2.0, dur: 420, flat: .9, alpha: .9 },
        { at: 2130, fx: 'shockwave', tex: 'thu_ring', attach: 'targetGround', off: [0, -.08], s0: .3, s1: 2.6, dur: 340, flat: .7, alpha: .55, extra: true },
        { at: 2050, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['streak', 'shard', 'dot', 'streak'], colors: FUR, speed: [1.6, 4.4], life: [240, 420], cone: Math.PI, g: 2, drag: .05, jitter: .12, size: 1.15 },
        { at: 2050, fx: 'react', who: 'target', type: 'hit', amp: 12, dur: 250 },
        { at: 2050, fx: 'react', who: 'arena', type: 'hit', amp: 6, dur: 250 },
      ],
    },
  });
})();
