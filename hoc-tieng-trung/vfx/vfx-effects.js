// =====================================================================
// Hiệu ứng dùng chung (primitive) cho VFX Engine. Mỗi primitive: function(inst, spec)
// spec lấy từ timeline của chiêu (vfx/skills-*.js). Đơn vị kích thước: bội số chiều cao
// nhân vật (casterH) hoặc boss (targetH) đang hiển thị thật, nên tự co giãn desktop / mobile.
// Primitive chưa cần cho Kiếm Tu (beam, lightning, orbit...) sẽ thêm khi làm nhân vật tương ứng.
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  const { Particles, Emit, Path, React, drawSprite, drawTrail, drawGlowDot, ease, fadeInOut, PRIO, clamp, lerp, rnd, D2R } = V;
  const R = V.registerPrimitive;

  // điểm neo + lệch (dx, dy tính theo casterH, hoặc targetH với neo target*)
  function at(inst, name, off) {
    const A = inst.A, p = A[name] || A.casterCenter, u = /^target/.test(name) ? A.targetH : A.casterH;
    return { x: p.x + (off ? off[0] * u : 0), y: p.y + (off ? off[1] * u : 0) };
  }
  const unit = (inst, s) => (s && s.unit === 'target' ? inst.A.targetH : inst.A.casterH);
  V.at = at;

  // ---------- glow / linh lực (texture glow, lighter) ----------
  R('glow', (inst, s) => {
    if (!inst.flags.glow) return;
    const p = at(inst, s.attach || 'casterHand', s.off), u = unit(inst, s);
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO[s.prio || 'charge'], draw(ctx, k) {
      const sc = lerp(s.s0, s.s1, ease(s.ease || 'outCubic', k)) * u * inst.Q.glow;
      const a = (s.alpha || 1) * fadeInOut(k, s.fin == null ? .25 : s.fin, s.fout == null ? .4 : s.fout);
      drawSprite(ctx, s.tex, p.x, p.y, { size: sc, alpha: a, blend: s.blend || 'lighter', rot: (s.spin || 0) * k, flat: s.flat });
    } });
  });

  // ---------- hạt tụ về tâm ----------
  R('gather', (inst, s) => {
    const p = at(inst, s.attach || 'casterHand', s.off), u = unit(inst, s);
    Emit.gather({ x: p.x, y: p.y, r: s.r * u, count: s.count, life: s.life, colors: s.colors, kind: s.kind || 'dot', stagger: s.stagger || 0, flat: s.flat });
  });

  // ---------- nổ hạt ----------
  R('burst', (inst, s) => {
    if (!inst.flags.impact && s.impact) return;
    const p = at(inst, s.attach || 'targetCenter', s.off), u = unit(inst, s);
    Emit.burst({ x: p.x, y: p.y, count: s.count, kinds: s.kinds || ['streak', 'dot', 'shard'], colors: s.colors, speed: [s.speed[0] * u, s.speed[1] * u], life: s.life || [250, 500], dir: s.dir === 'attack' ? inst.A.attackDir : s.dir, cone: s.cone || Math.PI, size: (s.size || 1) * clamp(u / 140, .7, 1.4), drag: s.drag, g: (s.g || 0) * u, jitter: (s.jitter || 0) * u });
  });

  // ---------- phản ứng nhân vật / boss ----------
  R('react', (inst, s) => {
    const A = inst.A, el = s.who === 'target' ? A.targetEl : s.who === 'arena' ? V.host : A.casterEl, sp = inst.speed; // arena: rung cả sân đấu
    if (s.type === 'recoilCast') { // lùi nhẹ (2–4% bề rộng sprite) rồi vung tới trước, về vị trí cũ
      const w = A.caster.w * (s.amp || .035) * (A.face || 1);
      React.play(el, [{ transform: 'translateX(0)' }, { transform: `translateX(${w}px)`, offset: s.split || .3, easing: 'ease-in' }, { transform: `translateX(${-w * 2.2}px) scale(1.04)`, offset: (s.split || .3) + .2 }, { transform: 'translateX(0)' }], { duration: s.dur / sp, easing: 'ease-out' });
    } else if (s.type === 'pulse') React.pulse(el, s.dur, sp);
    else if (s.type === 'cast') React.cast(el, A.caster.w * (s.amp || .04) * (A.face || 1), s.dur, sp);
    else if (s.type === 'push') { // bị đánh bật theo hướng đòn rồi về chỗ cũ
      const w = -A.target.w * (s.amp || .06) * (A.face || 1);
      React.play(el, [{ transform: 'translateX(0)' }, { transform: `translateX(${w}px)`, offset: .25, easing: 'ease-out' }, { transform: 'translateX(0)', easing: 'ease-in-out' }], { duration: s.dur / sp });
    }
    else if (s.type === 'tint') { // nhấp nháy màu (vd đỏ khi trúng đòn)
      const f = s.filter || 'brightness(1.25) sepia(1) saturate(6) hue-rotate(-50deg)';
      React.play(el, [{ filter: 'none' }, { filter: f, offset: .15 }, { filter: 'none', offset: .45 }, { filter: f, offset: .6 }, { filter: 'none' }], { duration: s.dur / sp, composite: 'replace' });
    }
    else if (s.type === 'filter') { // nhuộm / ngưng đọng tạm thời (chỉ hình ảnh)
      const f = s.filter || 'grayscale(.7) brightness(1.15)';
      React.play(el, [{ filter: 'none' }, { filter: f, offset: .12 }, { filter: f, offset: .85 }, { filter: 'none' }], { duration: s.dur / sp, composite: 'replace' });
    }
    else if (s.type === 'hit') { if (inst.flags.impact || s.always) React.hit(el, (s.amp || 4) * inst.Q.shake, s.dur, sp, s.who === 'arena'); }
  });

  // ---------- kiếm khí bay (slash projectile) + trail + vệt sáng dọc đường ----------
  R('slash', (inst, s) => {
    const a = at(inst, s.from || 'casterFront', s.fromOff), b = at(inst, s.to || 'targetCenter', s.toOff), u = inst.A.casterH;
    const P = { a, b }, o = {}, prev = { x: a.x, y: a.y };
    // vệt sáng ngắn dọc đường bay (spawn sẵn với delay, không tạo object trong lúc vẽ)
    const n = s.streaks || 0;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / (n + 1), dl = s.dur * ease(s.ease || 'in', k) * .9;
      const px = lerp(a.x, b.x, k), py = lerp(a.y, b.y, k) + rnd(-.25, .25) * u;
      Particles.spawn({ x: px, y: py, vx: Math.cos(inst.A.attackDir) * u * 2.2, vy: Math.sin(inst.A.attackDir) * u * 2.2, life: rnd(160, 240), kind: 'streak', color: (s.streakColors || ['#29C9F5', '#F1F9FF'])[i % 2], s0: 1.6, s1: .4, a0: .9, a1: 0, drag: .08, len: u * .18, delay: dl });
    }
    V.add(inst, { t0: s.at, dur: s.dur + (s.fade || 120), prio: PRIO.slash, draw(ctx, _k, lt) {
      const k = clamp(lt / s.dur, 0, 1), fade = lt > s.dur ? 1 - (lt - s.dur) / (s.fade || 120) : 1;
      Path.point(P, ease(s.ease || 'in', k), o);
      const size = lerp(s.s0, s.s1, ease('outCubic', k)) * u * (lt > s.dur ? 1 + (1 - fade) * .35 : 1);
      const dir = Math.atan2(b.y - a.y, b.x - a.x);
      const spd = Math.hypot(o.x - prev.x, o.y - prev.y); prev.x = o.x; prev.y = o.y;
      // trail nằm phía sau kiếm khí (bên phải khi bay sang trái)
      if (inst.flags.trails && s.trail && fade > 0) {
        const len = size * (.7 + Math.min(1.4, spd / (u * .05)) * .5) * (s.trailLen || 1);
        drawTrail(ctx, s.trail, o.x - Math.cos(dir) * size * .18, o.y - Math.sin(dir) * size * .18, dir, len, s.trailW || .9, .85 * fade * Math.min(1, k * 4));
      }
      if (inst.flags.glow) drawGlowDot(ctx, s.glowColor || '#29C9F5', o.x, o.y, size * .5, (s.glowAlpha || .35) * fade);
      drawSprite(ctx, s.tex, o.x, o.y, { size, dir: s.noDir ? null : dir, rot: (s.spin || 0) * lt / 1000, alpha: fade * Math.min(1, .35 + k * 3), blend: s.blend });
    } });
  });

  // ---------- vụ nổ (impact texture) ----------
  R('impact', (inst, s) => {
    if (!inst.flags.impact) return;
    const p = at(inst, s.attach || 'targetCenter', s.off), u = unit(inst, Object.assign({ unit: 'target' }, s)), cap = inst.A.H * (s.cap || .95);
    const rot0 = rnd(-.4, .4);
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.impact, draw(ctx, k) {
      const size = Math.min(cap, lerp(s.s0, s.s1, ease('outExpo', k)) * u);
      const a = fadeInOut(k, .06, s.fout || .55);
      if (inst.flags.glow && s.core !== false) drawSprite(ctx, s.glow || s.tex, p.x, p.y, { size: size * .8, alpha: a * (s.coreAlpha == null ? .5 : s.coreAlpha), blend: 'lighter' });
      drawSprite(ctx, s.tex, p.x, p.y, { size, alpha: a, rot: rot0 + k * (s.spin || .25), blend: s.blend });
    } });
  });

  // ---------- sóng xung kích ----------
  R('shockwave', (inst, s) => {
    if (!inst.flags.impact || (s.extra && !inst.Q.extraShock)) return;
    const p = at(inst, s.attach || 'targetCenter', s.off), u = unit(inst, Object.assign({ unit: 'target' }, s)), cap = inst.A.W * (s.cap || .7);
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.shockwave, draw(ctx, k) {
      const size = Math.min(cap, lerp(s.s0, s.s1, ease('outCubic', k)) * u);
      drawSprite(ctx, s.tex, p.x, p.y, { size, alpha: (s.alpha || 1) * fadeInOut(k, .08, .7), blend: 'lighter', flat: s.flat });
    } });
  });

  // ---------- chớp sáng cục bộ quanh boss (không flash toàn màn hình) ----------
  R('flash', (inst, s) => {
    if (!inst.flags.impact || !inst.flags.glow) return;
    const p = at(inst, s.attach || 'targetCenter', s.off), u = unit(inst, Object.assign({ unit: 'target' }, s));
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.flash, draw(ctx, k) {
      drawGlowDot(ctx, s.color || '#F1F9FF', p.x, p.y, (s.r || 1) * u * (.7 + k * .5), (s.alpha || .6) * (1 - k) * (1 - k));
    } });
  });

  // ---------- pháp trận dưới chân (xoay, phối cảnh mặt đất) ----------
  R('magicCircle', (inst, s) => {
    if (!inst.flags.formation) return;
    const p = at(inst, s.attach || 'casterGround', s.off), u = inst.A.casterH;
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.ground, draw(ctx, k, lt) {
      const tin = clamp(lt / s.in, 0, 1), tout = clamp((lt - (s.dur - s.out)) / s.out, 0, 1);
      const sc = (lerp(.1, 1, ease('outBack', tin)) * (1 - ease('in', tout) * .6)) * s.size * u;
      const a = Math.min(1, tin * 1.6) * (1 - tout) * (s.alpha || 1);
      const rot = (s.spin || 40) * D2R * lt / 1000;
      drawSprite(ctx, s.tex, p.x, p.y, { size: sc, alpha: a, rot, flat: s.flat || .34, blend: 'lighter' });
      if (inst.flags.glow && s.glow) drawSprite(ctx, s.glow, p.x, p.y - u * .02, { size: sc * .55, alpha: a * (.55 + .2 * Math.sin(lt / 70)), blend: 'lighter', flat: .6 });
    } });
  });

  // ---------- triệu hồi + phóng loạt vật thể (dùng 1 texture cho N linh kiếm) ----------
  // s: tex, trail, hitTex, count ('quality' = theo chất lượng), summonAt, stagger, launchAt, interval, travel[min,max], size (×casterH)
  R('volley', (inst, s) => {
    const A = inst.A, u = A.casterH, uT = A.targetH;
    const N = s.count === 'quality' ? Math.max(3, Math.round(inst.Q.swords * (s.countScale || 1))) : s.count;
    const c = at(inst, s.center || 'casterCenter', s.centerOff || [-.25, -.12]);
    const items = [];
    const interval = Math.min(s.interval[1], Math.max(s.interval[0], (s.launchWindow || 560) / N));
    const stagger = Math.min(s.stagger, 380 / N); // nhiều kiếm (chất lượng cao) thì xuất hiện dày hơn để kịp trước lúc phóng
    // thứ tự phóng xen kẽ hai đầu đội hình: 0, N-1, 1, N-2, ...
    const slot = []; for (let k = 0, lo = 0, hi = N - 1; lo <= hi; k++) slot[k % 2 ? hi-- : lo++] = k;
    // đội hình bán nguyệt phía trên-trước nhân vật, kẹp trong sân đấu
    for (let i = 0; i < N; i++) {
      const f = N === 1 ? .5 : i / (N - 1), ang = lerp(s.arc[0], s.arc[1], f) * D2R;
      const depth = rnd(.8, 1.1);
      const hx = clamp(c.x + Math.cos(ang) * s.rx * u * (.85 + .15 * depth), A.W * .3, A.W * .985), hy = clamp(c.y + Math.sin(ang) * s.ry * u, A.H * .07, A.H * .82);
      const dst = s.to ? at(inst, s.to, s.toOff) : null, sp = s.spread == null ? 1 : s.spread; // s.to: bay tới điểm hợp nhất thay vì boss
      const tgt = dst ? { x: dst.x + rnd(-.08, .08) * u * sp, y: dst.y + rnd(-.08, .08) * u * sp } : { x: A.targetCenter.x + rnd(-.16, .16) * A.target.w * sp, y: A.targetCenter.y + rnd(-.22, .22) * uT * sp };
      const kind = i % 3; // 0: vòng cao, 1: thẳng, 2: vòng thấp
      const order = slot[i];
      items.push({ i, hx, hy, depth, tgt, kind, tA: s.summonAt + i * stagger, tL: s.launchAt + order * interval, trav: rnd(s.travel[0], s.travel[1]), ph: rnd(0, 6.28), hit: false, P: null, o: {}, prevDir: 0 });
    }
    inst.volley = items;
    let lastHit = -1e9, hitN = 0;
    const end = s.launchAt + N * interval + s.travel[1] + 60;
    // hiệu ứng vẽ toàn bộ loạt kiếm (1 effect, không tạo effect riêng mỗi kiếm)
    V.add(inst, { t0: s.summonAt, dur: end - s.summonAt + 10, prio: PRIO.projectile, draw(ctx, _k, lt) {
      const T = inst.t;
      for (const it of items) {
        if (T < it.tA) continue;
        const size = s.size * u * it.depth;
        let x, y, dir, a = 1;
        if (T < it.tL) { // xuất hiện + lơ lửng, mũi kiếm chĩa về boss
          const ka = clamp((T - it.tA) / 160, 0, 1);
          x = it.hx; y = it.hy + Math.sin(T / 160 + it.ph) * u * .02;
          dir = Math.atan2(it.tgt.y - y, it.tgt.x - x);
          const sc = lerp(.2, 1, ease('outBack', ka)); a = ka * (.75 + .25 * it.depth);
          if (inst.flags.glow && ka < 1) drawGlowDot(ctx, s.glowColor || '#29C9F5', x, y, size * .55 * (1 - ka * .5), .55 * (1 - ka));
          drawSprite(ctx, s.tex, x, y, { size: size * sc, dir, alpha: a });
          it.lx = x; it.ly = y;
        } else if (!it.hit) { // bay theo Bezier, hướng theo vận tốc
          if (!it.P) {
            const ax = it.lx || it.hx, ay = it.ly || it.hy, mx = (ax + it.tgt.x) / 2;
            const cy = it.kind === 0 ? Math.min(ay, it.tgt.y) - u * rnd(.35, .6) : it.kind === 2 ? Math.max(ay, it.tgt.y) + u * rnd(.25, .45) : (ay + it.tgt.y) / 2 + rnd(-.05, .05) * u;
            it.P = { a: { x: ax, y: ay }, c: { x: mx + rnd(-.1, .1) * u, y: clamp(cy, A.H * .02, A.H * .98) }, b: it.tgt };
          }
          const k = clamp((T - it.tL) / it.trav, 0, 1), ke = ease('in', k);
          Path.point(it.P, ke, it.o); x = it.o.x; y = it.o.y; dir = it.o.dir;
          if (inst.flags.trails && s.trail) {
            const tl = size * (.9 + 1.3 * ke);
            const tx = x - Math.cos(dir) * size * .42, ty = y - Math.sin(dir) * size * .42;
            drawTrail(ctx, s.trail, tx, ty, dir, tl, .55 * it.depth, .8 * (1 - k * .3));
            if (inst.Q.secondaryTrails) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5; ctx.strokeStyle = s.lineColor || '#F1F9FF'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - Math.cos(dir) * tl * .8, ty - Math.sin(dir) * tl * .8); ctx.stroke(); ctx.restore(); }
          }
          drawSprite(ctx, s.tex, x, y, { size: size * (s.shrink ? 1 - ke * s.shrink : 1), dir, rot: (s.spin || 0) * (T - it.tL) / 1000, alpha: 1 });
          if (k >= 1) { // chạm boss: impact nhỏ + 3–5 tia lửa; gom impact quá gần nhau
            it.hit = true; hitN++;
            if (inst.flags.impact && !s.noHit) {
              if (T - lastHit > (s.merge || 55)) { lastHit = T; V.prims.impact(inst, { at: T, dur: 170, s0: .18, s1: s.hitSize || .42, tex: s.hitTex, glow: s.hitGlow, attach: 'targetCenter', off: [(it.tgt.x - A.targetCenter.x) / uT, (it.tgt.y - A.targetCenter.y) / uT], core: false, fout: .6 }); }
              Emit.burst({ x: it.tgt.x, y: it.tgt.y, count: 3 + (it.i % 3), kinds: ['streak', 'dot', 'shard'], colors: s.colors || ['#F1F9FF', '#29C9F5', '#E6C16B'], speed: [u * 1.2, u * 2.6], life: [160, 300], dir: dir, cone: 1.1, size: clamp(u / 140, .7, 1.3) * .8 });
              if (hitN % 4 === 0) React.hit(A.targetEl, 2 * inst.Q.shake, 90, inst.speed);
            }
          }
        }
      }
    } });
  });

  // ---------- vật thể lớn: hiện ra, ngắm, lao tới (cự kiếm) ----------
  // s: tex, trail, appear [ms], hold, travel, size (×casterH), from anchor + off
  R('bigProjectile', (inst, s) => {
    const A = inst.A, u = A.casterH;
    const p0 = at(inst, s.from || 'casterHead', s.off), b = at(inst, s.to || 'targetCenter', s.toOff);
    const m = V.AssetManager.meta(s.tex), size = s.size * u;
    const tLaunch = s.at + s.appear + s.hold, o = {};
    const P = { a: p0, c: { x: (p0.x + b.x) / 2, y: Math.min(p0.y, b.y) - u * (s.arc || .12) }, b };
    V.add(inst, { t0: s.at, dur: s.appear + s.hold + s.travel + 90, prio: PRIO.projectile, draw(ctx, _k, lt) {
      const T = s.at + lt;
      let x, y, dir, a = 1, sc = 1;
      if (T < tLaunch) {
        const ka = clamp(lt / s.appear, 0, 1); sc = lerp(.55, 1, ease('outBack', ka)); a = ka;
        x = p0.x; y = p0.y - (1 - ka) * u * .15 + (s.bob ? Math.sin(lt / 140) * u * s.bob : 0); dir = Math.atan2(b.y - y, b.x - x) - (1 - ease('outCubic', ka)) * .5;
      } else {
        const k = clamp((T - tLaunch) / s.travel, 0, 1), e = ease(s.ease || 'inCubic', k); Path.point(P, e, o);
        x = o.x; y = o.y; dir = o.dir;
        if (s.wave) { // quỹ đạo uốn lượn (rồng, dây leo): lệch vuông góc theo sin, hướng theo vận tốc thật
          const w = Math.sin(e * Math.PI * (s.waves || 2)) * s.wave * u * (1 - e); // theo tiến độ đã ease: lệch ngang không vượt vận tốc chính lúc mới phóng x += -Math.sin(dir) * w; y += Math.cos(dir) * w;
          if (o.px != null && (x !== o.px || y !== o.py)) dir = Math.atan2(y - o.py, x - o.px); o.px = x; o.py = y;
        } if (k >= 1) a = Math.max(0, 1 - (T - tLaunch - s.travel) / 60);
        if (inst.flags.trails && s.trail) {
          const tail = size * .5;
          drawTrail(ctx, s.trail, x - Math.cos(dir) * tail, y - Math.sin(dir) * tail, dir, size * (1.2 + 1.6 * k) * (s.trailLen || 1), s.trailW || 1.25, .95 * a);
          drawTrail(ctx, s.trail, x - Math.cos(dir) * tail, y - Math.sin(dir) * tail + 3, dir + .04, size * (.9 + 1.2 * k), .7, .5 * a);
        }
      }
      // (x,y) = mũi kiếm; vẽ texture neo tại mũi
      if (inst.flags.glow) {
        drawSprite(ctx, s.glow, x - Math.cos(dir) * size * .45, y - Math.sin(dir) * size * .45, { size: size * .7 * sc, alpha: .3 * a, blend: 'lighter' });
        if (s.tipGlow !== false) drawGlowDot(ctx, s.tipColor || '#F1F9FF', x, y, size * .2 * sc, .9 * a); // che chỗ mũi cự kiếm bị cắt trong ảnh gốc
      }
      drawSprite(ctx, s.tex, x, y, s.pivot === 'center' ? { size: size * sc, dir, alpha: a } : { size: size * sc, dir, alpha: a, px: m.tip[0], py: m.tip[1] - .02 });
    } });
  });

  // ---------- cột (lửa / đá / băng) phun lên từ mặt đất: neo đáy, kéo cao dần, rung nhẹ ----------
  // s: tex, attach (mặc định targetGround), offs: [[dx (×targetW), trễ ms], ...], h (×targetH), dur
  R('pillar', (inst, s) => {
    if (!inst.flags.impact) return;
    const A = inst.A, g = at(inst, s.attach || 'targetGround', s.off), uT = A.targetH;
    (s.offs || [[0, 0]]).forEach(([dx, dl], j) => {
      const x = g.x + dx * A.target.w, h0 = s.h * uT * (j ? .78 : 1);
      V.add(inst, { t0: s.at + dl, dur: s.dur, prio: PRIO.impact, draw(ctx, k, lt) {
        const rise = ease('outBack', clamp(lt / (s.rise || 160), 0, 1)), a = (s.alpha || 1) * fadeInOut(k, .05, .45);
        const flick = 1 + Math.sin(lt / 33 + j * 2) * .04;
        drawSprite(ctx, s.tex, x, g.y, { h: Math.min(A.H * .98, h0) * rise * flick, px: .5, py: s.py || .97, alpha: a, blend: s.blend || 'lighter', sx: 1 + (1 - k) * .1 });
      } });
    });
  });

  // ---------- vật thể bay vòng quanh mục tiêu (rồng cuộn quanh boss, bão lá) ----------
  // s: tex, attach (targetCenter), rx (×bề rộng boss), ry (×targetH), turns, size (×casterH), dur, a0 (góc bắt đầu, độ)
  R('orbit', (inst, s) => {
    const A = inst.A, c = at(inst, s.attach || 'targetCenter', s.off), rx = (s.rx || .6) * A.target.w, ry = (s.ry || .25) * A.targetH, size = s.size * A.casterH;
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO[s.prio || 'projectile'], draw(ctx, k) {
      const ang = (s.a0 || 180) * D2R + (s.turns || 1) * Math.PI * 2 * ease(s.ease || 'inOut', k) * (s.ccw ? -1 : 1);
      const x = c.x + Math.cos(ang) * rx * (1 - k * (s.tighten || 0)), y = c.y + Math.sin(ang) * ry * (1 - k * (s.tighten || 0));
      const dir = Math.atan2(Math.cos(ang) * ry, -Math.sin(ang) * rx) + (s.ccw ? Math.PI : 0);
      const depth = .8 + .2 * Math.sin(ang); // phía trước to hơn, sau nhỏ hơn
      drawSprite(ctx, s.tex, x, y, { size: size * depth, dir, alpha: fadeInOut(k, .12, .3) * (s.alpha || 1), blend: s.blend });
    } });
  });

  // ---------- sét phân nhánh (procedural, không texture) ----------
  // Đường gãy khúc bằng midpoint displacement + nhánh con; vẽ lại hình mới mỗi `flicker` ms để chớp nháy.
  // s.mode: 'line' (from -> to, grow: lan dần theo thời gian), 'sky' (giáng từ trên xuống quanh mục tiêu),
  //         'radial' (toả ra từ tâm nổ). count, stagger (ms), life (ms), w (độ dày × targetH/100), color, core, branch (0..1)
  function boltPts(ax, ay, bx, by, disp, depth, out, br, brLen) {
    const pts = [[ax, ay], [bx, by]];
    let d = disp;
    for (let it = 0; it < depth; it++) {
      for (let i = pts.length - 1; i > 0; i--) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0) || 1;
        const off = rnd(-d, d);
        pts.splice(i, 0, [(x0 + x1) / 2 + (-(y1 - y0) / L) * off, (y0 + y1) / 2 + ((x1 - x0) / L) * off]);
      }
      d *= .55;
    }
    out.push({ pts, w: 1 });
    if (br > 0) for (let i = 2; i < pts.length - 2; i++) if (Math.random() < br / pts.length * 6) {
      const [x, y] = pts[i], [nx, ny] = pts[i + 1], dir = Math.atan2(ny - y, nx - x) + rnd(.45, .9) * (Math.random() < .5 ? -1 : 1);
      const len = brLen * rnd(.35, 1) * (1 - i / pts.length);
      const sub = []; boltPts(x, y, x + Math.cos(dir) * len, y + Math.sin(dir) * len, len * .22, Math.max(2, depth - 2), sub, 0, 0);
      sub.forEach(b => { b.w = .45; b.from = i / pts.length; out.push(b); });
    }
  }
  R('lightning', (inst, s) => {
    const A = inst.A, u = A.targetH, n = s.count || 1, life = s.life || 220, flick = s.flicker || 45;
    const col = s.color || '#C77DFF', core = s.core || '#FBF2FF', W = (s.w || 1) * clamp(u / 100, .7, 1.6);
    for (let j = 0; j < n; j++) {
      let a, b;
      if (s.mode === 'sky') {
        const g = at(inst, 'targetGround'), x = g.x + rnd(-1, 1) * (s.spread || .5) * A.target.w + (s.offs ? s.offs[j % s.offs.length] * A.target.w : 0);
        a = { x: x + rnd(-.15, .15) * u, y: Math.max(2, g.y - u * (s.top || 1.6)) }; b = { x, y: g.y - u * rnd(0, .25) };
      } else if (s.mode === 'radial') {
        const c = at(inst, s.attach || 'targetCenter', s.off), ang = (j / n) * Math.PI * 2 + rnd(-.4, .4), L = u * rnd(s.len ? s.len * .6 : .5, s.len || .9);
        a = c; b = { x: c.x + Math.cos(ang) * L, y: c.y + Math.sin(ang) * L * .7 };
      } else { a = at(inst, s.from || 'casterFront', s.fromOff); b = at(inst, s.to || 'targetCenter', s.toOff); }
      let bolts = [], last = -1e9;
      const D = Math.hypot(b.x - a.x, b.y - a.y);
      V.add(inst, { t0: s.at + j * (s.stagger || 0), dur: life, prio: PRIO[s.prio || 'flash'], draw(ctx, k, lt) {
        if (lt - last > flick) { last = lt; bolts = []; boltPts(a.x, a.y, b.x, b.y, D * (s.disp || .16), s.depth || 5, bolts, s.branch == null ? .5 : s.branch, D * (s.brLen || .35)); }
        const grow = s.grow ? ease(s.growEase || 'linear', lt / (s.grow * life)) : 1;
        const al = (s.alpha || 1) * fadeInOut(k, .04, .45) * rnd(.65, 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = ctx.lineCap = 'round';
        for (const pass of [[W * 5, col, .18], [W * 2.2, col, .55], [W * .8, core, .95]]) {
          ctx.lineWidth = pass[0]; ctx.strokeStyle = pass[1]; ctx.globalAlpha = al * pass[2];
          for (const bo of bolts) {
            if (bo.from != null && bo.from > grow) continue;
            const m = bo.from != null ? bo.pts.length : Math.max(2, Math.ceil(bo.pts.length * grow));
            ctx.lineWidth = pass[0] * bo.w; ctx.beginPath(); ctx.moveTo(bo.pts[0][0], bo.pts[0][1]);
            for (let i = 1; i < m; i++) ctx.lineTo(bo.pts[i][0], bo.pts[i][1]);
            ctx.stroke();
          }
        }
        if (s.endGlow !== false && inst.flags.glow) { const e = bolts[0] && bolts[0].pts[Math.max(1, Math.ceil(bolts[0].pts.length * grow)) - 1]; if (e) drawGlowDot(ctx, col, e[0], e[1], W * 9, al * .6); }
        ctx.restore();
      } });
    }
  });

  // ---------- cột sáng dọc (thánh quang / thiên lôi): procedural, lan từ trên xuống rồi tan ----------
  // s: attach (targetGround), w (× bề rộng boss), dur, rise (ms để chạm đất), color, core
  R('beam', (inst, s) => {
    const A = inst.A, g = at(inst, s.attach || 'targetGround', s.off), W0 = (s.w || .6) * A.target.w, col = s.color || '#FFD66B', core = s.core || '#FFFFFF';
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO[s.prio || 'impact'], draw(ctx, k, lt) {
      const reach = ease('outCubic', lt / (s.rise || 140)), top = 0, bot = lerp(top, g.y, reach);
      const a = (s.alpha || 1) * fadeInOut(k, .02, .5), w = W0 * (1 + Math.sin(lt / 28) * .05) * (k < .15 ? lerp(.4, 1.15, k / .15) : lerp(1.15, .5, (k - .15) / .85));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [ww, c, aa] of [[w * 1.6, col, .25], [w, col, .55], [w * .38, core, .95]]) {
        const gr = ctx.createLinearGradient(g.x - ww / 2, 0, g.x + ww / 2, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a * aa; ctx.fillStyle = gr; ctx.fillRect(g.x - ww / 2, top, ww, bot - top);
      }
      if (inst.flags.glow) drawGlowDot(ctx, col, g.x, bot, w * 1.1, a * .8);
      ctx.restore();
    } });
  });

  // ---------- tia sáng xuyên tâm (nổ thánh quang): tam giác nhọn toả ra, xoay nhẹ ----------
  // s: attach, count, len (× targetH), width (rad), dur, colors
  R('rays', (inst, s) => {
    if (!inst.flags.impact) return;
    const A = inst.A, c = at(inst, s.attach || 'targetCenter', s.off), u = A.targetH, n = s.count || 12, cols = s.colors || ['#FFF6D0'];
    const rays = Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2 + rnd(-.15, .15), L: rnd(.55, 1) * (s.len || 1) * u, w: (s.width || .07) * rnd(.6, 1.3), c: cols[i % cols.length] }));
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.flash, draw(ctx, k) {
      const grow = ease('outExpo', k), a = (s.alpha || 1) * fadeInOut(k, .03, .6), rot = k * (s.spin || .25);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const r of rays) {
        const ang = r.a + rot, L = r.L * grow, x1 = c.x + Math.cos(ang) * L, y1 = c.y + Math.sin(ang) * L * (s.flat || .8);
        const gr = ctx.createLinearGradient(c.x, c.y, x1, y1); gr.addColorStop(0, r.c); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr; ctx.globalAlpha = a;
        ctx.beginPath(); ctx.moveTo(c.x + Math.cos(ang - r.w) * u * .05, c.y + Math.sin(ang - r.w) * u * .05); ctx.lineTo(x1, y1);
        ctx.lineTo(c.x + Math.cos(ang + r.w) * u * .05, c.y + Math.sin(ang + r.w) * u * .05); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    } });
  });

  // ---------- bọt khí sủi lên rồi vỡ (vũng độc, đầm lầy) ----------
  // s: attach (targetGround), rx (× bề rộng boss), ry (× targetH), count, dur, size (× targetH), colors
  R('bubbles', (inst, s) => {
    if (!inst.flags.particles) return;
    const A = inst.A, g = at(inst, s.attach || 'targetGround', s.off), u = A.targetH, n = Math.round((s.count || 16) * (inst.Q.particles / 60)), cols = s.colors || ['#B8F03A'];
    const bs = Array.from({ length: n }, () => {
      const ang = rnd(0, Math.PI * 2), r = Math.sqrt(Math.random());
      return { x: g.x + Math.cos(ang) * r * (s.rx || .5) * A.target.w, y: g.y + Math.sin(ang) * r * (s.ry || .08) * u, t0: rnd(0, s.dur * .75), life: rnd(220, 420), r: rnd(.4, 1) * (s.size || .045) * u, rise: rnd(.05, .18) * u, c: cols[Math.floor(Math.random() * cols.length)] };
    });
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.particles, draw(ctx, _k, lt) {
      ctx.save(); ctx.lineWidth = Math.max(1, u * .006);
      for (const b of bs) {
        const t = (lt - b.t0) / b.life; if (t < 0 || t > 1) continue;
        const pop = t > .8 ? (t - .8) / .2 : 0, rr = b.r * (t < .8 ? ease('outCubic', t / .8) : 1 + pop * .8), y = b.y - b.rise * ease('outCubic', Math.min(1, t / .8));
        ctx.globalAlpha = (s.alpha || .9) * (1 - pop); ctx.strokeStyle = b.c; ctx.fillStyle = b.c;
        ctx.beginPath(); ctx.arc(b.x, y, rr, 0, Math.PI * 2); ctx.globalAlpha *= .25; ctx.fill(); ctx.globalAlpha = (s.alpha || .9) * (1 - pop); ctx.stroke();
        if (!pop) { ctx.globalAlpha *= .8; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(b.x - rr * .35, y - rr * .35, rr * .22, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    } });
  });

  // ---------- vật thể giáng từ trên xuống (kim chung, phật chưởng): lơ lửng -> rơi nhanh -> nằm yên -> tan ----------
  // s: tex, attach (targetGround), h (× targetH), py (neo đáy), lift (độ cao lơ lửng × targetH), appear, hover, fall, hold, out, s0 (tỉ lệ lúc lơ lửng)
  R('drop', (inst, s) => {
    const A = inst.A, g = at(inst, s.attach || 'targetGround', s.off), u = A.targetH, h = (s.h || 1.2) * u;
    const tF = (s.appear || 0) + (s.hover || 0), tL = tF + (s.fall || 150), dur = tL + (s.hold || 300) + (s.out || 250);
    V.add(inst, { t0: s.at, dur, prio: PRIO[s.prio || 'projectile'], draw(ctx, _k, lt) {
      let y, sc, a = 1;
      if (lt < tF) { const ka = clamp(lt / (s.appear || 1), 0, 1); a = ka; sc = s.s0 || .75; y = g.y - (s.lift || .6) * u + Math.sin(lt / 160) * u * .02; }
      else if (lt < tL) { const kf = ease('in', (lt - tF) / (tL - tF)); sc = lerp(s.s0 || .75, 1, kf); y = lerp(g.y - (s.lift || .6) * u, g.y, kf); }
      else { const kh = lt - tL; y = g.y; sc = 1 + Math.max(0, .06 - kh / 1500) * Math.sin(kh / 25); a = 1 - clamp((kh - (s.hold || 300)) / (s.out || 250), 0, 1); }
      if (inst.flags.glow && s.glow) drawSprite(ctx, s.glow, g.x, y - h * sc * .45, { size: h * sc * 1.1, alpha: a * .35, blend: 'lighter' });
      drawSprite(ctx, s.tex, g.x, y, { h: h * sc, px: .5, py: s.py || .97, alpha: a * (s.alpha || 1), blend: s.blend });
    } });
  });

  // ---------- dư ảnh của boss: vẽ lại ảnh boss lệch dần, mờ dần (chỉ hình ảnh) ----------
  // s: count, dx (× bề rộng boss mỗi bản), dur, alpha, filter (ctx.filter, trình duyệt không hỗ trợ thì bỏ qua)
  R('echo', (inst, s) => {
    const A = inst.A, el = A.targetEl && A.targetEl.querySelector('img'); if (!el || !V.host) return;
    const hr = V.host.getBoundingClientRect(), r = el.getBoundingClientRect(), nw = el.naturalWidth || r.width, nh = el.naturalHeight || r.height;
    const k = Math.min(r.width / nw, r.height / nh), w = nw * k, h = nh * k, y0 = r.top - hr.top + (r.height - h) / 2;
    let x0 = r.left - hr.left + (r.width - w) / 2; if (A.mirror) x0 = hr.width - x0 - w; // PvP: canvas bị lật ngang
    const n = s.count || 3;
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.energy, draw(ctx, kk) {
      const a = (s.alpha || .35) * fadeInOut(kk, .1, .5);
      ctx.save(); ctx.globalCompositeOperation = s.blend || 'lighter'; if (s.filter) ctx.filter = s.filter;
      for (let i = 1; i <= n; i++) {
        const off = (s.dx || .12) * A.target.w * i * ease('outCubic', kk) * (s.dir || 1);
        ctx.globalAlpha = a * (1 - (i - 1) / n); ctx.drawImage(el, x0 + off, y0, w, h);
      }
      ctx.restore();
    } });
  });

  // ---------- kim đồng hồ quay tăng tốc ----------
  // s: attach, off, unit, len (×unit), dur, turns (tổng vòng kim phút), color
  R('clockHands', (inst, s) => {
    const c = at(inst, s.attach || 'targetCenter', s.off), u = unit(inst, s), L = (s.len || .4) * u, col = s.color || '#FFE7A3';
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.energy, draw(ctx, k) {
      const e = ease('inCubic', k) * (s.turns || 6), a = (s.alpha || 1) * fadeInOut(k, .1, .2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = col;
      for (const [ang, len, wd] of [[e * Math.PI * 2 - Math.PI / 2, L, .035], [e * Math.PI * 2 / 12 - Math.PI / 2, L * .62, .05]]) {
        for (const [ww, aa] of [[3, .3], [1, 1]]) { ctx.globalAlpha = a * aa; ctx.lineWidth = u * wd * ww * .5; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(ang) * len, c.y + Math.sin(ang) * len); ctx.stroke(); }
      }
      if (inst.flags.glow) drawGlowDot(ctx, col, c.x, c.y, u * .08, a);
      ctx.restore();
    } });
  });

  // ---------- cự chùy: hiện trên mục tiêu, nâng lên, xoay lấy đà, giáng xuống (xoay quanh cán) ----------
  // manifest: tail = đuôi cán (trục xoay), tip = tâm đầu búa, nativeDeg = hướng cán -> đầu.
  // s: tex, size (cạnh dài × targetH), hit (điểm đầu búa chạm, mặc định targetHead), hitOff, endDeg (hướng đầu búa lúc chạm),
  //    raiseDeg (lúc lơ lửng), windDeg (lấy đà), appear, hover, wind, strike, hold, out, lift (× targetH)
  R('slam', (inst, s) => {
    const A = inst.A, u = A.targetH, m = V.AssetManager.meta(s.tex), size = (s.size || 1.2) * u;
    const L = size * Math.hypot((m.tip[0] - m.tail[0]) * m.w, (m.tip[1] - m.tail[1]) * m.h) / Math.max(m.w, m.h);
    const hit = at(inst, s.hit || 'targetHead', s.hitOff), eD = (s.endDeg == null ? 160 : s.endDeg) * D2R;
    const piv = { x: hit.x - Math.cos(eD) * L, y: hit.y - Math.sin(eD) * L };
    const t1 = s.appear || 200, t2 = t1 + (s.hover || 200), t3 = t2 + (s.wind || 300), t4 = t3 + (s.strike || 120), dur = t4 + (s.hold || 200) + (s.out || 200);
    const rD = (s.raiseDeg == null ? -80 : s.raiseDeg) * D2R, wD = (s.windDeg == null ? -10 : s.windDeg) * D2R;
    V.add(inst, { t0: s.at, dur, prio: PRIO[s.prio || 'projectile'], draw(ctx, _k, lt) {
      let dir, lift, a = 1, sc = 1;
      if (lt < t2) { const ka = clamp(lt / t1, 0, 1); a = ka; sc = lerp(.6, 1, ease('outBack', ka)); dir = rD + Math.sin(lt / 140) * .04; lift = 1; }
      else if (lt < t3) { const kw = ease('inOut', (lt - t2) / (t3 - t2)); dir = lerp(rD, wD, kw); lift = 1 + .15 * kw; }
      else if (lt < t4) { const ks = ease('inCubic', (lt - t3) / (t4 - t3)); dir = lerp(wD, eD + (eD < wD ? 0 : 0), ks); if (eD < wD) dir = lerp(wD, eD, ks); lift = lerp(1.15, 0, ks); }
      else { const kh = lt - t4; dir = eD + Math.max(0, .05 - kh / 3000) * Math.sin(kh / 22); lift = 0; a = 1 - clamp((kh - (s.hold || 200)) / (s.out || 200), 0, 1); }
      const px = piv.x, py = piv.y - lift * (s.lift || .25) * u;
      if (lt >= t3 && lt < t4 && inst.flags.trails) { // vệt quét của đầu búa
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = s.sweepColor || '#FFB347'; ctx.lineCap = 'round';
        const d0 = wD, d1 = dir; ctx.globalAlpha = .35; ctx.lineWidth = size * .1;
        ctx.beginPath(); ctx.arc(px, py, L, Math.min(d0, d1), Math.max(d0, d1)); ctx.stroke(); ctx.restore();
      }
      if (inst.flags.glow && s.glow) drawSprite(ctx, s.glow, px + Math.cos(dir) * L, py + Math.sin(dir) * L, { size: size * .6 * sc, alpha: a * .4, blend: 'lighter' });
      drawSprite(ctx, s.tex, px, py, { size: size * sc, dir, alpha: a, px: m.tail[0], py: m.tail[1] });
    } });
  });

  // ---------- các trận bàn quanh mục tiêu nối bằng đường linh lực ----------
  // s: tex (trận bàn nhỏ), count, rx (× bề rộng boss), ry (× targetH), size (× targetH), dur, link (ms nối dây), color, center (nối vào tâm)
  R('links', (inst, s) => {
    const A = inst.A, c = at(inst, s.attach || 'targetCenter', s.off), u = A.targetH, n = s.count || 6, col = s.color || '#8FB8FF';
    const nodes = Array.from({ length: n }, (_, i) => { const a = (s.a0 || -90) * D2R + i / n * Math.PI * 2; return { x: c.x + Math.cos(a) * (s.rx || .8) * A.target.w, y: c.y + Math.sin(a) * (s.ry || .45) * u }; });
    V.add(inst, { t0: s.at, dur: s.dur, prio: PRIO.energy, draw(ctx, k, lt) {
      const a = (s.alpha || 1) * fadeInOut(k, .08, .2), per = (s.stagger || 60);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = col;
      const lk = clamp((lt - n * per) / (s.link || 300), 0, 1);
      if (lk > 0) for (const [w, aa] of [[u * .03, .3], [u * .01, .95]]) {
        ctx.lineWidth = w; ctx.globalAlpha = a * aa * (.85 + .15 * Math.sin(lt / 40));
        for (let i = 0; i < n; i++) {
          const p = nodes[i], q = nodes[(i + 1) % n], r = nodes[(i + 2) % n];
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(lerp(p.x, q.x, lk), lerp(p.y, q.y, lk)); ctx.stroke();
          if (s.star) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(lerp(p.x, r.x, lk), lerp(p.y, r.y, lk)); ctx.stroke(); }
          if (s.center) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(lerp(p.x, c.x, lk), lerp(p.y, c.y, lk)); ctx.stroke(); }
        }
      }
      ctx.restore();
      nodes.forEach((p, i) => {
        const ka = clamp((lt - i * per) / 180, 0, 1); if (ka <= 0) return;
        drawSprite(ctx, s.tex, p.x, p.y, { size: (s.size || .3) * u * ease('outBack', ka), alpha: a * ka, rot: lt / 1000 * (s.spin || 2) * (i % 2 ? -1 : 1), flat: s.flat || .5, blend: 'lighter' });
      });
    } });
  });
})();
