// =====================================================================
// VFX PREVIEW (chỉ dành cho người phát triển): mở bằng index.html?vfx=1
// Dựng lại đúng sân đấu thật (nền boss, ảnh boss, ảnh nhân vật, kích thước thật) rồi cho thử chiêu
// mà KHÔNG tạo trận đấu, không đổi S / tiến độ học / localStorage.
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V) return;
  const $q = s => document.querySelector(s);
  const ST = { char: 'kiem', boss: null, last: 'normal', speed: 1, t0: 0, kind: '', tg: 5, tn: 3, tok: true, ttex: false };

  const css = `
.vfxp-fab{position:fixed;right:12px;bottom:76px;z-index:9990;border:1px solid #29c9f5;background:#0b1622;color:#bfefff;border-radius:22px;padding:8px 14px;font:600 14px system-ui;box-shadow:0 4px 14px #0008;cursor:pointer}
.vfxp{background:rgba(9,14,22,.9);color:#e6f6ff;border:1px solid rgba(41,201,245,.35);border-radius:12px;padding:10px;margin-top:8px;text-align:left;font:14px system-ui}
.vfxp h4{margin:0 0 6px;font-size:15px;color:#9fe6ff}
.vfxp .r{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}
.vfxp button{border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.07);color:#e6f6ff;border-radius:8px;padding:7px 10px;font:600 13px system-ui;cursor:pointer}
.vfxp button.big{padding:10px 16px;font-size:15px;background:#1689d9;border-color:#29c9f5}
.vfxp button.big.u{background:#7a5a12;border-color:#e6c16b}
.vfxp button.on{background:#29c9f5;color:#06121c;border-color:#29c9f5}
.vfxp label{display:inline-flex;gap:4px;align-items:center;font-size:13px;margin-right:6px}
.vfxp select{background:#0b1622;color:#e6f6ff;border:1px solid rgba(255,255,255,.22);border-radius:6px;padding:4px}
.vfxp .stat{font:12px ui-monospace,Menlo,monospace;color:#bfefff;white-space:pre-wrap;line-height:1.45;background:rgba(0,0,0,.35);padding:6px 8px;border-radius:8px}
.vfxp small{color:#9ab}
.vfxp-ts{position:relative;width:100%;aspect-ratio:16/9;max-height:72vh;margin:8px 0;border-radius:12px;overflow:hidden;background:#05060c}
@media (max-aspect-ratio:3/4){.vfxp-ts{aspect-ratio:3/4}}
.vfxp-tx{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px;margin:6px 0}
.vfxp-tx div{background:#05060c repeating-conic-gradient(#0d1220 0 25%,#05060c 0 50%) 0 0/16px 16px;border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:4px;text-align:center;font:11px ui-monospace,Menlo,monospace;color:#bfefff}
.vfxp-tx img{width:100%;height:90px;object-fit:contain;display:block}`;
  function addCss() { if ($q('#vfxp-css')) return; const s = document.createElement('style'); s.id = 'vfxp-css'; s.textContent = css; document.head.appendChild(s); }

  function bossList() { return typeof GBOSS !== 'undefined' ? Object.keys(GBOSS).map(k => GBOSS[k]).filter(b => b && b.id) : []; }
  function curBoss() {
    if (ST.boss) return ST.boss;
    try { const W = typeof S !== 'undefined' && S && S.week; if (W && GBOSS[W.boss]) return GBOSS[W.boss].id; } catch (e) {}
    const l = bossList(); return l[0] ? l[0].id : null;
  }

  // dựng sân đấu thật trong #view (giống gDrawBattle nhưng không có câu hỏi / trận đấu)
  function mountArena() {
    if (window.VFX_STANDALONE) { if (ST.boss && window.VFX_SWAP_BOSS) VFX_SWAP_BOSS(ST.boss); if (window.VFX_SWAP_CHAR) VFX_SWAP_CHAR(ST.char); return $q('#ar'); }
    const view = document.getElementById('view'); if (!view || typeof gArenaHTML !== 'function') return null;
    try { if (typeof gLeave === 'function') gLeave(); } catch (e) {}
    const bid = curBoss(), bs = bossList().find(b => b.id === bid);
    view.onclick = null;
    view.innerHTML = gScene(bs, `<div class="card" style="padding:10px">${gArenaHTML(bid, ST.char)}<div style="text-align:left;margin-top:6px"><b>${esc(bs.n)}</b> <span class="mut">· xem thử hiệu ứng, không phải trận thật</span><div class="bar" style="height:14px"><i style="width:72%;background:#d0402f"></i></div></div></div><div id="vfxp-panel"></div>`);
    return $q('#ar');
  }

  // ---------- Tribulation VFX Preview (Thiên Lôi Độ Kiếp) ----------
  function tribHTML() {
    if (!window.playTribulationEffect || !window.TRIB_GRADES) return '';
    const GR = window.TRIB_GRADES, g = GR[ST.tg];
    return `<h4 style="margin-top:10px">⚡ Tribulation VFX Preview · Thiên Lôi Độ Kiếp</h4>
  <div class="r"><small>Phẩm giai</small>${[1, 2, 3, 4, 5].map(k => `<button data-tg="${k}" class="${k === ST.tg ? 'on' : ''}" style="${k === ST.tg ? '' : 'color:' + GR[k].color}">${GR[k].name} · ${GR[k].lei}</button>`).join('')}</div>
  <div class="r"><small>Số lượt thiên lôi</small>${[1, 2, 3, 4, 5].map(k => `<button data-tn="${k}" class="${k === ST.tn ? 'on' : ''}">${k}</button>`).join('')}
    <small style="margin-left:8px">Kết quả</small><button data-tok="1" class="${ST.tok ? 'on' : ''}">Thành công</button><button data-tok="0" class="${ST.tok ? '' : 'on'}">Thất bại</button></div>
  <div class="r"><button class="big u" data-a="trib">▶ Xem độ kiếp · ${g.lei}</button><button data-a="tribtex">${ST.ttex ? 'Ẩn' : '🖼 Xem'} 9 texture</button><button data-a="tribstop">■ Dừng</button><small id="vfxp-tt"></small></div>
  ${ST.ttex ? `<div class="vfxp-tx">${window.TRIB_TEX.map(n => `<div><img src="vfx/trib/${ST.tg}/${n}.webp" alt="">${n}</div>`).join('')}</div>` : ''}
  <div class="vfxp-ts" id="vfxp-ts"></div>`;
  }
  let tribH = null;
  function playTrib() {
    ST.last = 'trib'; if (tribH) tribH.stop();
    const host = $q('#vfxp-ts'); if (!host) return;
    host.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const lbl = $q('#vfxp-tt'); const t0 = performance.now();
    tribH = playTribulationEffect({ grade: ST.tg, strikeCount: ST.tn, success: ST.tok, speed: ST.speed, host, target: { charId: ST.char }, skippable: false, hold: 600,
      resultHTML: ST.tok ? '⚡ <b>Độ kiếp thành công!</b> (xem thử)' : '💦 <b>Thiên Kiếp chưa qua.</b> (xem thử)',
      onStrike: (i, n) => { if (lbl) lbl.textContent = `onStrike ${i + 1}/${n} @ ${Math.round(performance.now() - t0)} ms`; return i === n - 1 ? (ST.tok ? 'Vượt kiếp!' : 'Không chống đỡ nổi…') : `Chịu đựng đạo lôi thứ ${i + 1}`; },
      onComplete: r => { tribH = null; if (lbl) lbl.textContent += ` · onComplete${r.skipped ? ' (dừng)' : ''}`; } });
  }

  function panelHTML() {
    const chars = Object.keys(V.chars).filter(c => !V.chars[c].monster), bosses = bossList(), b = curBoss();
    const q = V.q, f = V.flags;
    return `<div class="vfxp"><h4>🧪 VFX Preview · ${V.chars[ST.char].label || ST.char}</h4>
  <div class="r"><button class="big" data-a="normal">Test Skill 5 · ${V.chars[ST.char].normal.skillName}</button><button class="big u" data-a="ultimate">Test Skill 10 · ${V.chars[ST.char].ultimate.skillName}</button></div>
  ${V.chars.monster ? `<div class="r"><small>Quái tấn công · ${V.chars.monster.normal.skillName} ${V.chars.monster.normal.chineseName}</small><button data-a="mob">Quái thường</button><button data-a="mobBoss">Boss (×1.28)</button></div>` : ''}
  <div class="r"><button data-a="replay">↻ Replay</button><button data-a="clear">✕ Clear Effects</button>
    ${chars.length > 1 ? `<select id="vfxp-ch">${chars.map(c => `<option value="${c}" ${c === ST.char ? 'selected' : ''}>${V.chars[c].label || c}</option>`).join('')}</select>` : ''}
    ${bosses.length ? `<select id="vfxp-boss">${bosses.map(x => `<option value="${x.id}" ${x.id === b ? 'selected' : ''}>${x.n}</option>`).join('')}</select>` : ''}</div>
  <div class="r"><small>Tốc độ</small>${[.25, .5, 1, 2].map(s => `<button data-sp="${s}" class="${s === ST.speed ? 'on' : ''}">${s}x</button>`).join('')}</div>
  <div class="r"><small>Chất lượng</small>${['low', 'medium', 'high'].map(k => `<button data-q="${k}" class="${k === q ? 'on' : ''}">${{ low: 'Low', medium: 'Medium', high: 'High' }[k]}</button>`).join('')}</div>
  <div class="r">${['particles', 'trails', 'glow', 'formation', 'impact'].map(k => `<label><input type="checkbox" data-f="${k}" ${f[k] ? 'checked' : ''}>${k}</label>`).join('')}</div>
  ${tribHTML()}
  <div class="stat" id="vfxp-st">…</div>
  <small>Chỉ để xem thử: không tạo trận, không đổi tiến độ học hay dữ liệu lưu.</small></div>`;
  }

  let tick = 0;
  function stats() {
    const el = $q('#vfxp-st'); if (!el) { clearInterval(tick); tick = 0; return; }
    const i = V.info(), sk = i.skills[0], p = V.perf[V.perf.length - 1];
    const ready = V.ready(ST.char) ? 'đã tải' : 'đang tải…';
    el.textContent = `FPS: ${i.running ? i.fps : '-'} · frame JS: ${i.ft.toFixed(2)} ms · loop: ${i.running ? 'đang chạy' : 'dừng (idle)'}\n` +
      `Effects: ${i.effects} · Particles: ${i.particles}/${V.Particles.budget} · Chất lượng: ${i.q} (DPR ${V.dpr})\n` +
      `Skill: ${sk ? sk.kind + ' ' + sk.t + ' ms' : '-'} · Asset: ${ready}\n` +
      (p ? `Lần trước: ${p.kind} · ${p.frames} khung · ${p.fps.toFixed(0)} fps · JS trung bình ${p.avg.toFixed(2)} ms, tối đa ${p.max.toFixed(2)} ms` : '');
  }

  function play(kind) {
    ST.last = kind;
    let ar = $q('#ar'); if (!ar || !ar.isConnected) ar = mountArena();
    if (!ar) return;
    V.stopAll();
    if (kind === 'mob' || kind === 'mobBoss') { // đòn quái: quái bên trái đánh nhân vật bên phải
      const boss = kind === 'mobBoss', dmg = boss ? 245 : 87;
      const go = () => {
        const pr = window.playMonsterClawStrike && playMonsterClawStrike($q('#ar-b'), $q('#ar-p'), { boss, speed: ST.speed,
          onImpact: () => { if (typeof gArSpawn === 'function') gArSpawn(`<div class="ar-n bad">-${dmg} HP</div>`, 75, 20); } });
        if (!pr) setTimeout(go, 150);
      };
      if (!V.ready('monster')) V.preload('monster').then(go); else go();
      return;
    }
    const go = () => {
      const pr = V.playInArena ? V.playInArena(ST.char, kind, { dmg: kind === 'ultimate' ? 1234 : 567, speed: ST.speed, noSkip: true }) : V.play(ST.char, kind, { speed: ST.speed });
      if (!pr) setTimeout(go, 150); // asset chưa tải xong: chờ rồi chạy
    };
    if (!V.ready(ST.char)) V.preload(ST.char).then(go); else go();
  }

  function bind(root) {
    root.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (['normal', 'ultimate', 'mob', 'mobBoss'].includes(b.dataset.a)) play(b.dataset.a);
      else if (b.dataset.a === 'trib') playTrib();
      else if (b.dataset.a === 'tribstop') { if (tribH) tribH.stop(); }
      else if (b.dataset.a === 'tribtex') { ST.ttex = !ST.ttex; render(); }
      else if (b.dataset.tg) { ST.tg = +b.dataset.tg; if (window.TRIB_PRELOAD) TRIB_PRELOAD(ST.tg); render(); }
      else if (b.dataset.tn) { ST.tn = +b.dataset.tn; render(); }
      else if (b.dataset.tok) { ST.tok = b.dataset.tok === '1'; render(); }
      else if (b.dataset.a === 'replay') { if (ST.last === 'trib') playTrib(); else play(ST.last); }
      else if (b.dataset.a === 'clear') { V.stopAll(); if (tribH) tribH.stop(); }
      else if (b.dataset.sp) { ST.speed = +b.dataset.sp; V.speed = ST.speed; render(); }
      else if (b.dataset.q) { V.setQuality(b.dataset.q); render(); }
    };
    root.onchange = e => {
      const t = e.target;
      if (t.dataset.f) V.flags[t.dataset.f] = t.checked;
      else if (t.id === 'vfxp-boss') { ST.boss = t.value; open(); }
      else if (t.id === 'vfxp-ch') { ST.char = t.value; open(); }
    };
  }
  function render() { const p = $q('#vfxp-panel'); if (!p) return; if (tribH) tribH.stop(); p.innerHTML = panelHTML(); bind(p); stats(); }
  function open() {
    addCss(); V.stopAll();
    if (!ST.picked) { ST.picked = 1; try { const c = typeof S !== 'undefined' && S && S.hero && S.hero.char; if (c && V.chars[c]) ST.char = c; } catch (e) {} }
    if (!mountArena()) return;
    V.preload(ST.char);
    render();
    if (!tick) tick = setInterval(stats, 250);
    try { window.scrollTo({ top: 0 }); } catch (e) {}
  }

  function boot() {
    addCss();
    if (window.VFX_STANDALONE) return open();
    const fab = document.createElement('button'); fab.className = 'vfxp-fab'; fab.textContent = '🧪 VFX Preview';
    fab.onclick = open; document.body.appendChild(fab);
  }
  window.vfxPreviewOpen = open;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
