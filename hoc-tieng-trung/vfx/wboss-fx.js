// =====================================================================
// BOSS THẾ GIỚI (world boss) — chiêu của boss đánh người chơi, Canvas 2D trong sân đấu #ar
//   wb_cthulhu  Cthulhu 克苏鲁   Ngoại Vực Tà Thần   (Hư Không)
//     normal   = Thâm Uyên Ma Trảo 深渊魔爪 (1400 ms)      ultimate = Vạn Linh Trầm Luân 万灵沉沦 (3200 ms)
//   wb_surtr    Surtr 苏尔特尔   Diệt Thế Viêm Ma    (Hỏa)
//     normal   = Phần Thiên Kiếm 焚天剑 (1500 ms)          ultimate = Chư Thần Hoàng Hôn 诸神黄昏 (3400 ms)
//   wb_banco    Bàn Cổ 盘古      Khai Thiên Cự Thần  (Hỗn Độn)
//     normal   = Khai Sơn Thần Phủ 开山神斧 (1600 ms)      ultimate = Nhất Phủ Khai Thiên 一斧开天 (3600 ms)
// - Đảo vai (swap): boss bên trái là người thi triển, nhân vật bên phải là mục tiêu. Chiêu bay trái → phải.
// - Mỗi chiêu có đúng một sự kiện 'impact' (onHit): lúc đó trận đấu hiện số sát thương.
// - Asset: vfx/wboss/<boss>/*.webp, cắt từ 3 atlas 3×3 có alpha thật (thứ tự ô theo prompt, trái → phải, trên → dưới).
// API: playWorldBossSkill(bossId, 'normal' | 'ultimate', { onImpact, speed }) → Promise | null
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  const { drawSprite, drawGlowDot, ease, fadeInOut, PRIO, clamp, lerp, D2R, rnd } = V;

  const T = (b, n, w, h, blend, extra) => Object.assign({ src: `vfx/wboss/${b}/${n}.webp`, w, h, blend, cat: 'boss' }, extra || {});
  V.AssetManager.register('wb_cthulhu', {
    wbc_claw: T('cthulhu', 'claw', 420, 296, 'lighter'),
    wbc_tentacles: T('cthulhu', 'tentacles', 420, 309, 'source-over', { py: .96 }),
    wbc_blackhole: T('cthulhu', 'blackhole', 420, 276, 'source-over'),
    wbc_seal: T('cthulhu', 'seal', 420, 304, 'lighter'),
    wbc_explosion: T('cthulhu', 'explosion', 420, 303, 'lighter'),
    wbc_shockwave: T('cthulhu', 'shockwave', 420, 236, 'lighter'),
    wbc_rift: T('cthulhu', 'rift', 420, 279, 'source-over'),
    wbc_shards: T('cthulhu', 'shards', 420, 312, 'lighter'),
    wbc_smoke: T('cthulhu', 'smoke', 420, 258, 'source-over'),
  });
  V.AssetManager.register('wb_surtr', {
    wbs_sword: T('surtr', 'sword', 420, 287, 'lighter', { tip: [.04, .93], tail: [.97, .04] }),
    wbs_slash: T('surtr', 'slash', 420, 285, 'lighter'),
    wbs_meteor: T('surtr', 'meteor', 420, 277, 'lighter'),
    wbs_seal: T('surtr', 'seal', 420, 272, 'lighter'),
    wbs_explosion: T('surtr', 'explosion', 420, 289, 'lighter'),
    wbs_shockwave: T('surtr', 'shockwave', 420, 235, 'lighter'),
    wbs_crack: T('surtr', 'crack', 420, 233, 'source-over'),
    wbs_embers: T('surtr', 'embers', 420, 276, 'lighter'),
    wbs_smoke: T('surtr', 'smoke', 420, 257, 'source-over'),
  });
  V.AssetManager.register('wb_banco', {
    wbp_slash: T('banco', 'slash', 420, 274, 'lighter'),
    wbp_axe: T('banco', 'axe', 420, 324, 'lighter'),
    wbp_orb: T('banco', 'orb', 420, 263, 'lighter'),
    wbp_seal: T('banco', 'seal', 420, 284, 'lighter'),
    wbp_explosion: T('banco', 'explosion', 420, 292, 'lighter'),
    wbp_shockwave: T('banco', 'shockwave', 420, 253, 'lighter'),
    wbp_fracture: T('banco', 'fracture', 420, 258, 'source-over'),
    wbp_shards: T('banco', 'shards', 420, 289, 'lighter'),
    wbp_nebula: T('banco', 'nebula', 420, 264, 'lighter'),
  });

  // ---------- texture điều khiển tự do: bay, co giãn, xoay (rot → rot1 hoặc spin), phối cảnh mặt đất, rung ----------
  // s: tex, attach, off, to/toOff, move, ease, unit ('target' mặc định | 'caster' | 'arena'), size, s0, s1, sEase,
  //    rot (độ), rot1 (độ, xoay dần tới), rEase, spin (độ/giây), flat, flipX, alpha, fin, fout, blend, drift [dx,dy],
  //    px, py (pivot), shake (× unit), pulse (Hz nhấp nháy sáng), prio, dur
  V.registerPrimitive('wbx', (inst, s) => {
    const A = inst.A, a = V.at(inst, s.attach || 'targetCenter', s.off), b = s.to ? V.at(inst, s.to, s.toOff) : a;
    const u = s.unit === 'caster' ? A.casterH : s.unit === 'arena' ? A.H : A.targetH, mv = s.move || s.dur;
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO[s.prio || 'slash'], draw(ctx, k, lt) {
      const km = ease(s.ease || 'outCubic', clamp(lt / mv, 0, 1));
      let x = lerp(a.x, b.x, km), y = lerp(a.y, b.y, km);
      if (s.drift) { x += s.drift[0] * u * k; y += s.drift[1] * u * k; }
      if (s.shake) { x += rnd(-1, 1) * s.shake * u; y += rnd(-1, 1) * s.shake * u; }
      const size = (s.size || 1) * u * lerp(s.s0 == null ? 1 : s.s0, s.s1 == null ? 1 : s.s1, ease(s.sEase || 'outCubic', k));
      let al = (s.alpha == null ? 1 : s.alpha) * fadeInOut(k, s.fin == null ? .1 : s.fin, s.fout == null ? .4 : s.fout);
      if (s.pulse) al *= .78 + .22 * Math.sin(lt / 1000 * s.pulse * Math.PI * 2);
      if (al <= .003) return;
      let r = (s.rot || 0) * D2R;
      if (s.rot1 != null) r = lerp(s.rot || 0, s.rot1, ease(s.rEase || 'inOutCubic', clamp((lt - (s.rDelay || 0)) / (s.rDur || s.dur), 0, 1))) * D2R;
      if (s.spin) r += s.spin * D2R * lt / 1000;
      drawSprite(ctx, s.tex, x, y, { size, alpha: al, blend: s.blend, rot: r, flipX: s.flipX, flat: s.flat, px: s.px, py: s.py });
    } });
  });

  // ---------- tối / nhuộm màu cả sân đấu, chừa sáng quanh nhân vật (giữ nhân vật và UI rõ) ----------
  // s: color, alpha, dur, fin, fout, clear (bán kính vùng sáng quanh mục tiêu × targetH)
  V.registerPrimitive('wbdim', (inst, s) => {
    const A = inst.A, c = A.targetCenter;
    V.add(inst, { t0: s.at, dur: s.dur, prio: 0, draw(ctx, k) {
      const al = (s.alpha || .4) * fadeInOut(k, s.fin == null ? .2 : s.fin, s.fout == null ? .25 : s.fout); if (al <= .003) return;
      const R0 = (s.clear || .55) * A.targetH, R1 = Math.hypot(A.W, A.H);
      const g = ctx.createRadialGradient(c.x, c.y, R0 * .4, c.x, c.y, R1 * .8);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.25, s.color || '#000'); g.addColorStop(1, s.color || '#000');
      ctx.save(); ctx.globalAlpha = al; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = g; ctx.fillRect(0, 0, A.W, A.H); ctx.restore();
    } });
  });

  // ---------- hạt xoắn ốc hút vào tâm (hắc động, tinh cầu) ----------
  // s: attach, off, r (× targetH), count, dur, turns, colors, size, flat
  V.registerPrimitive('wbsuck', (inst, s) => {
    if (!inst.flags.particles) return;
    const A = inst.A, c = V.at(inst, s.attach || 'targetHead', s.off), u = A.targetH, n = Math.round((s.count || 40) * (inst.Q.particles > 200 ? 1 : .6));
    const ps = Array.from({ length: n }, (_, i) => ({ a: rnd(0, Math.PI * 2), r: rnd(.55, 1.1), d: rnd(0, .55), sz: rnd(.6, 1.4), c: (s.colors || ['#fff'])[i % (s.colors || ['#fff']).length] }));
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.particles, draw(ctx, k) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const p of ps) {
        const q = clamp((k - p.d) / (1 - p.d), 0, 1); if (q <= 0 || q >= 1) continue;
        const e = ease('inCubic', q), rr = (s.r || 1) * u * p.r * (1 - e), ang = p.a + e * (s.turns || 1.2) * Math.PI * 2;
        drawGlowDot(ctx, p.c, c.x + Math.cos(ang) * rr, c.y + Math.sin(ang) * rr * (s.flat || .7), (s.size || 1) * u * .035 * p.sz * (1 - e * .5), Math.sin(q * Math.PI) * .95);
      }
      ctx.restore();
    } });
  });

  // ---------- đường năng lượng chia cắt thiên địa: tia sáng chéo/ dọc mở rộng rồi tan ----------
  // s: attach, off, len (× arena chéo), ang (độ), w (× targetH), dur, color, core
  V.registerPrimitive('wbsplit', (inst, s) => {
    const A = inst.A, c = V.at(inst, s.attach || 'targetCenter', s.off), L = Math.hypot(A.W, A.H) * (s.len || 1), ang = (s.ang == null ? 90 : s.ang) * D2R;
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.flash, draw(ctx, k, lt) {
      const grow = ease('outExpo', clamp(lt / (s.grow || 120), 0, 1)), a = fadeInOut(k, .02, .65) * (s.alpha || 1);
      const w = (s.w || .12) * A.targetH * (k < .2 ? lerp(.3, 1.2, k / .2) : lerp(1.2, .15, (k - .2) / .8));
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(ang); ctx.globalCompositeOperation = 'lighter';
      for (const [ww, col, aa] of [[w * 2.4, s.color || '#9fb4ff', .3], [w, s.color || '#ffd66b', .65], [w * .3, s.core || '#ffffff', 1]]) {
        const g = ctx.createLinearGradient(0, -ww / 2, 0, ww / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a * aa; ctx.fillStyle = g; ctx.fillRect(-L / 2 * grow, -ww / 2, L * grow, ww);
      }
      ctx.restore();
    } });
  });

  const hit = (at, P, cols) => [ // phản ứng chung lúc va chạm (P: cường độ)
    { at, event: 'impact' },
    { at, fx: 'react', who: 'target', type: 'push', amp: .05 * P, dur: 340 },
    { at, fx: 'react', who: 'target', type: 'hit', amp: 6 * P, dur: 260 },
    { at, fx: 'react', who: 'target', type: 'tint', dur: 380 },
    { at, fx: 'react', who: 'arena', type: 'hit', amp: 3 * P, dur: 220 },
    { at, fx: 'burst', impact: true, unit: 'target', count: Math.round(20 * P), kinds: ['shard', 'streak', 'dot', 'dot'], colors: cols, speed: [1.2, 3.2 * P], life: [300, 560], dir: 'attack', cone: 1.9, g: .6, drag: .04, jitter: .1, size: 1.1 },
  ];

  // =================================================================== CTHULHU
  const VP = '#B061FF', VC = '#3FE3E0', VW = '#F1DBFF', VK = '#2A0B3D', VCOL = [VP, VC, VW, VP];
  V.registerCharacter('wb_cthulhu', {
    group: 'wb_cthulhu', label: 'Cthulhu · Ngoại Vực Tà Thần', swap: true, monster: true, worldBoss: true,
    normal: { skillId: 'wbc_s1', characterId: 'wb_cthulhu', skillName: 'Thâm Uyên Ma Trảo', chineseName: '深渊魔爪', duration: 1400, timeline: [
      // 0–300 tụ năng lượng tím đen, cơ thể rung nhẹ
      { at: 0, fx: 'react', who: 'caster', type: 'filter', filter: 'brightness(1.15) saturate(1.4) drop-shadow(0 0 14px #9b3dff)', dur: 340 },
      { at: 0, fx: 'react', who: 'caster', type: 'hit', amp: 2.5, dur: 300, always: true },
      { at: 0, fx: 'gather', attach: 'casterFront', unit: 'target', kind: 'dot', count: 14, r: .7, life: 280, stagger: 4, colors: [VP, VK, VC] },
      { at: 0, fx: 'wbx', tex: 'wbc_smoke', attach: 'casterFront', off: [-.05, 0], size: .7, s0: .6, s1: 1, dur: 360, fin: .35, fout: .45, alpha: .75, blend: 'source-over', prio: 'charge' },
      // 300–600 ma trảo lao trái → phải
      { at: 300, fx: 'wbx', tex: 'wbc_claw', attach: 'casterFront', to: 'targetCenter', toOff: [-.1, 0], move: 260, ease: 'in', size: 1.15, s0: .7, s1: 1.05, rot: 8, dur: 320, fin: .08, fout: .25 },
      { at: 340, fx: 'wbx', tex: 'wbc_claw', attach: 'casterFront', to: 'targetCenter', toOff: [-.3, 0], move: 240, ease: 'in', size: 1.25, s0: .7, s1: 1.1, rot: 8, dur: 280, fin: .1, fout: .5, alpha: .4, prio: 'trail' },
      // 600–850 xúc tu trồi lên dưới chân + Void Explosion (onHit)
      { at: 590, fx: 'wbx', tex: 'wbc_tentacles', attach: 'targetGround', off: [0, .04], size: 1.35, s0: .35, s1: 1.05, sEase: 'outBack', py: .96, dur: 560, fin: .12, fout: .45, blend: 'source-over', prio: 'impact' },
      { at: 610, fx: 'wbx', tex: 'wbc_explosion', attach: 'targetCenter', size: 1.2, s0: .4, s1: 1.25, dur: 360, fin: .05, fout: .6, prio: 'flash' },
      { at: 610, fx: 'flash', attach: 'targetCenter', r: .6, dur: 160, alpha: .35, color: VW },
      ...hit(630, 1.1, VCOL),
      // 850–1400 vết rách không gian, mảnh hư không, khói tím tan
      { at: 820, fx: 'wbx', tex: 'wbc_rift', attach: 'targetCenter', off: [-.05, 0], size: 1.0, s0: .5, s1: 1.1, dur: 560, fin: .15, fout: .55, alpha: .9, blend: 'source-over', prio: 'energy' },
      { at: 850, fx: 'wbx', tex: 'wbc_shards', attach: 'targetCenter', size: .7, s0: .6, s1: 1.4, dur: 520, drift: [.25, -.12], fin: .1, fout: .6, alpha: .7, prio: 'particles' },
      { at: 860, fx: 'wbx', tex: 'wbc_smoke', attach: 'targetCenter', off: [0, .1], size: 1.4, s0: .8, s1: 1.25, dur: 540, drift: [.1, -.15], fin: .25, fout: .6, alpha: .7, blend: 'source-over', prio: 'energy' },
    ] },
    ultimate: { skillId: 'wbc_s2', characterId: 'wb_cthulhu', skillName: 'Vạn Linh Trầm Luân', chineseName: '万灵沉沦', duration: 3200, timeline: [
      // 0–700 môi trường tối dần, pháp trận tà thần dưới chân nhân vật
      { at: 0, fx: 'wbdim', color: '#0b0418', alpha: .5, dur: 3200, fin: .2, fout: .22, clear: .7 },
      { at: 0, fx: 'react', who: 'caster', type: 'filter', filter: 'brightness(1.2) saturate(1.5) drop-shadow(0 0 18px #9b3dff)', dur: 900 },
      { at: 150, fx: 'wbx', tex: 'wbc_seal', attach: 'targetGround', off: [0, -.02], size: 1.5, s0: .15, s1: 1, sEase: 'outBack', flat: .38, spin: -22, dur: 2350, fin: .12, fout: .12, alpha: .95, prio: 'ground' },
      // 700–1500 hắc động mở rộng phía trên mục tiêu, xoay chậm, hút hạt vào tâm
      { at: 700, fx: 'wbx', tex: 'wbc_blackhole', attach: 'targetHead', off: [0, -.42], size: 1.15, s0: .15, s1: 1, sEase: 'outCubic', spin: 70, dur: 1220, fin: .2, fout: 0, blend: 'source-over', prio: 'energy' },
      { at: 700, fx: 'wbx', tex: 'wbc_blackhole', attach: 'targetHead', off: [0, -.42], size: 1.15, s0: .15, s1: 1, spin: 70, dur: 1220, fin: .2, fout: 0, alpha: .45, blend: 'lighter', prio: 'trail' },
      { at: 760, fx: 'wbsuck', attach: 'targetHead', off: [0, -.42], r: 1.1, count: 46, dur: 1300, turns: 1.4, colors: [VP, VC, VW] },
      // 1500–2100 xúc tu quanh nhân vật, hắc động co lại đột ngột
      { at: 1500, fx: 'wbx', tex: 'wbc_tentacles', attach: 'targetGround', off: [-.5, .05], size: 1.05, s0: .3, s1: 1, sEase: 'outBack', py: .96, dur: 1000, fin: .15, fout: .3, blend: 'source-over', prio: 'impact' },
      { at: 1580, fx: 'wbx', tex: 'wbc_tentacles', attach: 'targetGround', off: [.5, .05], size: 1.05, s0: .3, s1: 1, sEase: 'outBack', flipX: true, py: .96, dur: 920, fin: .15, fout: .3, blend: 'source-over', prio: 'impact' },
      { at: 1660, fx: 'wbx', tex: 'wbc_tentacles', attach: 'targetGround', off: [0, .1], size: 1.0, s0: .3, s1: 1, sEase: 'outBack', py: .96, dur: 840, fin: .15, fout: .35, blend: 'source-over', prio: 'impact' },
      { at: 1920, fx: 'wbx', tex: 'wbc_blackhole', attach: 'targetHead', off: [0, -.42], size: 1.15, s0: 1, s1: .18, sEase: 'inCubic', spin: 260, dur: 200, fin: 0, fout: 0, blend: 'source-over', prio: 'energy' },
      { at: 1920, fx: 'wbx', tex: 'wbc_blackhole', attach: 'targetHead', off: [0, -.42], size: 1.15, s0: 1, s1: .18, sEase: 'inCubic', spin: 260, dur: 200, fin: 0, fout: 0, alpha: .6, blend: 'lighter', prio: 'trail' },
      // 2100–2400 hắc động bùng nổ, sóng hư không lan rộng (onHit)
      { at: 2100, fx: 'wbx', tex: 'wbc_explosion', attach: 'targetHead', off: [0, -.3], size: 1.9, s0: .3, s1: 1.2, dur: 460, fin: .04, fout: .6, prio: 'flash' },
      { at: 2110, fx: 'wbx', tex: 'wbc_shockwave', attach: 'targetGround', off: [0, -.04], size: 1.8, s0: .35, s1: 2.0, dur: 520, fin: .05, fout: .65, prio: 'shockwave' },
      { at: 2180, fx: 'wbx', tex: 'wbc_shockwave', attach: 'targetGround', off: [0, -.04], size: 1.8, s0: .3, s1: 2.6, dur: 480, fin: .05, fout: .7, alpha: .6, prio: 'shockwave' },
      { at: 2100, fx: 'flash', attach: 'targetCenter', r: 1.1, dur: 220, alpha: .45, color: VW },
      ...hit(2120, 1.5, VCOL),
      // 2400–3200 vết rách không gian + khói tà khí tan dần
      { at: 2380, fx: 'wbx', tex: 'wbc_rift', attach: 'targetCenter', size: 1.35, s0: .6, s1: 1.15, dur: 800, fin: .12, fout: .6, alpha: .9, blend: 'source-over', prio: 'energy' },
      { at: 2400, fx: 'wbx', tex: 'wbc_smoke', attach: 'targetCenter', off: [-.2, .1], size: 1.6, s0: .8, s1: 1.3, dur: 800, drift: [-.1, -.12], fin: .2, fout: .6, alpha: .75, blend: 'source-over', prio: 'energy' },
      { at: 2420, fx: 'wbx', tex: 'wbc_smoke', attach: 'targetCenter', off: [.25, .15], size: 1.4, s0: .8, s1: 1.3, flipX: true, dur: 760, drift: [.12, -.1], fin: .2, fout: .6, alpha: .7, blend: 'source-over', prio: 'energy' },
      { at: 2420, fx: 'wbx', tex: 'wbc_shards', attach: 'targetCenter', size: .8, s0: .7, s1: 1.5, dur: 700, drift: [.25, -.1], fin: .08, fout: .6, alpha: .7, prio: 'particles' },
    ] },
  });

  // =================================================================== SURTR
  const FO = '#FF7A1A', FR = '#FF3B12', FY = '#FFD36B', FW = '#FFF3D6', FCOL = [FO, FY, FR, FW];
  V.registerCharacter('wb_surtr', {
    group: 'wb_surtr', label: 'Surtr · Diệt Thế Viêm Ma', swap: true, monster: true, worldBoss: true,
    normal: { skillId: 'wbs_s1', characterId: 'wb_surtr', skillName: 'Phần Thiên Kiếm', chineseName: '焚天剑', duration: 1500, timeline: [
      // 0–400 hỏa kiếm ngưng tụ phía trước boss, sáng mạnh dần
      { at: 0, fx: 'react', who: 'caster', type: 'filter', filter: 'brightness(1.2) saturate(1.3) drop-shadow(0 0 14px #ff6a1a)', dur: 450 },
      { at: 0, fx: 'gather', attach: 'casterFront', unit: 'target', kind: 'dot', count: 14, r: .7, life: 340, stagger: 5, colors: [FO, FY, FR] },
      { at: 0, fx: 'wbx', tex: 'wbs_sword', attach: 'casterFront', off: [.05, -.08], size: 1.05, s0: .75, s1: 1, rot: -30, dur: 420, fin: .5, fout: 0, pulse: 6, prio: 'charge' },
      { at: 180, fx: 'flash', attach: 'casterFront', unit: 'target', r: .45, dur: 240, alpha: .3, color: FY },
      // 400–750 vung xuống, kiếm khí bán nguyệt lao trái → phải
      { at: 400, fx: 'wbx', tex: 'wbs_sword', attach: 'casterFront', off: [.05, -.08], size: 1.05, rot: -30, rot1: 45, rEase: 'in', rDur: 160, px: .95, py: .06, dur: 260, fin: 0, fout: .5 },
      { at: 450, fx: 'react', who: 'caster', type: 'cast', amp: .03, dur: 260 },
      { at: 470, fx: 'wbx', tex: 'wbs_slash', attach: 'casterFront', to: 'targetCenter', toOff: [-.15, 0], move: 290, ease: 'in', size: 1.25, s0: .7, s1: 1.15, dur: 330, fin: .08, fout: .3 },
      { at: 500, fx: 'wbx', tex: 'wbs_slash', attach: 'casterFront', to: 'targetCenter', toOff: [-.35, 0], move: 280, ease: 'in', size: 1.35, s0: .7, s1: 1.2, dur: 300, fin: .1, fout: .5, alpha: .4, prio: 'trail' },
      // 750–1000 va chạm: vụ nổ + sóng lửa (onHit)
      { at: 750, fx: 'wbx', tex: 'wbs_explosion', attach: 'targetCenter', off: [0, .05], size: 1.35, s0: .4, s1: 1.2, dur: 400, fin: .05, fout: .6, prio: 'flash' },
      { at: 760, fx: 'wbx', tex: 'wbs_shockwave', attach: 'targetGround', off: [0, -.03], size: 1.4, s0: .4, s1: 1.5, dur: 420, fin: .05, fout: .65, prio: 'shockwave' },
      { at: 750, fx: 'flash', attach: 'targetCenter', r: .7, dur: 170, alpha: .4, color: FY },
      ...hit(760, 1.2, FCOL),
      // 1000–1500 vết nứt dung nham dưới chân, tàn lửa và khói tan
      { at: 960, fx: 'wbx', tex: 'wbs_crack', attach: 'targetGround', off: [0, -.01], size: 1.5, s0: .5, s1: 1, flat: .7, dur: 540, fin: .12, fout: .55, blend: 'source-over', prio: 'ground' },
      { at: 1000, fx: 'wbx', tex: 'wbs_embers', attach: 'targetCenter', size: 1.1, s0: .7, s1: 1.25, dur: 500, drift: [.05, -.3], fin: .1, fout: .6, prio: 'particles' },
      { at: 1000, fx: 'wbx', tex: 'wbs_smoke', attach: 'targetCenter', off: [0, .05], size: 1.35, s0: .8, s1: 1.2, dur: 500, drift: [.08, -.18], fin: .25, fout: .6, alpha: .65, blend: 'source-over', prio: 'energy' },
    ] },
    ultimate: { skillId: 'wbs_s2', characterId: 'wb_surtr', skillName: 'Chư Thần Hoàng Hôn', chineseName: '诸神黄昏', duration: 3400, timeline: [
      // 0–800 trời đỏ thẫm, pháp trận dung nham mở rộng dưới chân
      { at: 0, fx: 'wbdim', color: '#3a0700', alpha: .5, dur: 3400, fin: .22, fout: .2, clear: .7 },
      { at: 0, fx: 'react', who: 'caster', type: 'filter', filter: 'brightness(1.25) saturate(1.4) drop-shadow(0 0 20px #ff4a12)', dur: 1200 },
      { at: 120, fx: 'wbx', tex: 'wbs_seal', attach: 'targetGround', off: [0, -.02], size: 1.6, s0: .15, s1: 1, sEase: 'outBack', flat: .38, spin: 18, dur: 2600, fin: .12, fout: .12, pulse: 2, prio: 'ground' },
      // 800–1600 hỏa kiếm khổng lồ phía trên chiến trường + thiên thạch xuất hiện
      { at: 800, fx: 'wbx', tex: 'wbs_sword', attach: 'targetHead', off: [-.6, -.3], size: 1.25, s0: .6, s1: 1, rot: -45, dur: 1220, fin: .3, fout: 0, shake: .006, pulse: 3, prio: 'projectile' },
      { at: 820, fx: 'flash', attach: 'targetHead', off: [-.6, -.3], r: .8, dur: 300, alpha: .3, color: FY },
      ...[[-1.3, -.15, 900], [.55, -.4, 1000], [-.2, -.5, 1080], [1.0, -.2, 1160]].map(([x, y, t]) =>
        ({ at: t, fx: 'wbx', tex: 'wbs_meteor', attach: 'targetHead', off: [x + .35, y], size: .55, s0: .4, s1: 1, dur: 1640 - t, fin: .4, fout: 0, shake: .004, prio: 'projectile' })),
      // 1600–2300 thiên thạch giáng xuống quanh mục tiêu, hỏa kiếm bổ xuống giữa pháp trận
      ...[[-1.3, -.15, -.55], [.55, -.4, .6], [-.2, -.5, -.2], [1.0, -.2, .35]].flatMap(([x, y, gx], i) => {
        const t = 1640 + i * 120;
        return [
          { at: t, fx: 'wbx', tex: 'wbs_meteor', attach: 'targetHead', off: [x + .35, y], to: 'targetGround', toOff: [gx, -.05], move: 220, ease: 'in', size: .55, s0: 1, s1: 1.1, dur: 230, fin: 0, fout: .1, prio: 'projectile' },
          { at: t + 220, fx: 'wbx', tex: 'wbs_explosion', attach: 'targetGround', off: [gx, -.18], size: .7, s0: .3, s1: 1, dur: 320, fin: .05, fout: .6, prio: 'impact' },
          { at: t + 220, fx: 'react', who: 'arena', type: 'hit', amp: 2, dur: 140 },
        ];
      }),
      { at: 2020, fx: 'wbx', tex: 'wbs_sword', attach: 'targetHead', off: [-.6, -.3], to: 'targetCenter', toOff: [-.05, -.1], move: 260, ease: 'in', size: 1.25, s0: 1, s1: 1.05, rot: -45, dur: 300, fin: 0, fout: .25, prio: 'projectile' },
      // 2300–2600 đại bạo nổ, sóng lửa lan rộng, mặt đất nứt vỡ (onHit)
      { at: 2300, fx: 'wbx', tex: 'wbs_explosion', attach: 'targetCenter', off: [0, .05], size: 2.0, s0: .35, s1: 1.2, dur: 520, fin: .04, fout: .6, prio: 'flash' },
      { at: 2310, fx: 'wbx', tex: 'wbs_shockwave', attach: 'targetGround', off: [0, -.03], size: 1.9, s0: .35, s1: 2.1, dur: 560, fin: .05, fout: .6, prio: 'shockwave' },
      { at: 2400, fx: 'wbx', tex: 'wbs_shockwave', attach: 'targetGround', off: [0, -.03], size: 1.9, s0: .3, s1: 2.7, dur: 500, fin: .05, fout: .7, alpha: .6, prio: 'shockwave' },
      { at: 2300, fx: 'wbx', tex: 'wbs_crack', attach: 'targetGround', off: [0, -.01], size: 2.1, s0: .5, s1: 1, flat: .7, dur: 1100, fin: .06, fout: .5, blend: 'source-over', prio: 'ground' },
      { at: 2300, fx: 'flash', attach: 'targetCenter', r: 1.2, dur: 240, alpha: .5, color: FY },
      ...hit(2320, 1.6, FCOL),
      // 2600–3400 dung nham yếu dần, khói núi lửa và tàn lửa tan
      { at: 2580, fx: 'wbx', tex: 'wbs_smoke', attach: 'targetCenter', off: [-.25, .05], size: 1.7, s0: .85, s1: 1.3, dur: 820, drift: [-.12, -.2], fin: .2, fout: .6, alpha: .75, blend: 'source-over', prio: 'energy' },
      { at: 2600, fx: 'wbx', tex: 'wbs_smoke', attach: 'targetCenter', off: [.3, .1], size: 1.5, s0: .85, s1: 1.3, flipX: true, dur: 800, drift: [.12, -.18], fin: .2, fout: .6, alpha: .7, blend: 'source-over', prio: 'energy' },
      { at: 2600, fx: 'wbx', tex: 'wbs_embers', attach: 'targetCenter', size: 1.6, s0: .8, s1: 1.3, dur: 800, drift: [0, -.35], fin: .1, fout: .6, prio: 'particles' },
    ] },
  });

  // =================================================================== BÀN CỔ
  const GD = '#FFD66B', GW = '#FFF8E1', GB = '#8FA8FF', GV = '#B58CFF', GCOL = [GD, GW, GB, GV];
  V.registerCharacter('wb_banco', {
    group: 'wb_banco', label: 'Bàn Cổ · Khai Thiên Cự Thần', swap: true, monster: true, worldBoss: true,
    normal: { skillId: 'wbp_s1', characterId: 'wb_banco', skillName: 'Khai Sơn Thần Phủ', chineseName: '开山神斧', duration: 1600, timeline: [
      // 0–450 thần phủ vàng kim ngưng tụ trước boss, linh lực xoáy quanh lưỡi phủ
      { at: 0, fx: 'react', who: 'caster', type: 'filter', filter: 'brightness(1.2) drop-shadow(0 0 16px #ffd66b)', dur: 500 },
      { at: 0, fx: 'wbx', tex: 'wbp_axe', attach: 'casterFront', off: [.1, -.1], size: 1.0, s0: .6, s1: 1, rot: -20, dur: 470, fin: .75, fout: 0, pulse: 5, prio: 'charge' },
      { at: 0, fx: 'wbsuck', attach: 'casterFront', off: [.25, -.25], r: .7, count: 30, dur: 450, turns: 1.6, colors: [GD, GW, GB] },
      // 450–800 thần phủ bổ xuống, phủ khí khổng lồ trái → phải
      { at: 450, fx: 'wbx', tex: 'wbp_axe', attach: 'casterFront', off: [.1, -.1], size: 1.0, rot: -20, rot1: 70, rEase: 'in', rDur: 170, px: .08, py: .92, dur: 260, fin: 0, fout: .5 },
      { at: 480, fx: 'react', who: 'caster', type: 'cast', amp: .03, dur: 280 },
      { at: 500, fx: 'wbx', tex: 'wbp_slash', attach: 'casterFront', to: 'targetCenter', toOff: [-.15, 0], move: 300, ease: 'in', size: 1.45, s0: .7, s1: 1.15, dur: 330, fin: .08, fout: .3 },
      { at: 530, fx: 'wbx', tex: 'wbp_slash', attach: 'casterFront', to: 'targetCenter', toOff: [-.35, 0], move: 290, ease: 'in', size: 1.55, s0: .7, s1: 1.2, dur: 300, fin: .1, fout: .5, alpha: .4, prio: 'trail' },
      // 800–1100 va chạm: vụ nổ vàng trắng + mặt đất nứt vỡ (onHit)
      { at: 800, fx: 'wbx', tex: 'wbp_explosion', attach: 'targetCenter', size: 1.4, s0: .4, s1: 1.2, dur: 420, fin: .05, fout: .6, prio: 'flash' },
      { at: 810, fx: 'wbx', tex: 'wbp_fracture', attach: 'targetGround', off: [0, -.02], size: 1.5, s0: .5, s1: 1, flat: .75, dur: 780, fin: .1, fout: .5, blend: 'source-over', prio: 'ground' },
      { at: 800, fx: 'flash', attach: 'targetCenter', r: .8, dur: 180, alpha: .45, color: GW },
      ...hit(820, 1.25, GCOL),
      // 1100–1600 sóng thần lực lan rộng, mảnh tinh tú rơi xuống và biến mất
      { at: 1060, fx: 'wbx', tex: 'wbp_shockwave', attach: 'targetGround', off: [0, -.04], size: 1.5, s0: .4, s1: 1.8, dur: 520, fin: .06, fout: .6, prio: 'shockwave' },
      { at: 1100, fx: 'wbx', tex: 'wbp_shards', attach: 'targetHead', off: [0, -.3], size: 1.1, s0: .9, s1: 1.1, dur: 500, drift: [.05, .45], fin: .15, fout: .5, prio: 'particles' },
    ] },
    ultimate: { skillId: 'wbp_s2', characterId: 'wb_banco', skillName: 'Nhất Phủ Khai Thiên', chineseName: '一斧开天', duration: 3600, timeline: [
      // 0–900 pháp trận sáng thế, tinh vân bao phủ chiến trường
      { at: 0, fx: 'wbdim', color: '#06081e', alpha: .45, dur: 3600, fin: .2, fout: .2, clear: .75 },
      { at: 0, fx: 'react', who: 'caster', type: 'filter', filter: 'brightness(1.25) drop-shadow(0 0 20px #ffd66b)', dur: 1300 },
      { at: 100, fx: 'wbx', tex: 'wbp_seal', attach: 'targetGround', off: [0, -.02], size: 1.6, s0: .15, s1: 1, sEase: 'outBack', flat: .42, spin: 14, dur: 2700, fin: .12, fout: .12, prio: 'ground' },
      { at: 0, fx: 'wbx', tex: 'wbp_nebula', attach: 'battlefieldCenter', off: [-.05, -.1], unit: 'arena', size: 1.25, s0: .9, s1: 1.1, dur: 3500, drift: [.03, 0], fin: .25, fout: .25, alpha: .22, prio: 'ground' },
      { at: 200, fx: 'wbx', tex: 'wbp_nebula', attach: 'battlefieldCenter', off: [.12, .02], unit: 'arena', size: 1.1, s0: .9, s1: 1.1, flipX: true, dur: 3300, drift: [-.03, 0], fin: .25, fout: .25, alpha: .16, prio: 'ground' },
      // 900–1700 tinh cầu hỗn độn ngưng tụ giữa trời, hút mảnh tinh tú về tâm
      { at: 900, fx: 'wbx', tex: 'wbp_orb', attach: 'targetHead', off: [-.2, -.3], size: 1.0, s0: .1, s1: 1, spin: 25, dur: 1420, fin: .25, fout: 0, pulse: 3, prio: 'energy' },
      { at: 900, fx: 'wbsuck', attach: 'targetHead', off: [-.2, -.3], r: 1.2, count: 44, dur: 1100, turns: 1.1, colors: [GD, GW, GB, GV] },
      ...[[-1.0, -.2], [.7, -.9], [.9, .1], [-.7, -1.0]].map(([x, y], i) =>
        ({ at: 950 + i * 110, fx: 'wbx', tex: 'wbp_shards', attach: 'targetHead', off: [-.2 + x, -.3 + y], to: 'targetHead', toOff: [-.2, -.3], move: 650, ease: 'inCubic', size: .55, s0: 1, s1: .2, rot: i * 70, dur: 680, fin: .2, fout: .2, prio: 'particles' })),
      // 1700–2300 thần phủ khổng lồ xoay rồi bổ xuống tinh cầu
      { at: 1700, fx: 'wbx', tex: 'wbp_axe', attach: 'targetHead', off: [-.85, -.35], size: 1.15, s0: .5, s1: 1, rot: 0, spin: 540, dur: 420, fin: .35, fout: 0, prio: 'projectile' },
      { at: 2120, fx: 'wbx', tex: 'wbp_axe', attach: 'targetHead', off: [-.85, -.35], to: 'targetHead', toOff: [-.35, -.3], move: 180, ease: 'in', size: 1.15, rot: 226, rot1: 300, rEase: 'in', rDur: 180, dur: 230, fin: 0, fout: .25, prio: 'projectile' },
      // 2300–2600 tinh cầu vỡ tung: đường năng lượng chia cắt thiên địa + vụ nổ tinh không + sóng thần lực (onHit)
      { at: 2300, fx: 'wbsplit', attach: 'targetHead', off: [-.2, -.3], ang: 78, len: 1.3, w: .1, dur: 480, alpha: .8, color: GD, core: '#FFFFFF' },
      { at: 2300, fx: 'wbx', tex: 'wbp_explosion', attach: 'targetHead', off: [-.15, -.2], size: 1.5, s0: .3, s1: 1.15, dur: 520, fin: .04, fout: .6, alpha: .85, prio: 'flash' },
      { at: 2320, fx: 'wbx', tex: 'wbp_shockwave', attach: 'targetGround', off: [0, -.04], size: 1.9, s0: .35, s1: 2.2, dur: 560, fin: .05, fout: .6, prio: 'shockwave' },
      { at: 2420, fx: 'wbx', tex: 'wbp_shockwave', attach: 'targetGround', off: [0, -.04], size: 1.9, s0: .3, s1: 2.8, dur: 520, fin: .05, fout: .7, alpha: .55, prio: 'shockwave' },
      { at: 2300, fx: 'rays', attach: 'targetHead', off: [-.15, -.25], count: 12, len: 1.2, dur: 520, alpha: .7, colors: [GW, GD, GB] },
      { at: 2300, fx: 'flash', attach: 'targetCenter', r: 1.1, dur: 240, alpha: .3, color: GW },
      ...hit(2330, 1.6, GCOL),
      // 2600–3600 mặt đất nứt vỡ, mảnh tinh tú và tinh vân tan dần
      { at: 2560, fx: 'wbx', tex: 'wbp_fracture', attach: 'targetGround', off: [0, -.02], size: 2.1, s0: .5, s1: 1, flat: .75, dur: 1040, fin: .06, fout: .5, blend: 'source-over', prio: 'ground' },
      { at: 2600, fx: 'wbx', tex: 'wbp_shards', attach: 'targetHead', off: [-.1, -.35], size: 1.4, s0: .9, s1: 1.2, dur: 950, drift: [.08, .5], fin: .12, fout: .55, prio: 'particles' },
      { at: 2650, fx: 'wbx', tex: 'wbp_shards', attach: 'targetHead', off: [.3, -.5], size: 1.0, s0: .9, s1: 1.2, rot: 40, dur: 900, drift: [-.05, .55], fin: .12, fout: .55, alpha: .8, prio: 'particles' },
    ] },
  });

  // boss (bên trái) đánh nhân vật (bên phải). Trả về null nếu không chạy được (asset chưa tải, không có sân đấu).
  window.playWorldBossSkill = function (bossId, kind, options) {
    const o = options || {}, id = 'wb_' + bossId;
    const host = document.getElementById('ar');
    if (!host || !V.has(id)) return null;
    if (!V.ready(id)) { V.preload(id); return null; }
    let hitDone = false;
    const impact = () => { if (hitDone) return; hitDone = true; try { if (o.onImpact) o.onImpact(); } catch (e) { console.warn('[VFX]', e); } };
    const p = V.play(id, kind === 'ultimate' ? 'ultimate' : 'normal', { host, speed: o.speed, onEvent(ev) { if (ev === 'impact') impact(); } });
    return p.then(ok => { if (ok === false) impact(); return ok; });
  };
})();
