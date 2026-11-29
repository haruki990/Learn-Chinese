// =====================================================================
// VFX ENGINE nhẹ cho trận đánh boss (Canvas 2D, không thư viện ngoài)
// ---------------------------------------------------------------------
// - 1 canvas trong suốt phủ đúng sân đấu #ar, pointer-events:none, dưới chữ sát thương.
// - 1 vòng requestAnimationFrame cho mọi hiệu ứng; tự dừng khi không còn gì để vẽ.
// - Texture tĩnh (WebP alpha) + chuyển động procedural + hạt + timeline theo thời gian thực.
// - Chỉ HIỂN THỊ: không tính sát thương, không đụng S / GB. Lời hứa (Promise) kết thúc chiêu
//   chạy bằng setTimeout nên trận đấu không bị treo khi tab ẩn hoặc trình duyệt bỏ khung hình.
// Toàn bộ API nằm trong window.VFX. Nhân vật/chiêu được khai báo ở file vfx/skills-*.js.
// =====================================================================
(function () {
  'use strict';
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- easing ----------
  const EASE = {
    linear: t => t,
    in: t => t * t,
    out: t => 1 - (1 - t) * (1 - t),
    inOut: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    inCubic: t => t * t * t,
    outCubic: t => 1 - Math.pow(1 - t, 3),
    outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    outExpo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
  };
  const ease = (name, t) => (EASE[name] || EASE.linear)(clamp(t, 0, 1));
  // đường cong alpha thường dùng: hiện nhanh trong `fin`, giữ, mờ dần trong `fout` cuối (tỉ lệ 0..1)
  const fadeInOut = (p, fin, fout) => p < fin ? p / fin : p > 1 - fout ? Math.max(0, (1 - p) / fout) : 1;

  // ---------- chất lượng ----------
  const QUALITY = {
    low: { dpr: 1, swords: 8, particles: 30, glow: .6, extraShock: false, secondaryTrails: false, shake: .6 },
    medium: { dpr: 1.5, swords: 12, particles: 60, glow: .85, extraShock: true, secondaryTrails: false, shake: 1 },
    high: { dpr: 2, swords: 18, particles: 100, glow: 1, extraShock: true, secondaryTrails: true, shake: 1 },
  };
  const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  function autoQuality() {
    if (reducedMotion()) return 'low';
    const mob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || ''), cores = navigator.hardwareConcurrency || 4, dpr = window.devicePixelRatio || 1;
    if (mob) return cores >= 8 ? 'medium' : 'low';
    return cores >= 8 && dpr >= 1.5 ? 'high' : 'medium';
  }

  // ---------- render priority (thấp vẽ trước) ----------
  const PRIO = { ground: 1, charge: 2, energy: 3, trail: 4, projectile: 5, slash: 6, impact: 7, shockwave: 8, particles: 9, flash: 10 };

  // =====================================================================
  // AssetManager: manifest theo nhóm (common / sword / ...), nạp lười theo nhân vật, cache, lỗi không làm hỏng game
  // =====================================================================
  const AssetManager = {
    manifest: {}, // id -> meta
    groups: {},   // tên nhóm -> [id]
    cache: {},    // id -> { img, ok, err }
    loading: {},  // nhóm -> Promise
    base: '',
    warned: {},
    register(group, defs) {
      this.groups[group] = this.groups[group] || [];
      for (const id in defs) { this.manifest[id] = Object.assign({ id, group, px: .5, py: .5, nativeDeg: 0, blend: 'source-over', scale: 1, cat: 'misc' }, defs[id]); if (!this.groups[group].includes(id)) this.groups[group].push(id); }
    },
    loadGroup(group) {
      if (this.loading[group]) return this.loading[group];
      const ids = this.groups[group] || [];
      this.loading[group] = Promise.all(ids.map(id => this.loadOne(id))).then(() => this.isReady(group));
      return this.loading[group];
    },
    loadOne(id) {
      const c = this.cache[id]; if (c) return c.p;
      const m = this.manifest[id], img = new Image(), rec = { img, ok: false, err: false };
      rec.p = new Promise(res => {
        img.onload = () => { rec.ok = true; (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(res); };
        img.onerror = () => { rec.err = true; this.warn(id, 'không tải được ' + m.src); res(); };
      });
      img.decoding = 'async'; img.src = this.base + m.src;
      this.cache[id] = rec; return rec.p;
    },
    isReady(group) { return (this.groups[group] || []).every(id => this.cache[id] && (this.cache[id].ok || this.cache[id].err)); },
    okCount(group) { return (this.groups[group] || []).filter(id => this.cache[id] && this.cache[id].ok).length; },
    get(id) { const c = this.cache[id]; return c && c.ok ? c.img : null; },
    meta(id) { return this.manifest[id]; },
    warn(id, msg) { if (this.warned[id]) return; this.warned[id] = 1; try { console.warn('[VFX] ' + msg); } catch (e) {} },
  };

  // texture glow tròn vẽ sẵn (cache theo màu) cho hạt nhỏ: rẻ hơn shadowBlur rất nhiều
  const glowCache = {};
  function glowTex(color) {
    if (glowCache[color]) return glowCache[color];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(.18, color); gr.addColorStop(.5, color + '55'); gr.addColorStop(1, color + '00');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (glowCache[color] = c);
  }

  // =====================================================================
  // SpriteRenderer: vẽ texture theo pivot, hướng gốc, giữ tỷ lệ, lật, blend
  // o: { size (cạnh dài, px CSS) | h (chiều cao), dir (radian: hướng muốn texture "nhìn" tới), rot (xoay thêm),
  //      alpha, sx, sy (co giãn thêm theo trục texture sau khi xoay), flipX, flipY, blend, px, py }
  // =====================================================================
  function drawSprite(ctx, id, x, y, o) {
    const img = AssetManager.get(id); if (!img) return false;
    const m = AssetManager.meta(id), a = o.alpha == null ? 1 : o.alpha;
    if (a <= .003) return true;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const k = o.size ? o.size / Math.max(iw, ih) : o.h ? o.h / ih : (o.w ? o.w / iw : m.scale);
    const w = iw * k, h = ih * k, px = o.px == null ? m.px : o.px, py = o.py == null ? m.py : o.py;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = o.blend || m.blend;
    ctx.translate(x, y);
    if (o.flat) ctx.scale(1, o.flat); // phối cảnh mặt đất (pháp trận, sóng xung kích)
    let r = (o.rot || 0);
    if (o.dir != null) r += o.dir - m.nativeDeg * D2R;
    if (o.sx != null || o.sy != null) { // co giãn dọc theo hướng bay: xoay về hướng bay, co giãn, xoay ngược về hệ trục texture
      const d = o.dir != null ? o.dir : 0;
      ctx.rotate(d); ctx.scale(o.sx == null ? 1 : o.sx, o.sy == null ? 1 : o.sy); ctx.rotate(r - d);
    } else if (r) ctx.rotate(r);
    if (o.flipX || o.flipY) ctx.scale(o.flipX ? -1 : 1, o.flipY ? -1 : 1);
    ctx.drawImage(img, -px * w, -py * h, w, h);
    ctx.restore();
    return true;
  }
  function drawGlowDot(ctx, color, x, y, r, a) {
    if (a <= .003 || r <= .2) return;
    ctx.globalAlpha = a; ctx.drawImage(glowTex(color), x - r, y - r, r * 2, r * 2);
  }

  // =====================================================================
  // ParticleSystem: 1 pool cố định, ngân sách theo chất lượng; không cấp phát mới mỗi khung
  // kind: dot (glow tròn) | streak (vệt ngắn theo vận tốc) | shard (mảnh kiếm hình thoi) | diamond (linh quang nhỏ)
  // =====================================================================
  const POOL_MAX = 140;
  const Particles = {
    pool: [], live: 0, budget: 60,
    init() { for (let i = 0; i < POOL_MAX; i++) this.pool.push({ on: false }); },
    clear() { for (const p of this.pool) p.on = false; this.live = 0; },
    spawn(o) {
      if (this.live >= this.budget) return null;
      for (const p of this.pool) if (!p.on) {
        p.on = true; this.live++;
        p.x = o.x; p.y = o.y; p.vx = o.vx || 0; p.vy = o.vy || 0; p.age = 0; p.life = o.life || 400;
        p.s0 = o.s0 == null ? 3 : o.s0; p.s1 = o.s1 == null ? 0 : o.s1; p.a0 = o.a0 == null ? 1 : o.a0; p.a1 = o.a1 || 0;
        p.color = o.color || '#29C9F5'; p.kind = o.kind || 'dot'; p.drag = o.drag == null ? 0 : o.drag; p.g = o.g || 0;
        p.rot = o.rot || Math.atan2(p.vy, p.vx); p.vr = o.vr || 0; p.len = o.len || 8; p.tx = o.tx; p.ty = o.ty; p.ease = o.ease;
        p.sx = o.x; p.sy = o.y; p.delay = o.delay || 0;
        return p;
      }
      return null;
    },
    update(dt) {
      for (const p of this.pool) {
        if (!p.on) continue;
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.age += dt;
        if (p.age >= p.life) { p.on = false; this.live--; continue; }
        if (p.tx != null) { // hạt tụ về tâm (inward gathering) theo easing
          const k = ease(p.ease || 'inCubic', p.age / p.life); p.x = lerp(p.sx, p.tx, k); p.y = lerp(p.sy, p.ty, k);
          p.rot = Math.atan2(p.ty - p.sy, p.tx - p.sx);
        } else {
          const s = dt / 1000, f = p.drag ? Math.pow(1 - p.drag, dt / 16.7) : 1;
          p.vx *= f; p.vy = p.vy * f + p.g * s; p.x += p.vx * s; p.y += p.vy * s; p.rot += p.vr * s;
          if (p.kind === 'streak') p.rot = Math.atan2(p.vy, p.vx);
        }
      }
    },
    draw(ctx, flags) {
      if (!flags.particles) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const p of this.pool) {
        if (!p.on || p.delay > 0) continue;
        const t = p.age / p.life, a = lerp(p.a0, p.a1, t), s = lerp(p.s0, p.s1, t);
        if (p.kind === 'dot') drawGlowDot(ctx, p.color, p.x, p.y, s * 2.4, a);
        else if (p.kind === 'streak') {
          const L = p.len * (1 - t * .5), cx = Math.cos(p.rot), cy = Math.sin(p.rot);
          ctx.globalAlpha = a; ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(.6, s); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x - cx * L, p.y - cy * L); ctx.lineTo(p.x, p.y); ctx.stroke();
        }
      }
      // mảnh kiếm: vẽ thường (source-over) để giữ màu bạc/vàng rõ, không cháy sáng
      ctx.globalCompositeOperation = 'source-over';
      for (const p of this.pool) {
        if (!p.on || p.delay > 0 || (p.kind !== 'shard' && p.kind !== 'diamond')) continue;
        const t = p.age / p.life, a = lerp(p.a0, p.a1, t), s = lerp(p.s0, p.s1, t);
        if (a <= .01 || s <= .2) continue;
        ctx.globalAlpha = a; ctx.fillStyle = p.color;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        const L = p.kind === 'shard' ? s * 2.6 : s * 1.3, W = p.kind === 'shard' ? s * .55 : s * .9;
        ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(0, W); ctx.lineTo(-L * .6, 0); ctx.lineTo(0, -W); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    },
  };
  // các kiểu bộ phát hạt (emitter)
  const Emit = {
    // tụ vào tâm từ một vòng tròn bán kính r
    gather(o) { for (let i = 0; i < o.count; i++) { const a = rnd(0, TAU), r = o.r * rnd(.6, 1.1); Particles.spawn({ x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r * (o.flat || 1), tx: o.x, ty: o.y, life: o.life * rnd(.75, 1), kind: o.kind || 'dot', color: o.colors[i % o.colors.length], s0: o.s0 || 1.4, s1: o.s1 == null ? 2.6 : o.s1, a0: .2, a1: 1, delay: (o.stagger || 0) * i, ease: 'inCubic', len: o.len || 7 }); } },
    // nổ tung ra ngoài (burst), có thể giới hạn trong hình nón quanh hướng `dir`
    burst(o) {
      for (let i = 0; i < o.count; i++) {
        const a = o.dir == null ? rnd(0, TAU) : o.dir + rnd(-o.cone, o.cone), sp = rnd(o.speed[0], o.speed[1]);
        const kind = o.kinds[i % o.kinds.length];
        Particles.spawn({ x: o.x + rnd(-o.jitter || 0, o.jitter || 0), y: o.y + rnd(-o.jitter || 0, o.jitter || 0), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(o.life[0], o.life[1]), kind, color: o.colors[i % o.colors.length], s0: kind === 'shard' ? rnd(2.4, 4.2) * (o.size || 1) : rnd(1, 2.2) * (o.size || 1), s1: 0, a0: 1, a1: 0, drag: o.drag == null ? .06 : o.drag, g: o.g || 0, len: rnd(8, 18) * (o.size || 1), vr: rnd(-12, 12), rot: a });
      }
    },
  };

  // =====================================================================
  // Đường bay: thẳng hoặc Bezier bậc 2; hướng = vector vận tốc
  // =====================================================================
  const Path = {
    point(P, t, out) {
      if (P.c) { const u = 1 - t; out.x = u * u * P.a.x + 2 * u * t * P.c.x + t * t * P.b.x; out.y = u * u * P.a.y + 2 * u * t * P.c.y + t * t * P.b.y; out.dir = Math.atan2(2 * u * (P.c.y - P.a.y) + 2 * t * (P.b.y - P.c.y), 2 * u * (P.c.x - P.a.x) + 2 * t * (P.b.x - P.c.x)); }
      else { out.x = lerp(P.a.x, P.b.x, t); out.y = lerp(P.a.y, P.b.y, t); out.dir = Math.atan2(P.b.y - P.a.y, P.b.x - P.a.x); }
      return out;
    },
  };

  // TrailSystem: vệt năng lượng texture bám đuôi vật bay, dài theo tốc độ, mờ dần
  // headX/headY = điểm nối với đuôi vật bay; dir = hướng bay
  function drawTrail(ctx, trailId, headX, headY, dir, len, width, alpha) {
    const m = AssetManager.meta(trailId); if (!m || alpha <= .01 || len <= 1) return;
    const img = AssetManager.get(trailId); if (!img) return;
    // texture trail: hướng gốc = từ đuôi xoè -> đầu nhọn; đặt đầu nhọn (tip) vào headX/headY
    const iw = img.naturalWidth, ih = img.naturalHeight, axisLen = Math.hypot((m.tip[0] - m.tail[0]) * iw, (m.tip[1] - m.tail[1]) * ih);
    const k = len / axisLen;
    drawSprite(ctx, trailId, headX, headY, { dir, px: m.tip[0], py: m.tip[1], w: iw * k, sy: width, alpha, blend: m.blend || 'lighter' }); // bụi đất: source-over; năng lượng: lighter
  }

  // =====================================================================
  // Phản ứng nhân vật / boss: Web Animations API trên phần tử bọc (.ar-u), không đụng transform căn chỉnh của img
  // =====================================================================
  const React = {
    anims: new Set(),
    play(el, frames, opt) {
      if (!el || !el.animate) return null;
      try { const a = el.animate(frames, Object.assign({ duration: 300, easing: 'ease-out', composite: 'add' }, opt)); this.anims.add(a); a.onfinish = a.oncancel = () => this.anims.delete(a); return a; }
      catch (e) { try { const a = el.animate(frames, Object.assign({ duration: 300, easing: 'ease-out' }, opt, { composite: undefined })); this.anims.add(a); a.onfinish = a.oncancel = () => this.anims.delete(a); return a; } catch (e2) { return null; } }
    },
    cancelAll() { for (const a of this.anims) { try { a.cancel(); } catch (e) {} } this.anims.clear(); },
    recoil(el, w, ms, speed) { return this.play(el, [{ transform: 'translateX(0)' }, { transform: `translateX(${w}px)` }, { transform: `translateX(${w}px)` }], { duration: ms / speed, fill: 'none' }); },
    cast(el, w, ms, speed) { return this.play(el, [{ transform: `translateX(0) scale(1)` }, { transform: `translateX(${-w}px) scale(1.05)`, offset: .35 }, { transform: 'translateX(0) scale(1)' }], { duration: ms / speed }); },
    pulse(el, ms, speed) { return this.play(el, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.35) drop-shadow(0 0 10px #29C9F5)', offset: .4 }, { filter: 'brightness(1)' }], { duration: ms / speed, composite: 'replace' }); },
    hit(el, amp, ms, speed, noFlash) {
      if (!el) return;
      const k = amp, f = [{ transform: 'translate(0,0)' }, { transform: `translate(${-k}px,${k * .3}px)` }, { transform: `translate(${k * .8}px,${-k * .3}px)` }, { transform: `translate(${-k * .5}px,${k * .2}px)` }, { transform: `translate(${k * .25}px,0)` }, { transform: 'translate(0,0)' }];
      this.play(el, f, { duration: ms / speed, easing: 'linear' });
      if (!noFlash) this.play(el, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.6) saturate(.8)', offset: .15 }, { filter: 'brightness(1)' }], { duration: Math.min(260, ms) / speed, composite: 'replace' });
    },
  };

  // =====================================================================
  // VFXManager
  // =====================================================================
  const M = {
    host: null, cv: null, ctx: null, ro: null, W: 0, H: 0, dpr: 1,
    q: 'medium', Q: QUALITY.medium, speed: 1,
    flags: { particles: true, trails: true, glow: true, formation: true, impact: true },
    effects: [], skills: [], raf: 0, last: 0, paused: false,
    anchors: null, stats: { frames: 0, sum: 0, max: 0, fps: 0, last: [] },
    chars: {},   // characterId -> { group, normal, ultimate }
    prims: {},   // tên primitive -> function(inst, spec)
    perf: [],    // lịch sử hiệu năng mỗi chiêu
  };

  M.setQuality = function (q) {
    if (!QUALITY[q]) q = autoQuality();
    M.q = q; M.Q = QUALITY[q]; Particles.budget = M.Q.particles;
    if (M.cv) M.resize();
  };

  // gắn canvas vào sân đấu (gọi mỗi lần chiêu chạy; nếu sân đấu mới thì gắn lại)
  M.attach = function (host) {
    host = host || document.getElementById('ar');
    if (!host) return false;
    if (M.host === host && M.cv && M.cv.isConnected) return true;
    M.detach();
    const cv = document.createElement('canvas');
    cv.className = 'vfx-cv';
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';
    host.appendChild(cv);
    M.host = host; M.cv = cv; M.ctx = cv.getContext('2d');
    M.resize();
    if (window.ResizeObserver) { M.ro = new ResizeObserver(() => { M.resize(); M.anchors = null; }); M.ro.observe(host); }
    return true;
  };
  M.detach = function () {
    M.stopAll();
    if (M.ro) { M.ro.disconnect(); M.ro = null; }
    if (M.cv) M.cv.remove();
    M.host = M.cv = M.ctx = null; M.anchors = null;
  };
  M.resize = function () {
    if (!M.cv || !M.host) return;
    const r = M.host.getBoundingClientRect();
    M.W = Math.max(1, r.width); M.H = Math.max(1, r.height);
    M.dpr = Math.min(M.Q.dpr, window.devicePixelRatio || 1);
    const w = Math.round(M.W * M.dpr), h = Math.round(M.H * M.dpr);
    if (M.cv.width !== w || M.cv.height !== h) { M.cv.width = w; M.cv.height = h; }
  };

  // ---------- điểm neo (attachment points) theo DOM thật, cache ----------
  // vùng có hình thật của ảnh (bỏ khoảng trong suốt) tính 1 lần cho mỗi ảnh
  const bodyCache = {};
  function bodyBox(img) {
    const key = img.currentSrc || img.src;
    if (bodyCache[key]) return bodyCache[key];
    let box = [0, 0, 1, 1];
    try {
      const n = 48, c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, n, n);
      const d = g.getImageData(0, 0, n, n).data; let x0 = n, y0 = n, x1 = -1, y1 = -1;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 > x0 && y1 > y0) box = [x0 / n, y0 / n, (x1 + 1) / n, (y1 + 1) / n];
    } catch (e) { /* file:// hoặc ảnh khác origin: dùng cả khung ảnh */ }
    if (img.complete && img.naturalWidth) bodyCache[key] = box;
    return box;
  }
  // khung ảnh thật bên trong <img object-fit:contain>
  function contentRect(img, hostR, flipX) {
    const r = img.getBoundingClientRect(), nw = img.naturalWidth || r.width, nh = img.naturalHeight || r.height;
    const k = Math.min(r.width / nw, r.height / nh), w = nw * k, h = nh * k;
    let x = r.left + (r.width - w) / 2 - hostR.left, y = r.top + (r.height - h) / 2 - hostR.top;
    let b = bodyBox(img); if (flipX) b = [1 - b[2], b[1], 1 - b[0], b[3]];
    return { x: x + b[0] * w, y: y + b[1] * h, w: (b[2] - b[0]) * w, h: (b[3] - b[1]) * h };
  }
  // mirror (chế độ PvP): người thi triển là đối thủ đứng BÊN TRÁI. Mọi điểm neo được tính trong "không gian soi gương"
  // (đối thủ được đặt vào chỗ bên phải, mình vào chỗ bên trái) rồi canvas bị lật ngang bằng CSS, nên mọi chiêu
  // vốn vẽ phải → trái tự động thành trái → phải mà không phải sửa từng chiêu.
  M.computeAnchors = function (charCfg, mirror) {
    const host = M.host; if (!host) return null;
    const hr = host.getBoundingClientRect();
    const pImg = host.querySelector('#ar-p img, .ar-p img'), bImg = host.querySelector('#ar-b img, .ar-b img');
    const fb = (fx, fy, fw, fh) => ({ x: hr.width * fx, y: hr.height * fy, w: hr.width * fw, h: hr.height * fh });
    const flip = r => ({ x: hr.width - r.x - r.w, y: r.y, w: r.w, h: r.h });
    const c = mirror ? (bImg ? flip(contentRect(bImg, hr, false)) : fb(.62, .1, .3, .75)) : pImg ? contentRect(pImg, hr, true) : fb(.62, .1, .3, .75);
    const t = mirror ? (pImg ? flip(contentRect(pImg, hr, true)) : fb(.06, .1, .36, .8)) : bImg ? contentRect(bImg, hr, false) : fb(.06, .1, .36, .8);
    const off = (charCfg && charCfg.anchorOffset) || {};
    const P = (r, fx, fy, o) => ({ x: r.x + r.w * (fx + (o ? o[0] : 0)), y: r.y + r.h * (fy + (o ? o[1] : 0)) });
    const A = {
      W: hr.width, H: hr.height, caster: c, target: t,
      casterH: c.h, targetH: t.h,
      // nhân vật đứng bên phải, quay mặt sang trái
      casterCenter: P(c, .5, .52, off.center), casterHead: P(c, .5, .2, off.head), casterHand: P(c, .26, .55, off.hand),
      casterGround: P(c, .5, .97, off.ground), casterFront: P(c, .1, .5, off.front), casterBack: P(c, .9, .5, off.back),
      targetCenter: P(t, .5, .5), targetHead: P(t, .5, .22), targetGround: P(t, .5, .96), targetFront: P(t, .85, .5),
      battlefieldCenter: { x: hr.width / 2, y: hr.height / 2 }, battlefieldTop: { x: hr.width / 2, y: hr.height * .08 }, battlefieldBottom: { x: hr.width / 2, y: hr.height * .95 },
    };
    A.face = 1; // 1: người thi triển đứng phải đánh sang trái; -1: đảo vai (quái đánh người chơi)
    A.casterEl = host.querySelector('#ar-p, .ar-p'); A.targetEl = host.querySelector('#ar-b, .ar-b');
    if (mirror) { // phần tử DOM không bị lật: đổi vai và đảo hướng lùi/đẩy
      A.mirror = true; A.face = -1;
      const e = A.casterEl; A.casterEl = A.targetEl; A.targetEl = e;
    }
    if (charCfg && charCfg.swap && !mirror) { // đòn của quái: quái (bên trái) là người thi triển, nhân vật (bên phải) là mục tiêu
      Object.assign(A, {
        caster: t, target: c, casterH: t.h, targetH: c.h, face: -1,
        casterCenter: P(t, .5, .5), casterHead: P(t, .5, .22), casterHand: P(t, .74, .55), casterGround: P(t, .5, .96), casterFront: P(t, .85, .5), casterBack: P(t, .1, .5),
        targetCenter: P(c, .5, .52), targetHead: P(c, .5, .2), targetGround: P(c, .5, .97), targetFront: P(c, .1, .5),
      });
      const e = A.casterEl; A.casterEl = A.targetEl; A.targetEl = e;
    }
    A.attackDir = Math.atan2(A.targetCenter.y - A.casterFront.y, A.targetCenter.x - A.casterFront.x);
    return (M.anchors = A);
  };

  // ---------- hiệu ứng (effect) ----------
  // effect = { t0 (ms trong chiêu), dur, prio, draw(ctx, p, lt, e), update?(dt), inst }
  M.add = function (inst, e) { e.inst = inst; e.prio = e.prio || PRIO.energy; M.effects.push(e); return e; };

  // ---------- chạy chiêu ----------
  // trả về Promise; chiêu kết thúc bằng setTimeout (không phụ thuộc rAF). onEvent(name) gọi đúng 1 lần mỗi sự kiện.
  M.play = function (charId, kind, opts) {
    opts = opts || {};
    const ch = M.chars[charId], sk = ch && ch[kind];
    if (!sk) return Promise.resolve(false);
    if (!M.attach(opts.host)) return Promise.resolve(false);
    if (!AssetManager.isReady(ch.group)) { AssetManager.loadGroup(ch.group); return Promise.resolve(false); }
    // chiêu cuối được ưu tiên: huỷ chiêu thường đang chạy; không xếp hàng vô hạn
    for (const s of M.skills.slice()) if (kind === 'ultimate' || s.kind === kind || M.skills.length >= 2) M.cancel(s);
    M.resize();
    const A = M.computeAnchors(ch, !!opts.mirror);
    M.cv.style.transform = opts.mirror ? 'scaleX(-1)' : '';
    const speed = opts.speed || M.speed;
    const inst = { id: Math.random().toString(36).slice(2), charId, kind, sk, A, Q: M.Q, flags: M.flags, speed, t: 0, fired: {}, timers: [], onEvent: opts.onEvent, done: false, frames: 0, ftSum: 0, ftMax: 0 };
    M.skills.push(inst);
    // timeline: mỗi mục có at (ms), một primitive, hoặc event
    for (const it of sk.timeline) {
      if (it.when && !it.when(inst)) continue;
      if (it.event) { inst.timers.push({ at: it.at, ev: it.event }); continue; }
      const fn = M.prims[it.fx]; if (!fn) { AssetManager.warn('prim:' + it.fx, 'thiếu primitive ' + it.fx); continue; }
      inst.timers.push({ at: it.at, spawn: () => fn(inst, it) });
    }
    inst.timers.sort((a, b) => a.at - b.at);
    if (sk.onStart) sk.onStart(inst);
    // sự kiện gameplay-hiển thị (vd hiện số sát thương) chạy bằng setTimeout để chắc chắn đúng 1 lần dù rAF bị bỏ
    for (const tm of inst.timers) if (tm.ev) tm.to = setTimeout(() => M.fire(inst, tm.ev), tm.at / speed);
    return new Promise(res => {
      inst.resolve = res;
      inst.endTo = setTimeout(() => M.finish(inst), (sk.duration + 40) / speed);
      M.kick();
    });
  };
  M.fire = function (inst, ev) {
    if (inst.fired[ev]) return; inst.fired[ev] = 1;
    try { if (inst.sk.events && inst.sk.events[ev]) inst.sk.events[ev](inst); } catch (e) { console.warn('[VFX]', e); }
    try { if (inst.onEvent) inst.onEvent(ev, inst); } catch (e) { console.warn('[VFX]', e); }
  };
  M.finish = function (inst) {
    if (inst.done) return; inst.done = true;
    for (const tm of inst.timers) { if (tm.ev && !inst.fired[tm.ev]) { clearTimeout(tm.to); M.fire(inst, tm.ev); } }
    clearTimeout(inst.endTo);
    M.skills = M.skills.filter(s => s !== inst);
    M.effects = M.effects.filter(e => e.inst !== inst || e.keep);
    if (inst.frames) M.perf.push({ kind: inst.kind, q: M.q, frames: inst.frames, avg: inst.ftSum / inst.frames, max: inst.ftMax, fps: inst.frames / (inst.t / 1000) });
    if (M.perf.length > 30) M.perf.shift();
    if (!M.skills.length) { Particles.clear(); M.effects = []; React.cancelAll(); M.clearCanvas(); if (M.cv) M.cv.style.transform = ''; }
    if (inst.resolve) inst.resolve(true);
  };
  M.cancel = function (inst) { for (const tm of inst.timers) clearTimeout(tm.to); inst.timers = inst.timers.filter(t => !t.ev); M.finish(inst); };
  M.stopAll = function () { for (const s of M.skills.slice()) M.cancel(s); M.effects = []; Particles.clear(); React.cancelAll(); M.clearCanvas(); };
  M.clearCanvas = function () { if (M.ctx) { M.ctx.setTransform(1, 0, 0, 1, 0, 0); M.ctx.clearRect(0, 0, M.cv.width, M.cv.height); } };
  M.pause = function () { M.paused = true; };
  M.resume = function () { M.paused = false; M.last = 0; M.kick(); };
  M.destroy = function () { M.detach(); };

  // ---------- vòng lặp duy nhất ----------
  M.kick = function () { if (!M.raf) { M.last = 0; M.raf = requestAnimationFrame(M.frame); } };
  M.frame = function (now) {
    M.raf = 0;
    if (!M.cv || !M.cv.isConnected) { // sân đấu bị thay (hết trận, đổi tab): dọn sạch
      for (const s of M.skills.slice()) M.finish(s); M.effects = []; Particles.clear(); return;
    }
    const t0 = performance.now();
    let dt = M.last ? now - M.last : 16.7; M.last = now;
    dt = clamp(dt, 0, 50); // tab bị ẩn / khựng: không nhảy cóc quá 50ms
    if (M.paused) dt = 0;
    const ctx = M.ctx;
    // tiến timeline từng chiêu (theo thời gian trôi qua, không đếm khung)
    for (const inst of M.skills) {
      inst.t += dt * inst.speed;
      while (inst.timers.length && inst.timers[0].at <= inst.t) {
        const tm = inst.timers.shift();
        if (tm.spawn) tm.spawn(); else if (tm.ev) { clearTimeout(tm.to); M.fire(inst, tm.ev); }
      }
    }
    Particles.update(dt * (M.skills[0] ? M.skills[0].speed : 1));
    ctx.setTransform(M.dpr, 0, 0, M.dpr, 0, 0);
    ctx.clearRect(0, 0, M.W, M.H);
    // sắp theo render priority
    M.effects.sort((a, b) => a.prio - b.prio);
    let alive = 0;
    for (const e of M.effects) {
      const lt = e.inst.t - e.t0;
      if (lt < 0) { alive++; continue; }
      if (lt > e.dur) { e.dead = true; continue; }
      alive++;
      if (e.prio >= PRIO.particles && !M._pd) { Particles.draw(ctx, M.flags); M._pd = true; }
      try { e.draw(ctx, lt / e.dur, lt, e); } catch (err) { e.dead = true; AssetManager.warn('draw', 'lỗi vẽ hiệu ứng: ' + err.message); }
    }
    if (!M._pd) Particles.draw(ctx, M.flags);
    M._pd = false;
    if (M.effects.some(e => e.dead)) M.effects = M.effects.filter(e => !e.dead);
    const ft = performance.now() - t0;
    for (const inst of M.skills) { inst.frames++; inst.ftSum += ft; if (ft > inst.ftMax) inst.ftMax = ft; }
    // FPS thực (khoảng cách giữa các khung)
    const st = M.stats; st.last.push(now); while (st.last.length && now - st.last[0] > 1000) st.last.shift(); st.fps = st.last.length; st.ft = ft;
    if (M.skills.length || alive || Particles.live) M.raf = requestAnimationFrame(M.frame);
    else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, M.cv.width, M.cv.height); st.last = []; } // idle: dừng vòng lặp
  };

  // ---------- đăng ký ----------
  M.registerCharacter = function (charId, def) { M.chars[charId] = def; };
  M.registerPrimitive = function (name, fn) { M.prims[name] = fn; };
  M.has = function (charId, kind) { const c = M.chars[charId]; return !!(c && (!kind || c[kind])); };
  M.ready = function (charId) { const c = M.chars[charId]; return !!(c && AssetManager.isReady(c.group) && AssetManager.okCount(c.group) > 0); };
  M.preload = function (charId) { const c = M.chars[charId]; if (!c) return Promise.resolve(false); return AssetManager.loadGroup(c.group); };
  M.info = function () { return { q: M.q, effects: M.effects.length, particles: Particles.live, skills: M.skills.map(s => ({ kind: s.kind, t: Math.round(s.t) })), fps: M.stats.fps, ft: M.stats.ft || 0, running: !!M.raf }; };

  Particles.init();
  M.setQuality(autoQuality());

  window.VFX = Object.assign(M, { AssetManager, Particles, Emit, Path, React, drawSprite, drawTrail, drawGlowDot, glowTex, EASE, ease, fadeInOut, QUALITY, PRIO, clamp, lerp, rnd, D2R, TAU });
})();
