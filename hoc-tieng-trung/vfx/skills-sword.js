// =====================================================================
// KIẾM TU (character id: kiem) — 2 chiêu:
//   normal   = Thanh Phong Kiếm 清风剑   (mốc combo lẻ: 5, 15, 25...)
//   ultimate = Vạn Kiếm Quy Tông 万剑归宗 (mốc combo chẵn: 10, 20, 30...)
// Asset: vfx/sword/*.webp (sinh từ tools/vfx/src/sword/*.png bằng tools/vfx/process_sword.py)
// Chỉ là dữ liệu + timeline; toàn bộ chuyển động dùng primitive chung ở vfx/vfx-effects.js
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;

  // ---------- Asset manifest ----------
  // orig: kích thước ảnh PNG gốc; w,h: WebP runtime (đã bỏ padding trong suốt, chỉ thu nhỏ, giữ tỷ lệ)
  // px,py: pivot (0..1 theo ảnh runtime); nativeDeg: hướng gốc của texture (0° = sang phải, 90° = xuống dưới)
  //   - kiếm: hướng chuôi -> mũi; trail: hướng đuôi xoè -> đầu nhọn; slash: mặt lồi nhìn sang trái (180°)
  // tip/hilt/tail: điểm đặc biệt (0..1) đo trên ảnh gốc rồi quy đổi
  V.AssetManager.register('sword', {
    sword_slash: { src: 'vfx/sword/slash.webp', orig: [444, 444], w: 320, h: 282, px: .5, py: .5, nativeDeg: 180, blend: 'source-over', scale: 1, cat: 'slash' },
    sword_spirit: { src: 'vfx/sword/spirit_sword.webp', orig: [443, 444], w: 256, h: 206, px: .5, py: .5, nativeDeg: 141.5, hilt: [.932, .07], tip: [.07, .922], blend: 'source-over', scale: 1, cat: 'projectile' },
    sword_giant: { src: 'vfx/sword/giant_sword.webp', orig: [443, 444], w: 383, h: 439, px: .5, py: .5, nativeDeg: 119.5, hilt: [.804, .057], tip: [.191, 1], blend: 'source-over', scale: 1, cat: 'projectile' },
    sword_circle: { src: 'vfx/sword/magic_circle.webp', orig: [444, 444], w: 420, h: 379, px: .5, py: .5, nativeDeg: 0, blend: 'lighter', scale: 1, cat: 'ground' },
    sword_impact: { src: 'vfx/sword/impact.webp', orig: [444, 443], w: 300, h: 268, px: .5, py: .5, nativeDeg: 0, blend: 'source-over', scale: 1, cat: 'impact' },
    sword_shock: { src: 'vfx/sword/shockwave.webp', orig: [443, 443], w: 256, h: 234, px: .5, py: .5, nativeDeg: 0, blend: 'lighter', scale: 1, cat: 'shockwave' },
    sword_trail: { src: 'vfx/sword/trail.webp', orig: [443, 443], w: 256, h: 147, px: .014, py: .902, nativeDeg: 156.7, tail: [.971, .184], tip: [.014, .902], blend: 'lighter', scale: 1, cat: 'trail' },
    sword_glow: { src: 'vfx/sword/glow.webp', orig: [444, 443], w: 160, h: 148, px: .5, py: .5, nativeDeg: 0, blend: 'lighter', scale: 1, cat: 'glow' },
  });

  const CY = '#29C9F5', BL = '#1689D9', WH = '#F1F9FF', GD = '#E6C16B';

  // ---------- Skill registry: kiem ----------
  V.registerCharacter('kiem', {
    group: 'sword', label: 'Kiếm Tu',
    // anchorOffset: chỉnh điểm neo nếu ảnh nhân vật có tư thế đặc biệt (đơn vị: tỉ lệ khung hình thật)
    anchorOffset: { hand: [0, 0] },

    normal: {
      skillId: 'sword_normal', characterId: 'kiem', skillName: 'Thanh Phong Kiếm', chineseName: '清风剑', comboThreshold: 5, duration: 900,
      assetReferences: ['sword_glow', 'sword_slash', 'sword_trail', 'sword_impact', 'sword_shock'],
      timeline: [
        // Phase 1 (0–150): lùi nhẹ, tụ linh lực ở tay
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .03, split: .33, dur: 450 },
        { at: 0, fx: 'glow', tex: 'sword_glow', attach: 'casterHand', s0: .2, s1: .8, dur: 260, fin: .5, fout: .45, ease: 'outCubic' },
        { at: 0, fx: 'gather', attach: 'casterHand', count: 10, r: .55, life: 150, colors: [CY, WH, CY, GD] },
        // Phase 2 (150–450): kiếm khí bán nguyệt bay phải -> trái, tăng tốc, trail phía sau
        { at: 150, fx: 'slash', tex: 'sword_slash', trail: 'sword_trail', from: 'casterFront', to: 'targetCenter', dur: 300, s0: .6, s1: 1.2, ease: 'in', streaks: 5, trailLen: 1.1, trailW: .85, fade: 110 },
        // Phase 3 (450–600): chạm boss
        { at: 450, event: 'impact' },
        { at: 450, fx: 'impact', tex: 'sword_impact', glow: 'sword_glow', s0: .4, s1: .95, cap: .8, dur: 420, fout: .7, coreAlpha: .35 },
        { at: 450, fx: 'shockwave', tex: 'sword_shock', s0: .3, s1: 1.2, dur: 450, flat: .6, alpha: .6 },
        { at: 450, fx: 'flash', r: .55, dur: 140, alpha: .3 },
        { at: 450, fx: 'burst', impact: true, unit: 'target', count: 24, kinds: ['streak', 'dot', 'shard', 'streak'], colors: [WH, CY, GD, BL], speed: [1.2, 3.4], life: [220, 430], dir: 'attack', cone: 1.5, jitter: .05 },
        { at: 450, fx: 'react', who: 'target', type: 'hit', amp: 5, dur: 150 },
        // Phase 4 (600–900): tan biến (impact/shockwave/particle tự mờ dần trong thời lượng của chúng)
      ],
    },

    ultimate: {
      skillId: 'sword_ultimate', characterId: 'kiem', skillName: 'Vạn Kiếm Quy Tông', chineseName: '万剑归宗', comboThreshold: 10, duration: 2200,
      assetReferences: ['sword_circle', 'sword_glow', 'sword_spirit', 'sword_trail', 'sword_impact', 'sword_giant', 'sword_shock'],
      timeline: [
        // Phase 1 (0–300): pháp trận dưới chân, linh lực hội tụ, nhân vật vận công
        { at: 0, fx: 'magicCircle', tex: 'sword_circle', glow: 'sword_glow', attach: 'casterGround', size: 1.35, flat: .32, spin: 45, in: 300, out: 200, dur: 2200 },
        { at: 0, fx: 'gather', attach: 'casterCenter', count: 16, r: .75, life: 280, stagger: 6, colors: [CY, WH, CY, GD] },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 420 },
        { at: 120, fx: 'glow', tex: 'sword_glow', attach: 'casterCenter', s0: .3, s1: 1.0, dur: 520, fin: .3, fout: .5, alpha: .7 },
        // Phase 2 (300–700): triệu hồi linh kiếm theo hình bán nguyệt, lệch nhau ~25ms; Phase 3 (700–1500): phóng loạt theo Bezier
        { at: 300, fx: 'volley', tex: 'sword_spirit', trail: 'sword_trail', hitTex: 'sword_impact', hitGlow: 'sword_glow', count: 'quality',
          summonAt: 300, stagger: 25, launchAt: 700, interval: [33, 50], launchWindow: 560, travel: [250, 340], size: .42,
          center: 'casterCenter', centerOff: [-.62, -.05], rx: .62, ry: .55, arc: [125, 300], hitSize: .42, merge: 55 },
        { at: 700, fx: 'react', who: 'caster', type: 'cast', amp: .03, dur: 260 },
        // Phase 4 (1400–1750): cự kiếm xuất hiện trên đầu, ngắm, lao vào boss lúc ~1720ms
        { at: 1400, fx: 'glow', tex: 'sword_glow', attach: 'casterHead', off: [-.95, -.05], s0: .3, s1: .9, dur: 320, fin: .3, fout: .6, alpha: .6 },
        { at: 1400, fx: 'bigProjectile', tex: 'sword_giant', trail: 'sword_trail', glow: 'sword_glow', from: 'casterHead', off: [-1.0, 0], to: 'targetCenter', size: 1.5, appear: 150, hold: 30, travel: 140, arc: .1, trailLen: .95, trailW: 1.0 },
        { at: 1580, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 300 },
        // Phase 5 (1720–2000): đòn kết liễu
        { at: 1720, event: 'impact' },
        { at: 1720, fx: 'flash', r: .9, dur: 200, alpha: .4 },
        { at: 1720, fx: 'impact', tex: 'sword_impact', glow: 'sword_glow', s0: .45, s1: 1.2, cap: .95, dur: 460, fout: .7, spin: .35, coreAlpha: .45 },
        { at: 1730, fx: 'shockwave', tex: 'sword_shock', s0: .35, s1: 1.55, dur: 420, flat: .62, alpha: .75 },
        { at: 1810, fx: 'shockwave', tex: 'sword_shock', attach: 'targetGround', s0: .3, s1: 1.9, dur: 390, flat: .32, alpha: .6, extra: true },
        { at: 1720, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['shard', 'streak', 'dot', 'streak', 'shard'], colors: [WH, CY, GD, BL, WH], speed: [1.4, 4.2], life: [260, 520], cone: Math.PI, jitter: .1, size: 1.1 },
        { at: 1720, fx: 'react', who: 'target', type: 'hit', amp: 9, dur: 220 },
        // Phase 6 (2000–2200): pháp trận thu nhỏ + mờ (trong primitive magicCircle), hạt còn lại tắt dần
      ],
    },
  });

  // Chọn chiêu theo combo: mốc thứ n (= combo / số câu mỗi mốc). n lẻ = chiêu thường, n chẵn = chiêu cuối.
  // Với nhân vật gacha có "ult4" (mỗi 4 câu) thì 4 = thường, 8 = chiêu cuối; game vẫn tính sát thương như cũ.
  V.kindForCombo = (combo, every) => { const n = Math.round(combo / (every || 5)); return n % 2 === 0 ? 'ultimate' : 'normal'; };
})();
