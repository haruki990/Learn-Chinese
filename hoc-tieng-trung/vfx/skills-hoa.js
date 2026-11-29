// =====================================================================
// HỎA TU — Viêm Dương Tông (character id: hoa) — 2 chiêu:
//   normal   = Liệt Diễm Hỏa Cầu 烈焰火球   (mốc combo lẻ: 5, 15, 25...)
//   ultimate = Phượng Hoàng Phần Thiên 凤凰焚天 (mốc combo chẵn: 10, 20, 30...)
// Asset: vfx/hoa/*.webp (atlas tách bằng tools/vfx/split_atlas.py, xử lý bằng tools/vfx/process_vfx.py hoa)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;

  // nativeDeg: hướng texture "nhìn" tới. Quả cầu lửa / trail: từ đuôi tới lõi sáng (168°, bay sang trái hơi chúc xuống).
  // Phượng hoàng: tư thế gốc chéo (mỏ ở trái-trên), dùng 188° để khi lao sang trái thân vẫn gần thẳng, cánh không dựng đứng.
  V.AssetManager.register('hoa', {
    hoa_fireball: { src: 'vfx/hoa/fireball.webp', orig: [451, 288], w: 300, h: 188, px: .167, py: .634, nativeDeg: 168.7, tail: [.97, .377], tip: [.167, .634], blend: 'lighter', scale: 1, cat: 'projectile' },
    hoa_phoenix: { src: 'vfx/hoa/phoenix.webp', orig: [456, 437], w: 420, h: 401, px: .5, py: .5, nativeDeg: 188, tip: [.063, .386], tail: [.844, .931], blend: 'source-over', scale: 1, cat: 'summon' },
    hoa_pillar: { src: 'vfx/hoa/flame_pillar.webp', orig: [398, 430], w: 295, h: 320, px: .5, py: .97, nativeDeg: -90, blend: 'lighter', scale: 1, cat: 'impact' },
    hoa_circle: { src: 'vfx/hoa/magic_circle.webp', orig: [438, 427], w: 420, h: 408, px: .5, py: .5, nativeDeg: 0, blend: 'lighter', scale: 1, cat: 'ground' },
    hoa_explosion: { src: 'vfx/hoa/explosion.webp', orig: [438, 412], w: 320, h: 300, px: .5, py: .5, nativeDeg: 0, blend: 'lighter', scale: 1, cat: 'impact' },
    hoa_ring: { src: 'vfx/hoa/fire_ring.webp', orig: [445, 385], w: 300, h: 258, px: .5, py: .5, nativeDeg: 0, blend: 'lighter', scale: 1, cat: 'shockwave' },
    hoa_trail: { src: 'vfx/hoa/trail.webp', orig: [454, 206], w: 280, h: 122, px: .018, py: .781, nativeDeg: 168.4, tail: [.986, .328], tip: [.018, .781], blend: 'lighter', scale: 1, cat: 'trail' },
    hoa_glow: { src: 'vfx/hoa/glow.webp', orig: [416, 406], w: 160, h: 156, px: .5, py: .5, nativeDeg: 0, blend: 'lighter', scale: 1, cat: 'glow' },
  });

  const OR = '#FF8A2B', RD = '#FF4E1A', YE = '#FFD27A', WH = '#FFF3D6';
  const EMB = [YE, OR, RD, WH];

  V.registerCharacter('hoa', {
    group: 'hoa', label: 'Hỏa Tu',

    normal: {
      skillId: 'hoa_normal', characterId: 'hoa', skillName: 'Liệt Diễm Hỏa Cầu', chineseName: '烈焰火球', comboThreshold: 5, duration: 900,
      assetReferences: ['hoa_glow', 'hoa_fireball', 'hoa_trail', 'hoa_explosion', 'hoa_ring'],
      timeline: [
        // 0–150: tụ hỏa khí trong lòng bàn tay
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .33, dur: 450 },
        { at: 0, fx: 'glow', tex: 'hoa_glow', attach: 'casterHand', s0: .2, s1: .75, dur: 260, fin: .5, fout: .45 },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 10, r: .5, life: 150, colors: EMB },
        // 150–450: quả cầu lửa bay phải -> trái, tăng tốc, vệt lửa phía sau
        { at: 150, fx: 'slash', tex: 'hoa_fireball', trail: 'hoa_trail', from: 'casterFront', to: 'targetCenter', dur: 300, s0: .55, s1: .9, ease: 'in', streaks: 4, trailLen: .9, trailW: .7, fade: 90, glowColor: OR, glowAlpha: .5, streakColors: [OR, YE] },
        // 450–600: nổ
        { at: 450, event: 'impact' },
        { at: 450, fx: 'impact', tex: 'hoa_explosion', glow: 'hoa_glow', s0: .35, s1: .95, cap: .8, dur: 420, fout: .7, coreAlpha: .4 },
        { at: 460, fx: 'shockwave', tex: 'hoa_ring', attach: 'targetGround', off: [0, -.08], s0: .4, s1: 1.4, dur: 440, flat: .55, alpha: .8 },
        { at: 450, fx: 'flash', r: .55, dur: 140, alpha: .3, color: YE },
        { at: 450, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['dot', 'streak', 'dot', 'shard'], colors: EMB, speed: [1.0, 3.0], life: [260, 520], dir: 'attack', cone: 1.7, g: -.6, jitter: .06 },
        { at: 450, fx: 'react', who: 'target', type: 'hit', amp: 5, dur: 150 },
      ],
    },

    ultimate: {
      skillId: 'hoa_ultimate', characterId: 'hoa', skillName: 'Phượng Hoàng Phần Thiên', chineseName: '凤凰焚天', comboThreshold: 10, duration: 2200,
      assetReferences: ['hoa_circle', 'hoa_glow', 'hoa_phoenix', 'hoa_fireball', 'hoa_trail', 'hoa_explosion', 'hoa_pillar', 'hoa_ring'],
      timeline: [
        // 0–300: hỏa trận dưới chân, hỏa khí hội tụ
        { at: 0, fx: 'magicCircle', tex: 'hoa_circle', glow: 'hoa_glow', attach: 'casterGround', size: 1.35, flat: .32, spin: -50, in: 300, out: 200, dur: 2200 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .75, life: 280, stagger: 6, colors: EMB },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 420 },
        { at: 120, fx: 'glow', tex: 'hoa_glow', attach: 'casterCenter', s0: .3, s1: 1.0, dur: 520, fin: .3, fout: .5, alpha: .7 },
        // 300–1500: phượng hoàng hiện trên đầu, lơ lửng; 1500–1720 lao vào boss
        { at: 300, fx: 'glow', tex: 'hoa_glow', attach: 'casterHead', off: [-.75, -.15], s0: .4, s1: 1.3, dur: 420, fin: .3, fout: .6, alpha: .7 },
        { at: 300, fx: 'bigProjectile', tex: 'hoa_phoenix', trail: 'hoa_trail', glow: 'hoa_glow', from: 'casterHead', off: [-.8, -.05], to: 'targetCenter', size: 1.15, appear: 320, hold: 880, travel: 220, arc: .25, bob: .03, pivot: 'center', tipGlow: false, trailLen: .8, trailW: 1.1 },
        // 600–1300: loạt hỏa cầu từ đội hình quanh phượng hoàng, quỹ đạo Bezier
        { at: 600, fx: 'volley', tex: 'hoa_fireball', trail: 'hoa_trail', hitTex: 'hoa_explosion', hitGlow: 'hoa_glow', count: 'quality', countScale: .6,
          summonAt: 600, stagger: 35, launchAt: 820, interval: [45, 70], launchWindow: 460, travel: [260, 340], size: .3,
          center: 'casterCenter', centerOff: [-.7, -.15], rx: .55, ry: .5, arc: [130, 300], hitSize: .45, merge: 60,
          glowColor: OR, lineColor: YE, colors: EMB },
        { at: 820, fx: 'react', who: 'caster', type: 'cast', amp: .03, dur: 260 },
        { at: 1500, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 300 },
        // 1720–2000: phượng hoàng nổ tung, ba cột lửa phun lên quanh boss
        { at: 1720, event: 'impact' },
        { at: 1720, fx: 'flash', r: .9, dur: 220, alpha: .45, color: YE },
        { at: 1720, fx: 'impact', tex: 'hoa_explosion', glow: 'hoa_glow', s0: .45, s1: 1.2, cap: .95, dur: 460, fout: .7, spin: .4, coreAlpha: .45 },
        { at: 1740, fx: 'pillar', tex: 'hoa_pillar', offs: [[0, 0], [-.42, 60], [.42, 110]], h: 1.0, rise: 170, dur: 400, alpha: .75 },
        { at: 1730, fx: 'shockwave', tex: 'hoa_ring', attach: 'targetGround', s0: .4, s1: 1.7, dur: 420, flat: .5, alpha: .85 },
        { at: 1810, fx: 'shockwave', tex: 'hoa_ring', attach: 'targetGround', s0: .3, s1: 2.1, dur: 390, flat: .35, alpha: .6, extra: true },
        { at: 1720, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['dot', 'streak', 'shard', 'dot', 'streak'], colors: EMB, speed: [1.2, 3.8], life: [300, 560], cone: Math.PI, g: -.8, jitter: .12, size: 1.1 },
        { at: 1720, fx: 'react', who: 'target', type: 'hit', amp: 9, dur: 220 },
      ],
    },
  });
})();
