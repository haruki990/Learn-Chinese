// =====================================================================
// THIÊN LÔI ĐỘ KIẾP 天雷渡劫 · Heavenly Tribulation VFX
// ---------------------------------------------------------------------
// Cảnh hậu độ kiếp: nhân vật đứng giữa pháp trận trên tế đàn, chịu từng đạo thiên lôi giáng từ mây kiếp.
// Dùng lại VFX engine hiện có (window.VFX): AssetManager (cache + nạp lười theo nhóm), easing, glowTex.
// Cảnh có canvas + vòng requestAnimationFrame riêng (không phải sân đấu #ar), tự dọn khi kết thúc.
// Chỉ HIỂN THỊ: số lượt thiên lôi, kết quả, chữ hiện ra đều do gameplay truyền vào; animation không đổi kết quả.
//
// API:
//   const h = playTribulationEffect({
//     grade: 1..5,                    // phẩm giai (TRIB_GRADES trong vfx/tribulation-grades.js)
//     target: { charId } | { src },   // ảnh nhân vật (mặc định nhân vật đang chơi)
//     strikeCount: 3,                 // số đạo thiên lôi (từ gameplay)
//     success: true|false|undefined,  // kết quả độ kiếp đã tính sẵn: điều khiển Phase 6
//     onStrike(i, n) -> string|void,  // gọi đúng 1 lần mỗi đạo, lúc tia sét chạm nhân vật; trả về chữ để hiện (tùy chọn)
//     onComplete({ skipped }),        // gọi 1 lần khi cảnh kết thúc / bị bỏ qua / bị dừng
//     host: Element,                  // nơi gắn cảnh; bỏ trống = phủ toàn màn hình
//     speed: 1, title, resultHTML, skippable: true, hold: 0 (ms giữ khung cuối trước onComplete) });
//   h.stop()  // dừng + dọn ngay (onComplete vẫn được gọi 1 lần với skipped:true)
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  const AM = V.AssetManager, ease = V.ease, clamp = V.clamp, lerp = V.lerp;
  const G = () => window.TRIB_GRADES || {};
  const TEX = () => window.TRIB_TEX || [];
  const BASE = 'vfx/trib/';
  // điểm neo theo tỉ lệ ảnh nền tế đàn (1672x941)
  const ANCHOR = { feetX: .5, feetY: .81, cloudX: .5, cloudY: .1, charH: .27 };
  // chân tia sét trên texture (tỉ lệ ngang ở đáy/đỉnh, tỉ lệ dọc của điểm chạm) theo phẩm
  const BOLT = { 1: [.435, .68, .94], 2: [.483, .535, .93], 3: [.486, .504, .93], 4: [.541, .64, .94], 5: [.53, .527, .9] };
  // nhịp: đạo đầu chạm lúc 2280 ms (Phase 3 bắt đầu 2200, lộ dần 80 ms); các đạo sau tích tụ lại rồi giáng mỗi CYCLE ms
  const T = { gather: 1000, cloud: 2200, reveal: 80, hit: 2280, explode: 2500, settle: 3000, fade: 3800, cycle: 1900, end: 1700 };

  // ---------- asset: đăng ký nhóm theo phẩm, nạp lười ----------
  AM.register('trib_bg', { trib_altar: { src: BASE + 'altar.webp', blend: 'source-over' } });
  for (let g = 1; g <= 5; g++) {
    const defs = {};
    TEX().forEach(n => { defs['trib' + g + '_' + n] = { src: BASE + g + '/' + n + '.webp' }; });
    AM.register('trib' + g, defs);
  }
  const tex = (g, n) => AM.get('trib' + g + '_' + n);

  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const QCAP = { low: 50, medium: 100, high: 160 };
  // số ngẫu nhiên ổn định theo hạt giống (nhánh sét / tia chớp không nhảy lung tung giữa các khung)
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  const CSS = `
.trib{position:fixed;inset:0;z-index:9995;background:#05060c;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
.trib.in{position:relative;inset:auto;width:100%;height:100%;z-index:auto;border-radius:12px}
.trib canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.trib-ui{position:absolute;inset:0;pointer-events:none;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#fff;text-shadow:0 2px 6px #000,0 0 14px #000}
.trib-ttl{position:absolute;left:0;right:0;top:max(12px,env(safe-area-inset-top));text-align:center;transition:opacity .4s}
.trib-ttl b{display:block;font-size:clamp(18px,3.2vw,30px);letter-spacing:.06em}
.trib-ttl small{display:block;font-size:clamp(12px,1.8vw,16px);opacity:.9;margin-top:2px}
.trib-cnt{position:absolute;left:12px;top:max(12px,env(safe-area-inset-top));font:700 14px system-ui;background:rgba(0,0,0,.38);border:1px solid rgba(255,255,255,.18);padding:4px 10px;border-radius:14px}
.trib-pop{position:absolute;left:50%;transform:translate(-50%,0);font:800 clamp(16px,2.6vw,24px) system-ui;white-space:nowrap;animation:tribPop 1.3s ease-out forwards}
@keyframes tribPop{0%{opacity:0;transform:translate(-50%,10px) scale(.7)}15%{opacity:1;transform:translate(-50%,0) scale(1.08)}30%{transform:translate(-50%,0) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-26px)}}
.trib-res{position:absolute;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(92%,520px);text-align:center;background:rgba(6,8,16,.66);border:1px solid rgba(255,214,120,.35);border-radius:14px;padding:10px 14px;font-size:15px;line-height:1.45;opacity:0;transition:opacity .5s}
.trib-res.on{opacity:1}
.trib-skip{position:absolute;right:12px;top:max(10px,env(safe-area-inset-top));pointer-events:auto;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.42);color:#fff;border-radius:16px;padding:6px 12px;font:600 13px system-ui;cursor:pointer}
@media (prefers-reduced-motion:reduce){.trib-pop{animation-duration:1.6s}}
@media (max-width:560px){.trib-ttl{top:calc(max(12px,env(safe-area-inset-top)) + 34px)}}`;
  function addCss() { if (document.getElementById('trib-css')) return; const s = document.createElement('style'); s.id = 'trib-css'; s.textContent = CSS; document.head.appendChild(s); }

  // bóng nhân vật nhuộm màu (cache theo ảnh + màu): dùng cho phát sáng / suy yếu mà không cần ctx.filter
  const tintCache = new Map();
  function tinted(img, color) {
    const key = img.src + '|' + color; if (tintCache.has(key)) return tintCache.get(key);
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    tintCache.set(key, c); return c;
  }
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  let current = null;

  function playTribulationEffect(o) {
    o = o || {};
    if (current) current.stop();
    addCss();
    const grade = clamp(Math.round(o.grade || 1), 1, 5), C = G()[grade];
    if (!C) { if (o.onComplete) setTimeout(() => o.onComplete({ skipped: true }), 0); return { stop() {} }; }
    const N = Math.max(1, Math.round(o.strikeCount || 1)), speed = o.speed || 1, RM = reduced();
    const q = V.q || 'medium', cap = RM ? 30 : (QCAP[q] || 100);
    const hits = Array.from({ length: N }, (_, i) => T.hit + i * T.cycle);
    const endAt = hits[N - 1] + (T.fade - T.hit) - 300, total = endAt + T.end + (o.hold || 0);

    // ---------- DOM ----------
    const root = document.createElement('div'); root.className = 'trib' + (o.host ? ' in' : '');
    const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    const ui = document.createElement('div'); ui.className = 'trib-ui';
    ui.innerHTML = `<div class="trib-ttl"><b style="color:${C.color}">${o.title || '⚡ Thiên Lôi Độ Kiếp'}</b><small>${C.name} · ${C.lei} ${C.hz}</small></div>
      <div class="trib-cnt" id="trib-cnt">Lôi kiếp 0/${N}</div><div class="trib-res" id="trib-res"></div>`;
    root.append(cv, ui);
    if (o.skippable !== false) { const sk = document.createElement('button'); sk.className = 'trib-skip'; sk.textContent = 'Bỏ qua ⏭'; sk.onclick = () => finish(true); ui.appendChild(sk); }
    (o.host || document.body).appendChild(root);
    const $u = s => ui.querySelector(s);

    // ---------- asset ----------
    AM.loadGroup('trib_bg'); AM.loadGroup('trib' + grade);
    const charSrc = (o.target && o.target.src) || (typeof charImg === 'function' ? charImg((o.target && o.target.charId) || (window.S && S.hero && S.hero.char) || 'kiem', 'card') : 'chars/kiem_card.webp');
    const hero = new Image(); hero.decoding = 'async'; hero.src = charSrc;

    // ---------- kích thước: nền "cover", giữ tỉ lệ, mọi toạ độ tính theo khung nền thật ----------
    let W = 0, H = 0, dpr = 1, B = { x: 0, y: 0, w: 1, h: 1 };
    function resize() {
      const r = root.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, (V.QUALITY[q] || V.QUALITY.medium).dpr);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const bw = 1672, bh = 941, s = Math.max(W / bw, H / bh);
      B = { w: bw * s, h: bh * s }; B.x = (W - B.w) / 2;
      B.y = Math.min(0, Math.max(H - B.h, (H - B.h) * .55)); // màn hình dọc thấp: ưu tiên giữ tế đàn
    }
    resize();
    const ro = window.ResizeObserver ? new ResizeObserver(resize) : null; if (ro) ro.observe(root); else addEventListener('resize', resize);
    const P = (xr, yr) => [B.x + xr * B.w, B.y + yr * B.h];

    // ---------- hạt (pool cố định, không tạo DOM) ----------
    const pool = Array.from({ length: cap }, () => ({ on: false }));
    function spawn(p) { const s = pool.find(x => !x.on); if (!s) return; Object.assign(s, { on: true, t: 0, drag: 2.2, g: 0, kind: 'spark', rot: 0, vr: 0 }, p); }
    function stepParticles(dt) {
      for (const p of pool) {
        if (!p.on) continue;
        p.t += dt; if (p.t >= p.life) { p.on = false; continue; }
        if (p.home) { // hạt linh khí bay về nhân vật
          const k = ease('in', p.t / p.life); p.x = lerp(p.x0, p.home[0], k); p.y = lerp(p.y0, p.home[1], k);
        } else {
          const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        }
      }
    }
    function drawParticles() {
      ctx.globalCompositeOperation = 'lighter';
      const U = B.h, gl = V.glowTex(C.color), gl2 = V.glowTex(C.accent || C.glow);
      const shard = tex(grade, 'lightning_particles');
      for (const p of pool) {
        if (!p.on) continue;
        const k = p.t / p.life, a = (p.a || 1) * (k < .1 ? k / .1 : 1 - ease('in', (k - .1) / .9));
        if (p.kind === 'shard' && shard) {
          const s = p.s * U * (1 - .4 * k);
          ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(shard, -s / 2, -s / 2 * shard.height / shard.width, s, s * shard.height / shard.width); ctx.restore();
        } else if (p.kind === 'spark') {
          const sp = Math.hypot(p.vx, p.vy), len = clamp(sp * .035, 2, U * .05), ux = p.vx / (sp || 1), uy = p.vy / (sp || 1);
          ctx.globalAlpha = a; ctx.strokeStyle = p.c || C.color; ctx.lineWidth = Math.max(1, U * .004); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x - ux * len, p.y - uy * len); ctx.lineTo(p.x, p.y); ctx.stroke();
          const r = U * .012; ctx.drawImage(p.alt ? gl2 : gl, p.x - r, p.y - r, r * 2, r * 2);
        } else {
          const r = p.s * U; ctx.globalAlpha = a; ctx.drawImage(p.alt ? gl2 : gl, p.x - r, p.y - r, r * 2, r * 2);
        }
      }
      ctx.globalAlpha = 1;
    }

    // ---------- vẽ tiện ích ----------
    function sprite(img, x, y, w, o2) { // w = chiều rộng px; o2: {px, py, rot, alpha, blend, flat, sy}
      if (!img) return; o2 = o2 || {};
      const a = o2.alpha == null ? 1 : o2.alpha; if (a <= .003 || w <= 1) return;
      const h = w * img.height / img.width * (o2.sy || 1);
      ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = o2.blend || 'source-over';
      ctx.translate(x, y); if (o2.rot) ctx.rotate(o2.rot); if (o2.flat) ctx.scale(1, o2.flat);
      ctx.drawImage(img, -(o2.px == null ? .5 : o2.px) * w, -(o2.py == null ? .5 : o2.py) * h, w, h);
      ctx.restore();
    }
    function glowEllipse(x, y, rx, ry, color, a) {
      if (a <= .003) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(1, ry / rx);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, rgba(color, .9)); gr.addColorStop(.45, rgba(color, .35)); gr.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    // tia sét procedural gãy khúc nối tâm mây -> nhân vật (đảm bảo luôn liền mạch dù texture bị cắt ở đỉnh)
    function zigzag(x0, y0, x1, y1, seed, amp, width, color, a, reveal) {
      if (a <= .003) return;
      const n = 14, pts = [];
      for (let i = 0; i <= n; i++) {
        const k = i / n, j = (i === 0 || i === n) ? 0 : (hash(seed + i) - .5) * 2 * amp * Math.sin(Math.PI * k);
        pts.push([lerp(x0, x1, k) + j, lerp(y0, y1, k)]);
      }
      const m = Math.max(1, Math.ceil(n * reveal));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      [[width * 4, rgba(color, .18)], [width * 2, rgba(color, .45)], [width, 'rgba(255,255,255,.95)']].forEach(([lw, st]) => {
        ctx.globalAlpha = a; ctx.lineWidth = lw; ctx.strokeStyle = st; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i <= m; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
      });
      ctx.restore();
    }

    // ---------- trạng thái theo thời gian ----------
    let t = 0, last = 0, raf = 0, done = false, fired = 0, hold = 0;
    const strikeOf = tt => { // đạo gần nhất đã/đang giáng
      let i = -1; for (let k = 0; k < N; k++) if (tt >= hits[k] - (T.hit - T.cloud)) i = k; return i;
    };
    function pop(text, color) {
      const el = document.createElement('div'); el.className = 'trib-pop'; el.textContent = text; el.style.color = '#fff'; el.style.textShadow = `0 0 10px ${color || '#fff'},0 2px 6px #000`;
      const [, fy] = P(ANCHOR.feetX, ANCHOR.feetY); el.style.top = Math.max(60, fy - B.h * ANCHOR.charH - 46) + 'px';
      ui.appendChild(el); setTimeout(() => el.remove(), 1400);
    }
    function onHit(i) {
      $u('#trib-cnt').textContent = `Lôi kiếp ${i + 1}/${N}`;
      let txt; try { txt = o.onStrike && o.onStrike(i, N); } catch (e) { console.warn('[VFX] onStrike', e); }
      if (txt) pop(txt, i === N - 1 && o.success === false ? '#ff8a8a' : C.color);
      // hạt bắn ra
      const [fx, fy] = P(ANCHOR.feetX, ANCHOR.feetY), cy = fy - B.h * ANCHOR.charH * .45, U = B.h;
      const n = Math.min(C.sparks, cap - 10);
      for (let k = 0; k < n; k++) {
        const ang = -Math.PI * (.05 + .9 * Math.random()), sp = U * (.6 + Math.random() * 1.2);
        spawn({ kind: 'spark', x: fx + (Math.random() - .5) * U * .05, y: cy + Math.random() * U * .12, vx: Math.cos(ang) * sp * (Math.random() < .5 ? -1 : 1), vy: Math.sin(ang) * sp, g: U * 1.4, drag: 2.6, life: .5 + Math.random() * .6, alt: C.accent && k % 3 === 0 });
      }
      for (let k = 0; k < C.shards; k++) {
        const ang = -Math.PI * (.15 + .7 * Math.random()) , sp = U * (.35 + Math.random() * .4), dir = k % 2 ? 1 : -1;
        spawn({ kind: 'shard', x: fx, y: cy, vx: Math.cos(ang) * sp * dir, vy: Math.sin(ang) * sp, g: U * .5, drag: 2, life: .8 + Math.random() * .3, s: .09 + Math.random() * .05, rot: Math.random() * 6, vr: (Math.random() - .5) * 6 });
      }
    }
    function gatherParticles(dt, tt) {
      // Phase 1 + tích tụ trước mỗi đạo: linh khí từ môi trường bay về nhân vật
      const i = strikeOf(tt), nextHit = hits[Math.min(N - 1, i + 1)];
      const charging = tt < T.cloud || (i >= 0 && i < N - 1 && tt > hits[i] + 700 && tt < nextHit - 150);
      if (!charging || RM) return;
      const rate = 26 + grade * 6; if (Math.random() > rate * dt) return;
      const [fx, fy] = P(ANCHOR.feetX, ANCHOR.feetY), U = B.h, ang = Math.random() * Math.PI * 2, r = U * (.28 + Math.random() * .25);
      const x0 = fx + Math.cos(ang) * r * 1.4, y0 = fy - U * .12 + Math.sin(ang) * r * .7;
      spawn({ kind: 'dot', x: x0, y: y0, x0, y0, home: [fx + (Math.random() - .5) * U * .06, fy - U * ANCHOR.charH * (.2 + Math.random() * .5)], life: .7 + Math.random() * .5, s: .01 + Math.random() * .012, a: .9, alt: C.accent && Math.random() < .35 });
    }

    // ---------- 1 khung ----------
    function draw() {
      const U = B.h, tt = t, UF = Math.min(U, W * 1.15); // UF: cỡ hiệu ứng rộng (mây, sóng, nứt) không tràn quá màn hình dọc
      const [fx, fy] = P(ANCHOR.feetX, ANCHOR.feetY), [cx, cy] = P(ANCHOR.cloudX, ANCHOR.cloudY);
      const chH = U * ANCHOR.charH, chCy = fy - chH * .5;
      const i = strikeOf(tt), hT = i >= 0 ? hits[i] : -1e9, sinceHit = tt - hT;   // ms kể từ lần chạm gần nhất
      const ending = tt > endAt, ek = ending ? clamp((tt - endAt) / T.end, 0, 1) : 0, win = o.success !== false;
      // camera shake (theo phẩm), không dùng nháy sáng toàn màn hình
      let sx = 0, sy = 0;
      if (!RM && sinceHit >= 0 && sinceHit < 380) { const k = 1 - sinceHit / 380, m = C.shake * k * k * (U / 700); sx = (hash(tt * .37) - .5) * 2 * m; sy = (hash(tt * .53 + 3) - .5) * 2 * m; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, W, H);
      ctx.translate(sx, sy);
      // 1. nền
      const bg = AM.get('trib_altar'); if (bg) ctx.drawImage(bg, B.x - 2, B.y - 2, B.w + 4, B.h + 4);
      // 2. môi trường tối dần + nhuộm màu thiên lôi
      const darkIn = ease('inOut', tt / T.gather), dark = C.dark * (ending ? (win ? 1 - ease('inOut', ek) : 1 - .5 * ek) : darkIn);
      if (dark > 0) { ctx.fillStyle = `rgba(${C.env[0] * .25 | 0},${C.env[1] * .25 | 0},${C.env[2] * .25 | 0},${dark})`; ctx.fillRect(B.x, B.y, B.w, B.h); }
      if (dark > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(${C.env[0]},${C.env[1]},${C.env[2]},${dark * .22})`; ctx.fillRect(B.x, B.y, B.w, B.h); ctx.restore(); }
      if (ending && win) glowEllipse(fx, fy - U * .2, U * .9, U * .6, '#ffd77a', .18 * ease('out', ek)); // trời sáng lại, ánh vàng
      // 3. mây kiếp: xuất hiện Phase 2, mở rộng, xoáy nhẹ; tan ở Phase 6
      const vt = tex(grade, 'storm_vortex');
      if (tt > T.gather) {
        const k = ease('outCubic', (tt - T.gather) / (T.cloud - T.gather));
        const out = ending ? ease('in', ek) : 0, a = k * (1 - out);
        const w = UF * C.vortex * 1.6 * (.55 + .45 * k + .25 * out), rot = Math.sin(tt / 1000 * C.spin * 2) * .06;
        sprite(vt, cx, cy, w, { py: .5, alpha: a * .95, rot, flat: 1 });
        // tâm mây sáng dần trước mỗi đạo
        const pre = i < N - 1 ? clamp(1 - (hits[i + 1] - tt) / (T.cloud - T.gather), 0, 1) : 0, burst = sinceHit >= 0 && sinceHit < 250 ? 1 - sinceHit / 250 : 0;
        const ci = a * C.cloudGlow * (.25 + .55 * Math.max(pre, i < 0 ? k : 0) + .6 * burst);
        glowEllipse(cx, cy + U * .02, U * .2, U * .09, C.color, ci);
        // tia chớp ngắn trong mây
        const br = tex(grade, 'lightning_branch'), slot = Math.floor(tt / 110);
        for (let j = 0; j < C.inCloud && !ending; j++) {
          const hsh = hash(slot * 7 + j * 13); if (hsh > .45 + .3 * pre) continue;
          sprite(br, cx + (hash(slot + j) - .5) * w * .6, cy + (hash(slot * 3 + j) - .5) * U * .08, U * (.1 + .08 * hash(j + slot * 5)), { rot: (hash(slot + j * 2) - .5) * 2.4, alpha: a * (.4 + .5 * hsh), blend: 'lighter' });
        }
      }
      // 4. vết nứt mặt đất (xuất hiện lúc chạm, mờ dần ở Phase 5)
      const ct = tex(grade, 'ground_crack');
      if (sinceHit >= 0 && sinceHit < T.fade - T.hit + 400) {
        const k = ease('outExpo', sinceHit / 220), fade = sinceHit > T.settle - T.hit ? 1 - (sinceHit - (T.settle - T.hit)) / (T.fade - T.hit + 400 - (T.settle - T.hit)) : 1;
        const w = UF * C.crack * (.7 + .3 * k);
        sprite(ct, fx, fy + U * .01, w, { alpha: k * fade * .9, flat: .55 });
        if (C.crackGlow) sprite(ct, fx, fy + U * .01, w, { alpha: k * fade * C.crackGlow * .6, flat: .55, blend: 'lighter' });
      }
      // 5. pháp trận dưới chân phát sáng theo màu thiên lôi (Phase 6 thắng: chuyển vàng)
      const circleCol = ending && win ? '#ffd25a' : C.glow;
      const ca = (ending ? (win ? .55 + .25 * Math.sin(tt / 180) : .35 * (1 - ek)) : clamp(tt / T.gather, 0, 1) * (.45 + .2 * Math.sin(tt / 220) + (sinceHit >= 0 && sinceHit < 500 ? .4 * (1 - sinceHit / 500) : 0)));
      glowEllipse(fx, fy + U * .005, UF * .34, UF * .085, circleCol, ca);
      // energy charge quanh nhân vật (tụ linh / tích tụ trước mỗi đạo)
      const et = tex(grade, 'energy_charge');
      const eA = ending ? (1 - ek) * .4 : clamp(tt / 500, 0, 1) * (.55 + .2 * Math.sin(tt / 160));
      sprite(et, fx, fy + U * .02, U * .3 * (1 + .04 * Math.sin(tt / 140)), { py: .78, alpha: eA * (RM ? .5 : .8), blend: 'lighter' });
      // 6. nhân vật: chân là điểm neo, rung nhẹ + phát sáng khi trúng lôi; Phase 6: hào quang vàng / suy yếu
      if (hero.complete && hero.naturalWidth) {
        const k = chH / hero.naturalHeight, w = hero.naturalWidth * k;
        let jx = 0; if (!RM && sinceHit >= 0 && sinceHit < 420) jx = Math.sin(sinceHit / 18) * U * .006 * (1 - sinceHit / 420);
        const x0 = fx - w / 2 + jx, y0 = fy - chH;
        // linh khí nhẹ phía sau
        glowEllipse(fx, chCy, chH * .55, chH * .6, ending && win ? '#ffd25a' : C.color, (ending && win ? .45 * ek + .15 : .16 + .08 * Math.sin(tt / 300)));
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = ending && !win ? 1 - .25 * ek : 1;
        ctx.drawImage(hero, x0, y0, w, chH);
        const hitGlow = sinceHit >= 0 && sinceHit < 700 ? (1 - sinceHit / 700) : 0;
        if (hitGlow > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = hitGlow * .55; ctx.drawImage(tinted(hero, C.color), x0, y0, w, chH); }
        if (ending && !win) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .45 * ek; ctx.drawImage(tinted(hero, '#1a1d2a'), x0, y0, w, chH); }
        if (ending && win) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .14 * Math.sin(Math.min(1, ek * 1.4) * Math.PI); ctx.drawImage(tinted(hero, '#ffd25a'), x0, y0, w, chH); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      // 7. tia thiên lôi chính: lộ dần từ trên xuống (clip), nối tâm mây -> chân nhân vật; không bay như đạn
      const bt = tex(grade, 'lightning_bolt'), b = BOLT[grade];
      if (i >= 0 && sinceHit > -T.reveal && sinceHit < T.settle - T.hit + 160) {
        const rv = clamp((sinceHit + T.reveal) / T.reveal, 0, 1), boltTop = cy + U * .03, len = fy - boltTop;
        const fadeOut = sinceHit > T.settle - T.hit ? 1 - (sinceHit - (T.settle - T.hit)) / 160 : 1;
        const flick = sinceHit > 0 ? .78 + .22 * hash(Math.floor(tt / 45)) : 1, a = fadeOut * flick * (sinceHit > 160 ? .62 : 1); // sau cú giáng: dịu lại để thấy rõ nhân vật
        if (bt) {
          const h = len / b[2], w = U * .17 * C.boltW; // giữ bề ngang tia gọn, chỉ kéo dọc
          ctx.save(); ctx.beginPath(); ctx.rect(0, boltTop - 4, W, len * rv + 8 + (rv >= 1 ? U * .1 : 0)); ctx.clip();
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * .9;
          // xiên để đỉnh texture nằm đúng tâm mây
          ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
          ctx.translate(fx, fy); ctx.transform(1, 0, (b[1] - b[0]) * w / h, 1, 0, 0);
          ctx.drawImage(bt, -b[0] * w, -b[2] * h, w, h);
          if (grade >= 3) { ctx.globalAlpha = a * .35; ctx.scale(-.7, 1); ctx.drawImage(bt, -b[0] * w, -b[2] * h, w, h); }
          ctx.restore();
        }
        zigzag(cx, boltTop, fx, fy - U * .01, i * 31 + Math.floor(tt / 70), U * .035, Math.max(1.5, U * .005 * C.boltW), C.color, a * (bt ? .85 : 1), rv);
        // nhánh lôi điện phụ: góc xoay + độ mờ khác nhau, mọc ra dọc thân tia
        const br = tex(grade, 'lightning_branch');
        for (let j = 0; j < C.branches; j++) {
          const yy = .15 + .7 * hash(i * 17 + j), sd = j % 2 ? 1 : -1;
          if (rv < yy) continue;
          const life = hash(Math.floor(tt / 90) + j * 5); if (sinceHit > 60 && life > .75) continue;
          sprite(br, lerp(cx, fx, yy) + sd * U * .02, lerp(boltTop, fy, yy), U * (.16 + .1 * hash(j + i)), { px: sd > 0 ? .1 : .9, py: .15, rot: sd * (.3 + .6 * hash(j * 3 + i)) , alpha: a * (.45 + .45 * hash(j * 7)), blend: 'lighter' });
        }
        if (sinceHit >= 0 && fired <= i) { fired = i + 1; onHit(i); }
      }
      // điện dư chạy quanh nhân vật (Phase 5)
      if (i >= 0 && sinceHit > T.settle - T.hit && sinceHit < T.settle - T.hit + C.residual) {
        const br = tex(grade, 'lightning_branch'), slot = Math.floor(tt / 70), k = 1 - (sinceHit - (T.settle - T.hit)) / C.residual;
        for (let j = 0; j < 2 + (grade >> 1); j++) {
          if (hash(slot * 3 + j) > .6) continue;
          const ang = hash(slot + j * 9) * Math.PI * 2;
          sprite(br, fx + Math.cos(ang) * chH * .32, chCy + Math.sin(ang) * chH * .42, chH * (.3 + .2 * hash(j + slot)), { rot: ang + 1.2, alpha: k * .8, blend: 'lighter' });
        }
      }
      // 8. vụ nổ ánh sáng tại nhân vật (Phase 4)
      const it = tex(grade, 'impact_flash');
      if (sinceHit >= 0 && sinceHit < 520) {
        const k = sinceHit / 520;
        sprite(it, fx, chCy + chH * .12, U * C.impact * (.5 + .6 * ease('outExpo', k)), { alpha: (1 - ease('in', k)) * (RM ? .5 : .72), blend: 'lighter', rot: (i % 2 ? .1 : -.1) });
      }
      // 9. sóng xung kích lan rộng từ tâm pháp trận (nhiều lớp theo phẩm)
      const st = tex(grade, 'shockwave');
      for (let L = 0; L < C.shock; L++) {
        const s0 = sinceHit - 60 - L * 110; if (!(i >= 0 && s0 >= 0 && s0 < 700)) continue;
        const k = s0 / 700;
        sprite(st, fx, fy, UF * C.shockSize * (.3 + .9 * ease('outCubic', k)) * (1 + L * .18), { alpha: (1 - ease('in', k)) * (.55 - L * .12), blend: 'lighter', flat: .62 });
      }
      // nháy sáng môi trường rất nhẹ lúc chạm (tắt khi prefers-reduced-motion)
      if (!RM && sinceHit >= 0 && sinceHit < 160) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = C.flash * (1 - sinceHit / 160); ctx.fillStyle = C.color; ctx.fillRect(B.x, B.y, B.w, B.h); ctx.restore(); }
      // 10. hạt
      drawParticles();
      // 11. khói + lôi khí còn sót lại (Phase 5)
      const sm = tex(grade, 'dissolve_smoke');
      if (i >= 0 && sinceHit > T.explode - T.hit && sinceHit < T.fade - T.hit + 500) {
        const k = (sinceHit - (T.explode - T.hit)) / (T.fade - T.hit + 500 - (T.explode - T.hit));
        const a = Math.sin(Math.min(1, k * 1.25) * Math.PI) * C.smoke;
        [-1, 1].forEach(sd => sprite(sm, fx + sd * U * (.06 + .16 * ease('out', k)), fy - U * (.03 + .05 * k), U * .3 * (.7 + .5 * k), { alpha: a, rot: sd * .05, sy: 1, px: .5, py: .6 }));
      }
      // Phase 6 thắng: linh khí vàng bao quanh nhân vật
      if (ending && win && !RM && Math.random() < .5) {
        const ang = Math.random() * Math.PI * 2;
        spawn({ kind: 'dot', x: fx + Math.cos(ang) * chH * .35, y: fy - Math.random() * chH * .2, vx: 0, vy: -U * (.12 + Math.random() * .15), drag: .3, life: 1 + Math.random() * .5, s: .012, a: .9, c: '#ffd25a', alt: true });
      }
    }

    // ---------- vòng lặp ----------
    function frame(now) {
      if (done) return;
      const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
      t += dt * 1000 * speed;
      gatherParticles(dt * speed, t);
      stepParticles(dt * speed);
      try { draw(); } catch (e) { console.warn('[VFX] tribulation draw', e); }
      if (t > endAt && !hold) { hold = 1; if (o.resultHTML) { const r = $u('#trib-res'); r.innerHTML = o.resultHTML; r.classList.add('on'); } }
      if (t >= total) return finish(false);
      raf = requestAnimationFrame(frame);
    }
    function finish(skipped) {
      if (done) return; done = true;
      cancelAnimationFrame(raf);
      // nếu bỏ qua: vẫn bắn đủ onStrike còn thiếu (gameplay có thể dựa vào số lượt), đúng 1 lần mỗi đạo
      if (skipped && o.fireMissedStrikes !== false) for (let k = fired; k < N; k++) { try { o.onStrike && o.onStrike(k, N); } catch (e) {} }
      fired = N;
      if (ro) ro.disconnect(); else removeEventListener('resize', resize);
      document.removeEventListener('keydown', onKey);
      for (const p of pool) p.on = false;
      root.remove();
      if (current === handle) current = null;
      if (o.onComplete) try { o.onComplete({ skipped }); } catch (e) { console.warn('[VFX] onComplete', e); }
    }
    const born = performance.now();
    function onKey(e) { if (performance.now() - born > 700 && o.skippable !== false && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') && !o.host) { e.preventDefault(); finish(true); } }
    document.addEventListener('keydown', onKey);
    const handle = { stop: () => finish(true), root, get time() { return t; }, get total() { return total; }, grade, strikeCount: N };
    current = handle;
    raf = requestAnimationFrame(frame);
    return handle;
  }

  window.playTribulationEffect = playTribulationEffect;
  window.TRIB_PRELOAD = g => Promise.all([AM.loadGroup('trib_bg'), g ? AM.loadGroup('trib' + g) : null]);
})();
