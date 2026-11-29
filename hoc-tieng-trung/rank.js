// ============================================================
//  BẢNG THIÊN KIÊU: top 10 tu vi toàn server (tab 🏆 Thiên Kiêu)
//    - Top tuần / Top tháng: tu vi KIẾM ĐƯỢC trong tuần (Thứ Hai 00:00) / tháng này, giờ UTC+7.
//    - Toàn server: tổng tu vi hiện tại (cảnh giới + tiến độ).
//  Nạp SAU cloud.js (cần CL, cloudPush, save đã được bọc).
//  Firestore: rank/{uid} = { name, acc, char, xp, realm, w: { k<yyyymmdd thứ Hai>: tu vi tuần }, m: { k<yyyymm>: tu vi tháng }, ts }
//    Mỗi lần ghi thay cả tài liệu, nên w và m chỉ giữ đúng 1 khóa của tuần / tháng hiện tại.
//    Truy vấn: orderBy('xp' | 'w.k…' | 'm.k…', 'desc').limit(10): chỉ đọc 10 tài liệu, dùng chỉ mục tự động (không cần tạo chỉ mục ghép).
//  Tu vi kiếm được theo dõi trong S.rk = { x: tu vi lần lưu trước, wk, w, mk, m } (riêng từng nhân vật).
//  Mọi tên toàn cục ở đây dùng tiền tố rk/RK.
// ============================================================
const RK_CFG = { n: 10, cache: 60000, gap: 30000 };
const RK = { view: 'w', cache: {}, last: '', lastAt: 0, busy: false };
const rkCol = () => CL.db.collection('rank');
const rkCan = () => typeof CL !== 'undefined' && CL.ok && CL.user;
const rkNow = () => new Date(Date.now() + 7 * 3600e3); // đọc bằng getUTC* = giờ UTC+7
const rk2 = n => String(n).padStart(2, '0');
function rkWeekStart() { const t = rkNow(), d = (t.getUTCDay() + 6) % 7; return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - d)); }
const rkWk = () => { const m = rkWeekStart(); return 'k' + m.getUTCFullYear() + rk2(m.getUTCMonth() + 1) + rk2(m.getUTCDate()); };
const rkMk = () => { const t = rkNow(); return 'k' + t.getUTCFullYear() + rk2(t.getUTCMonth() + 1); };

// cập nhật tu vi kiếm được trong tuần / tháng, chạy trước mỗi lần lưu
function rkTrack() {
  if (!S || typeof S.xp !== 'number') return;
  const wk = rkWk(), mk = rkMk(), x = S.xp;
  let r = S.rk;
  if (!r || typeof r.x !== 'number') { S.rk = { x, wk, w: 0, mk, m: 0 }; return; }
  if (r.wk !== wk) { r.wk = wk; r.w = 0; }
  if (r.mk !== mk) { r.mk = mk; r.m = 0; }
  const d = x - r.x;
  if (d > 0) { r.w += d; r.m += d; }
  r.x = x;
}
const rkGain = () => { rkTrack(); const r = S.rk || {}; return { w: r.wk === rkWk() ? r.w || 0 : 0, m: r.mk === rkMk() ? r.m || 0 : 0 }; };

const rk_save = save;
save = function () { if (!window.__noSave) rkTrack(); rk_save(); };
// nhân vật mới / làm bài xếp trình độ: không tính tu vi nhảy vọt vào bảng tuần / tháng
if (typeof gResetChar === 'function') { const rk_reset = gResetChar; gResetChar = function () { const v = rk_reset.apply(this, arguments); S.rk = null; return v; }; }

function rkDoc() {
  const g = rkGain(), wk = rkWk(), mk = rkMk();
  return {
    name: String((S.hero && S.hero.name) || 'Đạo hữu').slice(0, 20), acc: clName(CL.user).slice(0, 20),
    char: String((S.hero && S.hero.char) || 'kiem').slice(0, 20), xp: Math.max(0, Math.floor(S.xp || 0)),
    realm: realmInfo(S.xp || 0).name, w: { [wk]: g.w }, m: { [mk]: g.m }, ts: Date.now()
  };
}
// ghi bản ghi bảng xếp hạng của mình (chỉ khi có thay đổi, tối đa 1 lần mỗi RK_CFG.gap trừ khi force)
async function rkPush(force) {
  if (!rkCan() || window.__noSave || RK.busy) return;
  const d = rkDoc(), sig = JSON.stringify(Object.assign({}, d, { ts: 0 }));
  if (sig === RK.last) return;
  if (!force && Date.now() - RK.lastAt < RK_CFG.gap) return;
  RK.busy = true;
  try { await rkCol().doc(CL.user.uid).set(d); RK.last = sig; RK.lastAt = Date.now(); RK.cache = {}; }
  catch (e) { console.warn('rank', e.message); }
  RK.busy = false;
}
const rk_push = cloudPush;
cloudPush = async function () { await rk_push.apply(this, arguments); await rkPush(document.visibilityState === 'hidden'); };

async function rkLoad(v, force) {
  const c = RK.cache[v];
  if (!force && c && Date.now() - c.at < RK_CFG.cache) return c.rows;
  const f = v === 'a' ? 'xp' : (v === 'w' ? 'w.' + rkWk() : 'm.' + rkMk());
  const q = await rkCol().orderBy(f, 'desc').limit(RK_CFG.n).get();
  const rows = q.docs.map(x => Object.assign({ id: x.id }, x.data()))
    .map(r => Object.assign(r, { val: v === 'a' ? r.xp : (r[v] || {})[v === 'w' ? rkWk() : rkMk()] || 0 }))
    .filter(r => v === 'a' || r.val > 0);
  RK.cache[v] = { at: Date.now(), rows };
  return rows;
}

