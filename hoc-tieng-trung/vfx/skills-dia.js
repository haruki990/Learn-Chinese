// =====================================================================
// THỔ TU — Đại Địa Tông (character id: dia)
//   normal   = Địa Liệt Thạch 地裂石 (1000 ms, mốc combo lẻ)
//   ultimate = Sơn Nhạc Trấn Áp 山岳镇压 (2500 ms, mốc combo chẵn)
// Asset: vfx/dia/*.webp. Đá vẽ source-over (giữ màu), chỉ ánh vàng / vòng địa chấn dùng lighter.
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  V.AssetManager.register('dia', {
    dia_boulder: { src: 'vfx/dia/boulder.webp', w: 300, h: 217, nativeDeg: 163.3, tail: [.975, .323], tip: [.066, .699], px: .3, py: .62, blend: 'source-over', cat: 'projectile' },
    dia_burst: { src: 'vfx/dia/rock_burst.webp', w: 330, h: 284, py: .95, blend: 'source-over', cat: 'impact' },
    dia_mountain: { src: 'vfx/dia/mountain.webp', w: 410, h: 403, blend: 'source-over', cat: 'projectile' },
    dia_ring: { src: 'vfx/dia/quake_ring.webp', w: 320, h: 181, blend: 'lighter', cat: 'shockwave' },
    dia_spikes: { src: 'vfx/dia/rock_spikes.webp', w: 330, h: 291, py: .95, blend: 'source-over', cat: 'impact' },
    dia_dust: { src: 'vfx/dia/dust_trail.webp', w: 300, h: 166, nativeDeg: 162.4, tail: [.942, .373], tip: [.029, .896], blend: 'source-over', cat: 'trail' },
    dia_circle: { src: 'vfx/dia/magic_circle.webp', w: 420, h: 407, blend: 'lighter', cat: 'ground' },
    dia_glow: { src: 'vfx/dia/glow.webp', w: 220, h: 193, blend: 'lighter', cat: 'glow' },
  });
  const ST = '#C89B5A', DK = '#8A6236', GD = '#F3C46B', BR = '#5E4026', ROCK = [ST, DK, BR, GD];

  V.registerCharacter('dia', {
    group: 'dia', label: 'Thổ Tu (Đại Địa)',
    normal: {
      skillId: 'dia_normal', characterId: 'dia', skillName: 'Địa Liệt Thạch', chineseName: '地裂石', comboThreshold: 5, duration: 1000,
      timeline: [
        { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .035, split: .4, dur: 540 },
        { at: 0, fx: 'glow', tex: 'dia_glow', attach: 'casterHand', s0: .25, s1: .75, dur: 320, fin: .45, fout: .45 },
        // hút các mảnh đá nhỏ
        { at: 0, fx: 'gather', attach: 'casterHand', kind: 'shard', count: 12, r: .7, life: 220, stagger: 4, colors: ROCK },
        { at: 220, fx: 'slash', tex: 'dia_boulder', trail: 'dia_dust', from: 'casterFront', to: 'targetCenter', dur: 300, s0: .5, s1: .75, ease: 'in', spin: 2.5, streaks: 3, streakColors: [GD, ST], trailLen: 1.1, trailW: .8, fade: 80, glowColor: GD, glowAlpha: .2, blend: 'source-over' },
        { at: 520, event: 'impact' },
        { at: 520, fx: 'pillar', tex: 'dia_burst', offs: [[0, 0]], h: .85, rise: 120, dur: 480, blend: 'source-over' },
        { at: 520, fx: 'shockwave', tex: 'dia_ring', attach: 'targetGround', s0: .4, s1: 1.6, dur: 460, flat: .7, alpha: .85 },
        { at: 520, fx: 'burst', impact: true, unit: 'target', count: 26, kinds: ['shard', 'shard', 'dot'], colors: ROCK, speed: [1.2, 3.2], life: [360, 600], dir: 'attack', cone: 1.6, g: 5, drag: .03, jitter: .06 },
        { at: 520, fx: 'react', who: 'target', type: 'hit', amp: 8, dur: 200 },
        { at: 520, fx: 'react', who: 'arena', type: 'hit', amp: 3, dur: 180 },
      ],
    },
    ultimate: {
      skillId: 'dia_ultimate', characterId: 'dia', skillName: 'Sơn Nhạc Trấn Áp', chineseName: '山岳镇压', comboThreshold: 10, duration: 2500,
      timeline: [
        { at: 0, fx: 'magicCircle', tex: 'dia_circle', glow: 'dia_glow', attach: 'casterGround', size: 1.35, flat: .32, spin: 25, in: 320, out: 250, dur: 2500 },
        { at: 0, fx: 'gather', attach: 'casterCenter', kind: 'shard', count: 18, r: .85, life: 320, stagger: 6, colors: ROCK },
        { at: 0, fx: 'react', who: 'caster', type: 'pulse', dur: 450 },
        // khối đá lơ lửng quanh nhân vật rồi bay về một điểm, hợp nhất thành cự thạch
        { at: 300, fx: 'volley', tex: 'dia_boulder', count: 'quality', countScale: .5, summonAt: 300, stagger: 60, launchAt: 900, interval: [25, 40], launchWindow: 200, travel: [220, 260], size: .32,
          to: 'casterHead', toOff: [-.8, .0], spread: .4, noHit: true, shrink: .5, spin: 4, center: 'casterCenter', centerOff: [-.4, -.05], rx: .7, ry: .5, arc: [140, 320], glowColor: GD },
        { at: 1150, fx: 'glow', tex: 'dia_glow', attach: 'casterHead', off: [-.8, .0], s0: .3, s1: 1.2, dur: 420, fin: .3, fout: .6, alpha: .8 },
        { at: 1150, fx: 'bigProjectile', tex: 'dia_mountain', trail: 'dia_dust', glow: 'dia_glow', from: 'casterHead', off: [-.8, .0], to: 'targetCenter', toOff: [0, -.05], size: 1.0, appear: 250, hold: 250, travel: 300, arc: .35, bob: .02, pivot: 'center', tipGlow: false, trailLen: .8, trailW: 1.0 },
        { at: 1650, fx: 'react', who: 'caster', type: 'cast', amp: .05, dur: 320 },
        // chấn động lớn + gai đá trồi lên lần lượt + sóng địa chấn
        { at: 1950, event: 'impact' },
        { at: 1950, fx: 'flash', r: .8, dur: 200, alpha: .35, color: GD },
        { at: 1950, fx: 'pillar', tex: 'dia_burst', offs: [[0, 0]], h: 1.0, rise: 120, dur: 480, blend: 'source-over' },
        { at: 1980, fx: 'pillar', tex: 'dia_spikes', offs: [[-.55, 0], [.55, 50], [-1.0, 110], [.95, 170]], h: .75, rise: 120, dur: 430, blend: 'source-over' },
        { at: 1950, fx: 'shockwave', tex: 'dia_ring', attach: 'targetGround', s0: .4, s1: 1.9, dur: 430, flat: .7, alpha: .9 },
        { at: 2040, fx: 'shockwave', tex: 'dia_ring', attach: 'targetGround', s0: .3, s1: 2.5, dur: 380, flat: .55, alpha: .6, extra: true },
        { at: 1950, fx: 'burst', impact: true, unit: 'target', count: 40, kinds: ['shard', 'shard', 'dot', 'shard'], colors: ROCK, speed: [1.4, 4.0], life: [380, 640], cone: Math.PI, g: 5, drag: .03, jitter: .12, size: 1.2 },
        { at: 1950, fx: 'react', who: 'target', type: 'hit', amp: 12, dur: 260 },
        { at: 1950, fx: 'react', who: 'arena', type: 'hit', amp: 5, dur: 260 },
      ],
    },
  });
})();
