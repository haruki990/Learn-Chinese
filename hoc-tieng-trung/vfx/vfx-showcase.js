// =====================================================================
// Xem chiêu thức (dành cho người chơi): mở từ nút "🎬 Xem chiêu thức" ở tab Trận chiến.
// Dựng sân đấu thật (nền + ảnh quái tuần, ảnh nhân vật) rồi diễn chiêu thường / chiêu cuối bằng VFX Engine.
// Chỉ để xem: không tạo trận, không đổi S / tiến độ / dữ liệu lưu. Nạp SAU vfx-hook.js.
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V || !V.playInArena) return;
  const $q = s => document.querySelector(s);
  const ST = { char: null, boss: null, busy: 0 };

  const css = `
.sks-bar{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:8px 0 2px}
.sks-bar button{flex:1 1 140px;max-width:260px;padding:10px 12px;font-weight:700;display:flex;flex-direction:column;align-items:center;gap:1px;line-height:1.25}
.sks-bar button small{font-weight:400;font-size:12px;opacity:.85}
.sks-bar button .han{font-size:18px}
.sks-bar button{background:rgba(12,18,28,.82);color:#f3ead2;border:1px solid #e6c16b88}.sks-bar button.pri{background:linear-gradient(#8a2a1c,#5e170f);border-color:#e6c16b}.sks-bar button.run{opacity:.7;pointer-events:none}
.sks-hint{font-size:12px;text-align:center;margin:4px 0 0}
.sks-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;margin:10px 0}
.sks-c{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;text-align:center;position:relative}
.sks-c img{width:56px;height:56px;object-fit:cover;object-position:top;border-radius:50%;border:2px solid var(--bd,#555);background:#0003}
.sks-c b{font-size:13px}.sks-c small{font-size:11px;line-height:1.2}
.sks-c.on{box-shadow:0 0 0 2px #e6c16b inset}.sks-c.on img{border-color:#e6c16b}
.sks-c .tag{position:absolute;top:3px;right:4px;font-size:10px;padding:0 4px;border-radius:6px;background:#e6c16b;color:#241a05;font-weight:700}
@media (max-width:520px){.sks-grid{grid-template-columns:repeat(auto-fill,minmax(78px,1fr))}.sks-c img{width:48px;height:48px}}`;
  function addCss() { if ($q('#sks-css')) return; const s = document.createElement('style'); s.id = 'sks-css'; s.textContent = css; document.head.appendChild(s); }

  const has = id => typeof S !== 'undefined' && S && S.hero && S.hero.char === id;
  const owns = id => { try { return typeof fxOwns === 'function' ? fxOwns(id) : has(id); } catch (e) { return false; } };
  const chars = () => Object.keys(V.chars).filter(c => !V.chars[c].monster && V.chars[c].normal && V.chars[c].ultimate);
  function curBoss() {
    try { const W = S && S.week; if (W && GBOSS[W.boss]) return GBOSS[W.boss]; } catch (e) {}
    return GBOSS[0];
  }
  const every = () => (typeof fxUltCombo === 'function' ? fxUltCombo() : (typeof GULT_COMBO !== 'undefined' ? GULT_COMBO : 5));

  function setBusy(b) { ST.busy = b; document.querySelectorAll('.sks-bar button[data-k]').forEach(x => { x.classList.toggle('run', !!b); }); }

  function play(kind) {
    if (ST.busy || !$q('#ar')) return;
    V.stopAll(); setBusy(1);
    const id = ST.char, dmg = kind === 'ultimate' ? 1234 : 567;
    let tries = 0;
    const go = () => {
      if (!$q('#ar') || ST.char !== id) return setBusy(0);
      const pr = V.playInArena(id, kind, { dmg, noSkip: true });
      if (pr) return pr.then(() => setBusy(0), () => setBusy(0));
      if (++tries > 60) { setBusy(0); if (typeof toast === 'function') toast('Chưa tải được hiệu ứng, thử lại sau.'); return; }
      setTimeout(go, 150); // asset chưa tải xong: chờ rồi chạy
    };
    if (!V.ready(id)) V.preload(id).then(go, go); else go();
  }

  function render(autoKind) {
    const view = document.getElementById('view'); if (!view) return;
    addCss(); V.stopAll(); ST.busy = 0;
    const bs = curBoss(), C = V.chars[ST.char], n = C.normal, u = C.ultimate, ev = every();
    const L = chars();
    view.onclick = null;
    view.innerHTML = gScene(bs, `<div class="card" style="padding:10px">${gArenaHTML(bs.id, ST.char)}
      <div style="text-align:left;margin-top:6px"><b>${esc(C.label || ST.char)}</b> <span class="mut">· xem thử chiêu thức trước ${esc(bs.n)}, không phải trận thật</span></div>
      <div class="sks-bar">
        <button data-k="normal">⚡ Chiêu thường<span class="han">${n.chineseName}</span><small>${esc(n.skillName)} · đúng ${ev}, ${ev * 3}, ${ev * 5}… câu liên tiếp</small></button>
        <button class="pri" data-k="ultimate">🌟 Chiêu cuối<span class="han">${u.chineseName}</span><small>${esc(u.skillName)} · đúng ${ev * 2}, ${ev * 4}… câu liên tiếp</small></button>
      </div><div class="sks-hint mut">Mỗi lần tung chiêu đều là 1 đòn chắc chắn trúng ×${typeof GULT_MULT !== 'undefined' ? GULT_MULT : 2.5} sát thương; chiêu cuối chỉ khác ở hiệu ứng.</div></div>`) +
      `<div class="card" style="text-align:left"><b>Chiêu thức ${L.length} nhân vật</b> <span class="mut">· chạm một nhân vật để xem chiêu của họ</span>
      <div class="sks-grid">${L.map(id => { const X = V.chars[id]; return `<button class="sks-c${id === ST.char ? ' on' : ''}" data-c="${id}">${has(id) ? '<span class="tag">đang dùng</span>' : ''}<img src="${charImg(id, 'bust')}" alt="" loading="lazy"><b>${esc(X.label || id)}</b><small class="mut">${esc(X.ultimate.skillName)}${owns(id) ? '' : ' · chưa có'}</small></button>`; }).join('')}</div></div>
      <div class="row"><button id="sks-back">← Về trận chiến</button></div>`;
    V.preload(ST.char);
    view.querySelector('.sks-bar').onclick = e => { const b = e.target.closest('button[data-k]'); if (b) play(b.dataset.k); };
    view.querySelector('.sks-grid').onclick = e => {
      const b = e.target.closest('[data-c]'); if (!b || b.dataset.c === ST.char) return;
      ST.char = b.dataset.c; render('ultimate'); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { scrollTo(0, 0); }
    };
    $q('#sks-back').onclick = () => { V.stopAll(); go('fight'); };
    if (autoKind) setTimeout(() => play(autoKind), 350);
  }

  // mở màn hình xem chiêu; charId mặc định = nhân vật đang dùng
  window.vSkillShow = function (charId) {
    const L = chars(); if (!L.length) return false;
    let id = charId || (typeof S !== 'undefined' && S && S.hero && S.hero.char) || 'kiem';
    if (!V.chars[id]) id = L[0];
    ST.char = id;
    render('ultimate'); scrollTo(0, 0);
    return true;
  };
})();
