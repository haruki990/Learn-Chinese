// =====================================================================
// PET ENGINE: linh thú động bay quanh thẻ nhân vật (Canvas 2D, không thư viện ngoài)
// ---------------------------------------------------------------------
// Dùng lại từ VFX Engine (vfx-engine.js): AssetManager (nạp lười + cache + cảnh báo không làm hỏng game),
// glowTex / drawGlowDot (hạt glow vẽ sẵn), lerp / clamp / ease. Hạt của linh thú dùng 1 pool nhỏ riêng
// (tối đa 12) vì Particles của VFX gắn với canvas sân đấu và vòng lặp chiêu thức.
//
// Cấu trúc (theo spec Linh thú):
//   PetRegistry            PetFX.register(id, cfg)    cấu hình mỗi linh thú (atlas, lưới, hướng, chuyển động...)
//   PetAnimationManager    PetFX.scan / mount / 1 vòng rAF cho mọi linh thú đang hiện, tự dừng khi không còn
//   OrbitMotionController  motion[cfg.motionType]     vị trí 3D giả (x, z) theo thời gian + máy trạng thái ORBIT/REST
//   DirectionalSprite      pickKey / drawPet          chọn khung theo hướng bay thật, lật ngang có chủ đích, crossfade
//   DepthController        depth -> lớp sau/trước, scale, độ sáng
//   AmbientParticles       hạt linh khí + vệt bay
//
// Lớp hiển thị trong thẻ nhân vật (.stage): hào quang (0) -> nền thẻ (.frm) -> canvas SAU -> ảnh nhân vật
// -> canvas TRƯỚC. Ảnh nhân vật (chars/*_card.webp) có nền trong suốt nên linh thú bay được ra sau lưng nhân vật.
// Chỉ HIỂN THỊ: không đọc/ghi S, không đổi chỉ số, cửa hàng, save.
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  const { AssetManager, clamp, lerp, drawGlowDot, D2R, TAU } = V;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const sstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const angDiff = (a, b) => { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
  const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  // ---------------- PetRegistry ----------------
  const DEF = {
    motionType: 'serpentineFlight', orbitDuration: 8000, radiusX: .42, radiusY: .2, centerY: .58,
    petScale: .34, bobAmplitude: .03, bobFreq: 1, tiltMax: 6, serpent: .035,
    depthSorting: true, depth: { scale: [.8, 1.05], bright: [.82, 1], alpha: [.92, 1] },
    particlesEnabled: true, particleLimit: 10, particleColors: ['#6fd8ff', '#ffd76a', '#9ff0ff'], glowColor: '#5fe0ff',
    laps: [1, 2], restMs: 2000, restTheta: 25, crossfadeMs: 80, poseMs: 2200, glow: 1, bounce: null, shadow: null,
  };
  const REG = {};
  function register(id, cfg) {
    const c = Object.assign({}, DEF, cfg); c.id = id; c.depth = Object.assign({}, DEF.depth, cfg.depth || {});
    c.group = 'pet_' + id; c.texId = 'pet_' + id + '_atlas';
    if (c.atlas) AssetManager.register(c.group, { [c.texId]: { src: c.atlas, cat: 'pet' } });
    REG[id] = c;
  }

  // ---------------- OrbitMotionController ----------------
  // trả về vị trí trong hệ tọa độ quỹ đạo: x (-1..1 theo radiusX), z (-1 sau .. 1 trước), bob (-1..1)
  // th = góc quỹ đạo (rad), tăng dần; z = sin(th) nên nửa dưới quỹ đạo là phía trước nhân vật
  const motion = {
    flyingOrbit(p, cfg) { return { x: Math.cos(p.th), z: Math.sin(p.th), lat: 0 }; },
    // bay uốn lượn: lệch nhẹ vuông góc hướng bay theo nhịp, như rồng uốn thân
    serpentineFlight(p, cfg) {
      const s = Math.sin(p.th * 3 + p.t * .0011) * cfg.serpent * p.spd01;
      return { x: Math.cos(p.th) * (1 + s), z: Math.sin(p.th) * (1 + s), lat: s };
    },
    // đi tuần trên mặt đất quanh chân nhân vật (thú chạy: hổ, hồ ly...); nhún nhảy do place() lo (cfg.bounce)
    // bay bằng cánh (chim, phượng): lượn lên xuống theo nhịp vỗ cánh, hơi nhanh ở nửa trước như sà xuống
    wingFlight(p, cfg) { const g = Math.sin(p.th * 2 + p.t * .0007) * .05 * p.spd01; return { x: Math.cos(p.th), z: Math.sin(p.th), lat: g * .5, lift: g }; },
    groundPatrol(p, cfg) { return { x: Math.cos(p.th), z: Math.sin(p.th), lat: 0 }; },
  };
  // máy trạng thái: ORBIT (bay N vòng) -> REST (chậm dần, dừng cạnh nhân vật, nghỉ restMs) -> ORBIT
  function stepState(p, cfg, dt) {
    const w0 = TAU / cfg.orbitDuration; // rad/ms
    if (p.state === 'ORBIT') {
      p.w = Math.min(w0, p.w + w0 * dt / 700); // tăng tốc êm sau khi nghỉ
      if (p.th >= p.restAt - Math.PI * .55) p.state = 'SLOW';
    } else if (p.state === 'SLOW') { // giảm tốc theo quãng còn lại, dừng đúng restAt (không teleport)
      const left = p.restAt - p.th; p.w = Math.max(w0 * .04, w0 * sstep(left / (Math.PI * .55)));
      if (left <= .002) { p.th = p.restAt; p.w = 0; p.state = 'REST'; p.restT = 0; }
    } else if (p.state === 'REST') {
      p.restT += dt; p.w = 0;
      if (p.restT >= cfg.restMs) { p.state = 'ORBIT'; p.restAt = nextRest(p, cfg); }
    }
    p.th += p.w * dt;
  }
  function nextRest(p, cfg) {
    const laps = Math.round(rnd(cfg.laps[0], cfg.laps[1])), base = cfg.restTheta * D2R;
    let k = Math.ceil((p.th - base) / TAU); return base + (k + laps) * TAU;
  }

  // ---------------- DirectionalSprite ----------------
  // keys: [{ deg, f: [khung...], flip }] — deg là hướng bay trong mặt phẳng quỹ đạo nhìn từ trên xuống:
  // 0 = sang phải, 90 = về phía người xem (chính diện), 180 = sang trái, 270 = bay ra xa (sau lưng)
  function pickKey(cfg, deg, cur) {
    let best = -1, bd = 1e9;
    cfg.keys.forEach((k, i) => { const d = Math.abs(angDiff(deg, k.deg)); if (d < bd) { bd = d; best = i; } });
    if (cur >= 0 && best !== cur && Math.abs(angDiff(deg, cfg.keys[cur].deg)) - bd < 5) return cur; // trễ 5° chống nháy
    return best;
  }

  // ---------------- PetAnimationManager ----------------
  const live = new Set();
  let raf = 0, last = 0, hidden = false;
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) { const p = e.target._pet; if (p) p.visible = e.isIntersecting; } kick(); }) : null;

  function has(id) { return !!(REG[id] && REG[id].atlas); }
  // tìm mọi .pet-stage chưa gắn (heroCard gọi sau khi vẽ HTML)
  function scan(root) {
    (root || document).querySelectorAll('.pet-stage[data-pet]:not([data-pet-on])').forEach(mount);
  }
  function mount(stage) {
    const cfg = REG[stage.dataset.pet]; stage.dataset.petOn = '1';
    if (!cfg) return;
    const back = stage.querySelector('.pet-cv-b'), front = stage.querySelector('.pet-cv-f'), stat = stage.querySelector('.peti');
    if (!back || !front) return;
    if (reducedMotion() && !stage.dataset.petForce) { back.remove(); front.remove(); return; } // giữ ảnh tĩnh
    const p = {
      cfg, stage, back, front, stat, bx: back.getContext('2d'), fx: front.getContext('2d'),
      th: (cfg.restTheta + 200) * D2R, w: 0, t: 0, state: 'ORBIT', restAt: 0, restT: 0, spd01: 1,
      key: -1, prevKey: -1, fade: 1, pose: 0, poseT: 0, head: 180, lastPos: null, visible: true, ready: false,
      parts: [], trail: [], emitT: 0, off: document.createElement('canvas'), dbg: !!stage.dataset.petDebug, paused: false,
      opt: { anim: true, particles: cfg.particlesEnabled, depth: cfg.depthSorting, path: false, frame: null }, info: {},
    };
    p.restAt = nextRest(p, cfg); p.w = TAU / cfg.orbitDuration;
    for (let i = 0; i < cfg.particleLimit; i++) p.parts.push({ on: false });
    stage._pet = p; live.add(p); if (io) io.observe(stage);
    AssetManager.loadGroup(cfg.group).then(() => {
      if (!AssetManager.get(cfg.texId)) { back.remove(); front.remove(); live.delete(p); return; } // lỗi: giữ ảnh tĩnh
      p.ready = true; if (stat) stat.style.display = 'none'; kick();
    });
  }
  function unmount(p) { live.delete(p); if (io) try { io.unobserve(p.stage); } catch (e) {} p.stage._pet = null; }
  function kick() { if (!raf && !hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (!hidden) kick(); });

  function sizeCanvas(p) {
    const st = p.stage, W = st.clientWidth, H = st.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    const m = Math.round(W * .32), cw = W + m * 2, ch = H + m * 2;
    if (p.W === W && p.H === H && p.dpr === dpr) return;
    p.W = W; p.H = H; p.m = m; p.dpr = dpr;
    for (const cv of [p.back, p.front]) {
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
      cv.style.cssText = `position:absolute;left:${-m}px;top:${-m}px;width:${cw}px;height:${ch}px;pointer-events:none`;
    }
  }

  function frame(now) {
    raf = 0;
    let dt = last ? now - last : 16.7; last = now; dt = clamp(dt, 0, 50);
    let any = false;
    for (const p of live) {
      if (!p.stage.isConnected) { unmount(p); continue; } // đổi tab / vẽ lại giao diện: dọn
      if (!p.ready || !p.visible) continue;
      any = true;
      try { update(p, p.paused ? 0 : dt * (p.speed || 1)); draw(p); } catch (e) { AssetManager.warn('pet', 'lỗi vẽ linh thú: ' + e.message); unmount(p); }
    }
    if (any && !hidden) raf = requestAnimationFrame(frame);
  }

  function update(p, dt) {
    const cfg = p.cfg;
    p.t += dt;
    if (p.opt.anim) stepState(p, cfg, dt); else p.w = 0;
    const w0 = TAU / cfg.orbitDuration; p.spd01 = clamp(p.w / w0, 0, 1);
    const o = (motion[cfg.motionType] || motion.flyingOrbit)(p, cfg);
    p.pos = o;
    // hướng bay thật = sai phân vị trí (x, z); đứng yên thì quay dần về chính diện
    if (p.lastPos && p.spd01 > .08) {
      const dx = o.x - p.lastPos.x, dz = o.z - p.lastPos.z;
      if (dx * dx + dz * dz > 1e-9) {
        const d = Math.atan2(dz, dx) / D2R; // quỹ đạo là vòng tròn nhìn nghiêng: hướng thật theo (x, z)
        p.head += angDiff(d, p.head) * clamp(dt / 120, 0, 1);
      }
    } else if (p.state === 'REST' || p.spd01 <= .08) p.head += angDiff(100, p.head) * clamp(dt / 500, 0, 1);
    p.lastPos = { x: o.x, z: o.z };
    p.head = ((p.head % 360) + 360) % 360;
    // chọn khung theo hướng + crossfade ngắn khi đổi khung (kể cả lần lật ngang)
    const k = p.opt.frame != null ? -2 : pickKey(cfg, p.head, p.key);
    if (k !== p.key) { p.prevKey = p.key; p.prevPose = p.pose; p.key = k; p.fade = 0; }
    p.fade = Math.min(1, p.fade + dt / cfg.crossfadeMs);
    p.poseT += dt; if (p.poseT > cfg.poseMs) { p.poseT = 0; p.prevKey = p.key; p.prevPose = p.pose; p.pose ^= 1; p.fade = 0; p.poseFade = true; }
    // hạt
    stepParticles(p, dt);
  }

  // vị trí màn hình + thông số độ sâu cho trạng thái hiện tại
  function place(p) {
    const cfg = p.cfg, W = p.W, H = p.H, o = p.pos;
    const depth = (o.z + 1) / 2, dOn = p.opt.depth;
    const sc = dOn ? lerp(cfg.depth.scale[0], cfg.depth.scale[1], depth) : 1;
    const breath = 1 + .015 * Math.sin(p.t * TAU * .35 / 1000);
    // bay: nhấp nhô đều; chạy (bounce): bật nhảy theo bước chạy, đứng yên thì chỉ thở nhẹ
    const bob = cfg.bounce ? -Math.abs(Math.sin(p.t * Math.PI * cfg.bounce.freq / 1000)) * cfg.bounce.amp * H * p.spd01
      : Math.sin(p.t * TAU * cfg.bobFreq / 1000) * cfg.bobAmplitude * H;
    return {
      bob,
      x: p.m + W / 2 + o.x * cfg.radiusX * W,
      y: p.m + H * cfg.centerY + o.z * cfg.radiusY * H + bob - (o.lift || 0) * H,
      depth, front: !dOn || depth >= .5, sc: sc * breath,
      bright: dOn ? lerp(cfg.depth.bright[0], cfg.depth.bright[1], depth) : 1,
      alpha: dOn ? lerp(cfg.depth.alpha[0], cfg.depth.alpha[1], depth) : 1,
    };
  }

  function frameOf(p, key, pose) {
    const cfg = p.cfg;
    if (key === -2) return { f: p.opt.frame, flip: !!p.opt.flip }; // preview: khung cố định
    if (key < 0) return null;
    const K = cfg.keys[key]; return { f: K.f[pose % K.f.length], flip: !!K.flip };
  }

  // vẽ 1 khung atlas vào canvas phụ (tô tối khi ở phía sau), rồi đặt lên canvas chính
  function blitFrame(p, ctx, fr, P, alpha) {
    const cfg = p.cfg, img = AssetManager.get(cfg.texId); if (!img || !fr || alpha <= .01) return;
    const cw = cfg.cellW, ch = cfg.cellH, sx = (fr.f % cfg.cols) * cw, sy = Math.floor(fr.f / cfg.cols) * ch;
    const dw = p.W * cfg.petScale * cfg.cellFit * P.sc, dh = dw * ch / cw;
    // nghiêng theo hướng bay dọc màn hình, tối đa ±tiltMax; khung chính diện/sau lưng gần như không nghiêng
    const side = Math.abs(Math.cos(p.head * D2R)), vy = Math.sin(p.head * D2R) * p.spd01;
    const tilt = clamp(vy * cfg.tiltMax * side, -cfg.tiltMax, cfg.tiltMax) * D2R * (fr.flip ? 1 : -1) + p.pos.lat * .8;
    const off = p.off, ow = Math.ceil(dw * p.dpr), oh = Math.ceil(dh * p.dpr);
    if (off.width < ow || off.height < oh) { off.width = Math.max(off.width, ow); off.height = Math.max(off.height, oh); }
    const o = off.getContext('2d');
    o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, ow + 2, oh + 2); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1;
    o.drawImage(img, sx, sy, cw, ch, 0, 0, ow, oh);
    if (P.bright < .995) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = `rgba(14,18,40,${(1 - P.bright).toFixed(3)})`; o.fillRect(0, 0, ow, oh); }
    ctx.save(); ctx.globalAlpha = alpha * P.alpha; ctx.translate(P.x, P.y); ctx.rotate(tilt); if (fr.flip) ctx.scale(-1, 1);
    ctx.drawImage(off, 0, 0, ow, oh, -dw / 2, -dh / 2, dw, dh); ctx.restore();
  }

  function draw(p) {
    sizeCanvas(p);
    const cfg = p.cfg, P = place(p), dpr = p.dpr;
    for (const c of [p.bx, p.fx]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(dpr, 0, 0, dpr, 0, 0); }
    const ctx = P.front ? p.fx : p.bx;
    if (p.opt.path) drawPath(p);
    if (cfg.shadow) { // bóng đổ trên mặt đất, nhỏ lại khi bật nhảy
      const dw = p.W * cfg.petScale * cfg.cellFit * P.sc, lift = clamp(-P.bob / (p.H * .05), 0, 1);
      ctx.save(); ctx.globalAlpha = (.38 - .18 * lift) * P.alpha; ctx.fillStyle = '#0a0814';
      ctx.beginPath(); ctx.ellipse(P.x, P.y - P.bob + dw * cfg.shadow.y, dw * cfg.shadow.r * (1 - .2 * lift), dw * cfg.shadow.r * .22, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    // glow nhẹ sau lưng linh thú (long châu / linh khí), nhịp theo hơi thở
    const g = cfg.glow * (.22 + .12 * Math.sin(p.t * TAU * .6 / 1000)), R = p.W * cfg.petScale * .62 * P.sc;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawGlowDot(ctx, cfg.glowColor, P.x, P.y + R * .12, R, g * P.bright); ctx.restore();
    if (p.opt.particles) drawTrail(p, ctx, P);
    const cur = frameOf(p, p.key, p.pose), prv = frameOf(p, p.prevKey, p.poseFade ? p.prevPose : p.pose);
    // khung mới vẽ đậm, khung cũ phủ lên rồi mờ dần: không có lúc cả hai cùng trong suốt (tránh bóng mờ/bóng kép)
    blitFrame(p, ctx, cur, P, 1);
    if (p.fade < 1 && prv) blitFrame(p, ctx, prv, P, 1 - sstep(p.fade));
    if (p.fade >= 1) p.poseFade = false;
    if (p.opt.particles) drawParticles(p, ctx, P);
    p.info = { state: p.state, frame: cur ? (cur.flip ? '-' : '') + cur.f : '', head: Math.round(p.head), layer: P.front ? 'trước' : 'sau', depth: P.depth.toFixed(2), parts: p.parts.filter(q => q.on).length };
    if (p.dbg) { p.fx.save(); p.fx.fillStyle = '#fff'; p.fx.font = '11px ui-monospace,monospace'; p.fx.fillText(`#${p.info.frame} ${p.info.head}° ${p.state} ${p.info.layer}`, P.x - 40, P.y - p.W * cfg.petScale * .45); p.fx.restore(); }
  }
  function drawPath(p) {
    const cfg = p.cfg, cx = p.m + p.W / 2, cy = p.m + p.H * cfg.centerY, rx = cfg.radiusX * p.W, ry = cfg.radiusY * p.H;
    for (const [c, a0, a1, col] of [[p.bx, Math.PI, TAU, '#ff9a5c'], [p.fx, 0, Math.PI, '#7cf0ff']]) {
      c.save(); c.setLineDash([4, 4]); c.strokeStyle = col; c.globalAlpha = .8; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, a0, a1); c.stroke(); c.restore();
    }
  }

  // ---------------- AmbientParticles ----------------
  function stepParticles(p, dt) {
    const cfg = p.cfg; if (!p.opt.particles || !p.pos || !p.W) return;
    const P = place(p);
    p.trail.push({ x: P.x, y: P.y, t: p.t }); while (p.trail.length && p.t - p.trail[0].t > 260) p.trail.shift();
    p.emitT += dt;
    const every = 520 / Math.max(.35, p.spd01) / Math.max(1, cfg.particleLimit / 10);
    while (p.emitT > every) {
      p.emitT -= every;
      const q = p.parts.find(q => !q.on); if (!q) break;
      const r = p.W * cfg.petScale * .32 * P.sc, a = rnd(0, TAU);
      q.on = true; q.age = 0; q.life = rnd(300, 700);
      q.x = P.x + Math.cos(a) * r; q.y = P.y + Math.sin(a) * r * .6;
      q.vx = rnd(-8, 8) - Math.cos(p.head * D2R) * 14 * p.spd01; q.vy = rnd(-22, -6);
      q.c = cfg.particleColors[Math.floor(Math.random() * cfg.particleColors.length)]; q.s = rnd(1, 3.2) * Math.max(.7, p.W / 270);
      q.front = P.front;
    }
    for (const q of p.parts) {
      if (!q.on) continue; q.age += dt; if (q.age >= q.life) { q.on = false; continue; }
      q.x += q.vx * dt / 1000; q.y += q.vy * dt / 1000;
    }
  }
  function drawParticles(p, ctx, P) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const q of p.parts) {
      if (!q.on) continue; const k = q.age / q.life, a = (k < .2 ? k / .2 : 1 - (k - .2) / .8) * .85 * P.bright;
      drawGlowDot(q.front === P.front ? ctx : (q.front ? p.fx : p.bx), q.c, q.x, q.y, q.s * 2.2, a);
    }
    ctx.restore();
  }
  function drawTrail(p, ctx, P) {
    const T = p.trail; if (T.length < 3 || p.spd01 < .2 || p.cfg.bounce) return; // thú chạy: không vệt bay
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 1; i < T.length; i++) {
      const k = i / T.length; ctx.globalAlpha = k * .28 * p.spd01 * P.bright; ctx.strokeStyle = p.cfg.glowColor;
      ctx.lineWidth = p.W * .022 * k * P.sc; ctx.beginPath(); ctx.moveTo(T[i - 1].x, T[i - 1].y + p.W * .03); ctx.lineTo(T[i].x, T[i].y + p.W * .03); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------- HTML cho heroCard ----------------
  // trả về { back, front } để chèn vào thẻ nhân vật, hoặc null nếu linh thú này chưa có atlas (dùng ảnh tĩnh)
  function markup(petId) {
    if (!has(petId)) return null;
    queueMicrotask(() => scan());
    return { back: '<canvas class="pet-cv-b" aria-hidden="true"></canvas>', front: '<canvas class="pet-cv-f" aria-hidden="true"></canvas>' };
  }

  window.PetFX = { register, registry: REG, has, scan, mount, markup, motion, live, kick, DEF, reducedMotion };
})();
