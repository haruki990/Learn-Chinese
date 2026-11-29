// =====================================================================
// Nối VFX Engine vào trận đánh hiện có (nạp SAU ult-fx.js).
// - Không đổi luật: chiêu vẫn kích hoạt ở đúng mốc combo cũ (GULT_COMBO / fxUltCombo), sát thương vẫn do
//   gAnswer / cpAnswer tính một lần như trước. Ở đây chỉ đổi PHẦN HIỂN THỊ cho nhân vật đã có skill VFX:
//   mốc lẻ (5, 15, ...) = chiêu thường, mốc chẵn (10, 20, ...) = chiêu cuối, vẽ ngay trong sân đấu.
// - Asset chưa tải xong / lỗi: dùng hiệu ứng canvas toàn màn hình (gUltPlay trong ult-fx.js).
// - ?vfx=1 trên URL: mở bảng thử hiệu ứng (vfx/vfx-preview.js), không có trong giao diện mặc định.
// =====================================================================
(function () {
  'use strict';
  const V = window.VFX; if (!V || typeof gUltPlay !== 'function') return;
  // S / GBOSS khai báo bằng let/const ở script khác: không nằm trên window, phải dùng typeof
  const curChar = () => (typeof S !== 'undefined' && S && S.hero && S.hero.char) || 'kiem';

  // chữ trong nhật ký trận: tên chiêu thay cho "Chiêu cuối <hệ>" khi nhân vật có skill VFX
  window.vfxSkillLog = function (combo, every, dmg) {
    const id = curChar(); if (!V.has(id)) return null;
    const sk = V.chars[id][V.kindForCombo(combo, every)];
    return sk ? `🌟 <b>${sk.skillName} ${sk.chineseName}</b>: ${dmg} sát thương<br>` : null;
  };

  // hiện tên chiêu + số sát thương bằng đúng kiểu chữ có sẵn của sân đấu (.ar-n)
  function label(html, x, y, ms) { if (typeof gArSpawn === 'function') gArSpawn(html, x, y, ms); }

  // Chạy skill VFX trong sân đấu. Trả về Promise (luôn kết thúc, kể cả khi tab ẩn) hoặc null nếu không chạy được.
  V.playInArena = function (charId, kind, o) {
    o = o || {};
    if (!V.has(charId, kind)) return null;
    if (!V.ready(charId)) { V.preload(charId); return null; }
    const host = document.getElementById('ar'); if (!host) return null;
    const sk = V.chars[charId][kind];
    let skipRes;
    const skip = new Promise(r => { skipRes = r; });
    // Enter / Space / Esc: bỏ qua phần chờ như video (hiệu ứng vẫn tự tắt), không lọt phím xuống trận đấu
    const key = e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); skipRes(); } };
    if (!o.noSkip) window.addEventListener('keydown', key, true);
    const mx = x => o.mirror ? 100 - x : x; // PvP: đối thủ bên trái thi triển, chữ hiện đối xứng
    if (o.showName !== false) label(`<div class="ar-n info" style="font-size:15px;color:#bfefff"><span style="font-size:19px">${sk.chineseName}</span><br>${sk.skillName}</div>`, mx(60), 30, 950);
    const p = V.play(charId, kind, Object.assign({}, o, {
      host,
      onEvent(ev) {
        if (ev === 'impact' && o.dmg != null) label(`<div class="ar-n crit">-${o.dmg}</div>`, mx(25), 22, 1000);
        if (o.onEvent) o.onEvent(ev);
      },
    }));
    return Promise.race([p, skip]).then(r => { window.removeEventListener('keydown', key, true); return r; });
  };

  // ghi đè gUltPlay: chỉ khi được gọi từ trận đấu (opts.arena) và nhân vật có skill VFX
  const origUltPlay = gUltPlay;
  gUltPlay = function (el, opts) {
    const a = opts && opts.arena;
    if (a) {
      try {
        const id = curChar(), kind = V.kindForCombo(a.combo, a.every);
        const pr = V.playInArena(id, kind, { dmg: a.dmg });
        if (pr) return pr.then(ok => ok === false ? origUltPlay(el, opts) : undefined);
      } catch (e) { try { console.warn("[VFX] lỗi, dùng hiệu ứng canvas dự phòng", e); } catch (e2) {} }
    }
    return origUltPlay(el, opts);
  };

  // nạp trước asset của nhân vật đang dùng + đòn quái (Yêu Thú Trảo Kích) khi vào trận (không nạp asset của 22 nhân vật)
  if (typeof gDrawBattle === 'function') {
    const orig = gDrawBattle;
    gDrawBattle = function () { const r = orig.apply(this, arguments); try { V.preload(curChar()); if (V.has('monster')) V.preload('monster'); } catch (e) {} return r; };
  }
  const idle = window.requestIdleCallback || (f => setTimeout(f, 1500));
  idle(() => { try { if (V.has(curChar())) V.preload(curChar()); if (V.has('monster')) V.preload('monster'); } catch (e) {} });

  // bảng thử hiệu ứng: chỉ khi URL có ?vfx=1
  try {
    if (/[?&]vfx=1\b/.test(location.search)) {
      const s = document.createElement('script'); s.src = 'vfx/vfx-preview.js?v=' + (window.VFX_VER || ''); document.body.appendChild(s);
    }
  } catch (e) {}
})();