const RK_TABS = [['w', '📅 Top tuần'], ['m', '🗓️ Top tháng'], ['a', '🌏 Toàn server']];
const rkMedal = i => ['🥇', '🥈', '🥉'][i] || '<b>' + (i + 1) + '</b>';
function rkRange(v) {
  if (v === 'a') return 'Xếp theo tổng tu vi hiện tại (cảnh giới + tiến độ).';
  const fmt = d => rk2(d.getUTCDate()) + '/' + rk2(d.getUTCMonth() + 1);
  if (v === 'w') { const s = rkWeekStart(), e = new Date(s.getTime() + 6 * 864e5); return `Tu vi kiếm được tuần này (${fmt(s)} – ${fmt(e)}). Làm mới mỗi Thứ Hai 00:00.`; }
  const t = rkNow(); return `Tu vi kiếm được tháng ${t.getUTCMonth() + 1}/${t.getUTCFullYear()}. Làm mới ngày 1 hằng tháng.`;
}
function rkRowHTML(r, i, v) {
  const me = rkCan() && r.id === CL.user.uid, img = typeof charImg === 'function' ? charImg(r.char || 'kiem', 'bust') : '';
  return `<div class="item rk-row${me ? ' rk-me' : ''}"><div class="rk-n">${rkMedal(i)}</div>
    ${img ? `<img class="pv" src="${img}" alt="" style="object-fit:cover;padding:0">` : ''}
    <div class="nm"><b>${esc(r.name || 'Đạo hữu')}</b>${me ? ' <span class="mut">(bạn)</span>' : ''}<small>${esc(r.realm || '')}${r.acc ? ' · @' + esc(r.acc) : ''}</small></div>
    <div class="rk-v">${v === 'a' ? '' : '+'}${(r.val || 0).toLocaleString('vi-VN')}<small>tu vi</small></div></div>`;
}

async function vRank(force) {
  if (tab !== 'rank') return go('rank');
  const v = RK.view;
  view.innerHTML = `<div class="card rk" style="text-align:left"><h3 style="margin:0 0 4px">🏆 Bảng Thiên Kiêu</h3>
    <p class="mut" style="margin:0 0 8px">10 đạo hữu tu vi cao nhất toàn server.</p>
    <div class="pills" id="rk-tabs">${RK_TABS.map(([k, n]) => `<button data-rk="${k}" class="${k === v ? 'on' : ''}">${n}</button>`).join('')}</div>
    <p class="mut" style="margin:8px 0;font-size:13px">${rkRange(v)}</p>
    <div id="rk-list" class="mut">${rkCan() ? 'Đang tải…' : ''}</div>
    <div id="rk-mine" class="mut" style="font-size:13px;margin-top:6px"></div>
    <div class="row" style="margin-top:8px">${rkCan() ? '<button id="rk-re">🔄 Làm mới</button>' : '<button class="pri" id="rk-in">☁️ Đăng nhập để xem</button>'}</div></div>`;
  $('#rk-tabs').onclick = e => { const b = e.target.closest('[data-rk]'); if (b) { RK.view = b.dataset.rk; vRank(); } };
  const g = rkGain(), mine = $('#rk-mine');
  mine.innerHTML = `Của bạn: tuần này <b>+${g.w.toLocaleString('vi-VN')}</b> · tháng này <b>+${g.m.toLocaleString('vi-VN')}</b> · tổng <b>${Math.floor(S.xp || 0).toLocaleString('vi-VN')}</b> tu vi (${esc(realmInfo(S.xp || 0).name)})`;
  if (!rkCan()) {
    const l = $('#rk-list'); l.innerHTML = typeof CL !== 'undefined' && CL.ok ? 'Cần đăng nhập tài khoản ☁️ để lên bảng và xem bảng xếp hạng.' : esc((typeof CL !== 'undefined' && CL.err) || 'Bảng xếp hạng cần mở game qua start.bat hoặc link web và có Internet.');
    const b = $('#rk-in'); if (b) b.onclick = () => cloudPanel();
    return;
  }
  $('#rk-re').onclick = () => vRank(true);
  try {
    await rkPush(true); // đưa tu vi mới nhất của mình lên trước khi xem
    const rows = await rkLoad(v, force);
    if (tab !== 'rank' || RK.view !== v) return;
    const l = $('#rk-list'); if (!l) return;
    l.classList.remove('mut');
    l.innerHTML = rows.length ? rows.map((r, i) => rkRowHTML(r, i, v)).join('') : '<p class="mut">Chưa có ai trên bảng. Hãy tu luyện để giành hạng nhất!</p>';
    if (!rows.some(r => r.id === CL.user.uid)) mine.insertAdjacentHTML('beforeend', '<br>Bạn chưa vào top 10 của bảng này. Học và đánh boss để tăng tu vi!');
  } catch (e) {
    const l = $('#rk-list'); if (l) l.innerHTML = `<p class="bad-t">${/permission/i.test(e.message || '') ? 'Firestore chưa cho phép: cần thêm quy tắc "rank" trong Firebase Rules.' : esc(e.message || 'Lỗi không rõ')}</p>`;
  }
}

(function rkStyle() {
  const s = document.createElement('style');
  s.textContent = `.rk-row{gap:10px}.rk-n{width:30px;text-align:center;font-size:22px;flex:none}.rk-n b{font-size:16px;color:var(--mut)}
  .rk-v{text-align:right;font-weight:700;font-size:16px;white-space:nowrap}.rk-v small{display:block;font-weight:400;font-size:11px;color:var(--mut)}
  .rk-me{border-color:var(--gold,var(--ac));box-shadow:0 0 0 2px var(--gold,var(--ac)) inset}`;
  document.head.appendChild(s);
})();
