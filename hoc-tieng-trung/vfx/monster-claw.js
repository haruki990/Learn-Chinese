// =====================================================================
// YÊU THÚ TRẢO KÍCH 妖兽爪击: đòn tấn công chung của mọi quái và boss (khi người chơi trả lời sai, quái phản công)
// - Chỉ là hình ảnh: sát thương vẫn do gAnswer / cpAnswer tính một lần như trước. Hiệu ứng chỉ dời số sát thương,
//   rung, nhấp nháy đỏ của nhân vật về đúng khung va chạm (380 ms).
// - Đảo vai: quái (bên trái) là người thi triển, nhân vật (bên phải) là mục tiêu (swap: true trong VFX Engine).
// - normal = quái thường; ultimate = boss (phòng boss online, quái vượt cấp): cùng texture, scale ×1.28, va chạm mạnh hơn.
// - 800 ms: tụ yêu khí (0–150) → trảo kích lao trái sang phải (150–280) → 3 vết cào hiện dần trên nhân vật (280–380)
//   → vết cào sâu + chớp + sóng xung kích + rung + số sát thương (380–500) → tan thành khói, tàn ảnh, mảnh linh lực (500–800).
// Asset: vfx/monster/*.webp (atlas 3×3 có alpha thật; tools/vfx/process_claw.py)
// API: playMonsterClawStrike(attacker, target, { boss, onImpact, speed }) → Promise | null
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  const { drawSprite, ease, fadeInOut, PRIO, clamp, lerp, D2R } = V;
  const MID = 'monster';

  V.AssetManager.register(MID, {
    mc_claw: { src: 'vfx/monster/claw_slash.webp', w: 400, h: 306, blend: 'lighter', cat: 'slash' },
    mc_arc: { src: 'vfx/monster/slash_arc.webp', w: 400, h: 245, blend: 'lighter', cat: 'slash' },
    mc_dark: { src: 'vfx/monster/dark_claw.webp', w: 400, h: 299, blend: 'source-over', cat: 'slash' },
    mc_deep: { src: 'vfx/monster/deep_claw_mark.webp', w: 400, h: 246, blend: 'source-over', cat: 'impact' },
    mc_flash: { src: 'vfx/monster/impact_flash.webp', w: 320, h: 211, blend: 'lighter', cat: 'impact' },
    mc_wave: { src: 'vfx/monster/shockwave.webp', w: 400, h: 263, blend: 'source-over', cat: 'shockwave' },
    mc_smoke: { src: 'vfx/monster/smoke_trail.webp', w: 400, h: 259, blend: 'source-over', cat: 'energy' },
    mc_shards: { src: 'vfx/monster/energy_shards.webp', w: 340, h: 216, blend: 'lighter', cat: 'impact' },
    mc_after: { src: 'vfx/monster/claw_afterimage.webp', w: 400, h: 284, blend: 'lighter', cat: 'trail' },
  });

  // ---------- texture điều khiển bằng vị trí / scale / xoay / độ mờ, có hiện dần (progressive reveal) ----------
  // s: tex, attach, off, to/toOff (bay từ attach tới to), move (ms bay, mặc định = dur), size (× unit), s0, s1, rot (độ),
  //    flipX, alpha, blend, fin, fout, dur, drift [dx, dy] (× unit, trôi dần), reveal (ms), sweep (độ, hướng quét hiện dần),
  //    prio, unit ('target' = chiều cao nhân vật bị đánh)
  V.registerPrimitive('mark', (inst, s) => {
    const A = inst.A, a = V.at(inst, s.attach || 'targetCenter', s.off), b = s.to ? V.at(inst, s.to, s.toOff) : a;
    const u = s.unit === 'caster' ? A.casterH : A.targetH, mv = s.move || s.dur;
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO[s.prio || 'slash'], draw(ctx, k, lt) {
      const km = ease(s.ease || 'outCubic', clamp(lt / mv, 0, 1));
      const x = lerp(a.x, b.x, km) + (s.drift ? s.drift[0] * u * k : 0), y = lerp(a.y, b.y, km) + (s.drift ? s.drift[1] * u * k : 0);
      const size = (s.size || 1) * u * lerp(s.s0 == null ? 1 : s.s0, s.s1 == null ? 1 : s.s1, ease(s.sEase || 'outCubic', k));
      const al = (s.alpha == null ? 1 : s.alpha) * fadeInOut(k, s.fin == null ? .1 : s.fin, s.fout == null ? .4 : s.fout);
      if (al <= .003) return;
      const o = { size, alpha: al, blend: s.blend, rot: (s.rot || 0) * D2R, flipX: s.flipX };
      if (!s.reveal) { drawSprite(ctx, s.tex, x, y, o); return; }
      // quét hiện dần theo hướng sweep: phần đã "xé" hiện ra, mép quét có vệt sáng mảnh
      const kr = ease('outQuad', clamp(lt / s.reveal, 0, 1)), sw = (s.sweep || 0) * D2R, R = size * .75;
      ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
      ctx.beginPath(); ctx.rect(-R, -R, 2 * R * kr, 2 * R); ctx.clip();
      ctx.rotate(-sw); drawSprite(ctx, s.tex, 0, 0, o);
      ctx.restore();
      if (kr < 1 && s.edge !== false) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(sw); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .7 * al * (1 - kr * .5);
        const ex = -R + 2 * R * kr, g = ctx.createLinearGradient(ex - R * .08, 0, ex + R * .02, 0);
        g.addColorStop(0, 'rgba(255,60,40,0)'); g.addColorStop(.8, 'rgba(255,210,190,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(ex - R * .08, -R * .35, R * .1, R * .7); ctx.restore();
      }
    } });
  });

  const RED = '#FF2A2A', HOT = '#FF8A5C', PALE = '#FFD6C8', INK = '#3A0B0B', CLAW = [RED, HOT, PALE, INK];
  // K: scale (boss 1.35), P: cường độ va chạm (rung, hạt)
  function timeline(K, P) {
    return [
      // 0–150 tụ yêu khí đỏ đen, quái lùi lại rồi lao nhẹ tới
      { at: 0, fx: 'react', who: 'caster', type: 'recoilCast', amp: .05, split: .5, dur: 300 },
      { at: 0, fx: 'gather', attach: 'casterFront', kind: 'dot', count: Math.round(10 * P), r: .45, life: 150, stagger: 3, colors: [RED, INK, HOT] },
      { at: 0, fx: 'mark', tex: 'mc_smoke', attach: 'casterFront', off: [-.05, 0], unit: 'caster', size: .55 * K, s0: .7, s1: 1, rot: 0, dur: 230, fin: .3, fout: .4, alpha: .7, blend: 'source-over', prio: 'charge' },
      { at: 40, fx: 'mark', tex: 'mc_dark', attach: 'casterFront', unit: 'caster', size: .45 * K, s0: .6, s1: 1, flipX: true, dur: 170, fin: .3, fout: .5, alpha: .8, blend: 'source-over', prio: 'charge' },
      // 150–280 trảo kích lớn lao trái sang phải + slash arc + tàn ảnh
      { at: 150, fx: 'mark', tex: 'mc_after', attach: 'casterFront', to: 'targetCenter', toOff: [-.35, 0], move: 140, size: 1.2 * K, s0: .8, s1: 1.1, flipX: true, dur: 190, fin: .05, fout: .5, alpha: .55, blend: 'lighter', ease: 'in', prio: 'trail' },
      { at: 165, fx: 'mark', tex: 'mc_claw', attach: 'casterFront', off: [.1, 0], to: 'targetCenter', toOff: [-.15, 0], move: 115, size: 1.3 * K, s0: .75, s1: 1.05, flipX: true, dur: 140, fin: .05, fout: .3, blend: 'lighter', ease: 'in' },
      { at: 190, fx: 'mark', tex: 'mc_arc', attach: 'targetCenter', off: [-.4, -.05], size: 1.35 * K, s0: .7, s1: 1.1, flipX: true, dur: 140, fin: .1, fout: .5, alpha: .9, blend: 'lighter' },
      // 280–380 ba vết cào sắc bén hiện dần trên nhân vật theo đường chéo (trên-trái xuống dưới-phải)
      { at: 280, fx: 'mark', tex: 'mc_claw', attach: 'targetCenter', size: 1.45 * K, s0: 1, s1: 1.04, flipX: true, dur: 230, reveal: 100, sweep: 40, fin: .02, fout: .45, blend: 'lighter' },
      // 380–500 vết cào sâu phủ vùng chiến đấu + chớp + sóng xung kích + rung + số sát thương
      { at: 380, event: 'impact' },
      { at: 370, fx: 'mark', tex: 'mc_deep', attach: 'targetCenter', size: 1.4 * K, s0: .96, s1: 1, flipX: true, dur: 330, reveal: 60, sweep: 40, edge: false, fin: .05, fout: .55, blend: 'source-over', prio: 'impact' },
      { at: 380, fx: 'flash', attach: 'targetCenter', r: .5 * K, dur: 120, alpha: .32 * P, color: PALE },
      { at: 380, fx: 'mark', tex: 'mc_flash', attach: 'targetCenter', size: .9 * K, s0: .5, s1: 1.2, dur: 170, fin: .05, fout: .6, blend: 'lighter', prio: 'flash' },
      { at: 390, fx: 'mark', tex: 'mc_wave', attach: 'targetGround', off: [0, -.12], size: 1.1 * K, s0: .55, s1: 1.15, dur: 300, fin: .08, fout: .6, alpha: .85, blend: 'source-over', prio: 'shockwave' },
      { at: 380, fx: 'react', who: 'target', type: 'push', amp: .05 * P, dur: 320 },
      { at: 380, fx: 'react', who: 'target', type: 'hit', amp: 6 * P, dur: 220 },
      { at: 380, fx: 'react', who: 'target', type: 'tint', dur: 360 },
      { at: 380, fx: 'react', who: 'arena', type: 'hit', amp: 2.5 * P, dur: 180 },
      { at: 380, fx: 'burst', impact: true, unit: 'target', count: Math.round(18 * P), kinds: ['shard', 'streak', 'dot', 'dot'], colors: CLAW, speed: [1.3, 3.4 * K], life: [260, 460], dir: 'attack', cone: 1.9, g: 1.2, drag: .04, jitter: .1, size: 1.1 },
      // 500–800 tan biến: khói đỏ đen, tàn ảnh, mảnh linh lực
      { at: 500, fx: 'mark', tex: 'mc_smoke', attach: 'targetCenter', off: [.05, -.05], size: 1.1 * K, s0: .85, s1: 1.2, flipX: true, dur: 300, drift: [.15, -.12], fin: .25, fout: .6, alpha: .75, blend: 'source-over', prio: 'energy' },
      { at: 500, fx: 'mark', tex: 'mc_after', attach: 'targetCenter', size: 1.4 * K, s0: 1, s1: 1.08, flipX: true, dur: 260, drift: [.12, 0], fin: .1, fout: .7, alpha: .5, blend: 'lighter', prio: 'trail' },
      { at: 520, fx: 'mark', tex: 'mc_shards', attach: 'targetCenter', size: .95 * K, s0: .7, s1: 1.4, flipX: true, dur: 260, drift: [.18, -.05], fin: .1, fout: .6, alpha: .9, blend: 'lighter', prio: 'particles' },
      { at: 520, fx: 'burst', impact: true, unit: 'target', count: Math.round(12 * P), kinds: ['shard', 'dot'], colors: [RED, HOT, INK], speed: [.6, 1.8], life: [220, 300], dir: 'attack', cone: 2.6, g: -.4, drag: .05, jitter: .2, size: .9 },
    ];
  }

  V.registerCharacter(MID, {
    group: MID, label: 'Yêu Thú (quái tấn công)', swap: true, monster: true,
    normal: { skillId: 'monster_claw', characterId: MID, skillName: 'Yêu Thú Trảo Kích', chineseName: '妖兽爪击', duration: 800, timeline: timeline(1, 1) },
    ultimate: { skillId: 'monster_claw_boss', characterId: MID, skillName: 'Yêu Thú Trảo Kích (Boss)', chineseName: '妖兽爪击', duration: 800, timeline: timeline(1.28, 1.4) },
  });

  // attacker / target: phần tử quái / nhân vật trong sân đấu (#ar-b / #ar-p); sân đấu là khung chứa của chúng.
  // options: { boss, dmg, onImpact(), speed }. Trả về null nếu không chạy được (asset chưa tải, không có sân đấu).
  window.playMonsterClawStrike = function (attacker, target, options) {
    const o = options || {};
    const host = (attacker && attacker.closest && attacker.closest('#ar')) || document.getElementById('ar');
    if (!host || !V.has(MID)) return null;
    if (!V.ready(MID)) { V.preload(MID); return null; }
    let hit = false;
    const impact = () => { if (hit) return; hit = true; try { if (o.onImpact) o.onImpact(); } catch (e) { console.warn('[VFX]', e); } };
    const p = V.play(MID, o.boss ? 'ultimate' : 'normal', { host, speed: o.speed, onEvent(ev) { if (ev === 'impact') impact(); } });
    return p.then(ok => { if (ok === false) impact(); return ok; });
  };
})();
