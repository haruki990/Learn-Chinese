// ============================================================
//  QUẢN TRỊ (admin) + cấu hình chung của server
//  - Ai là admin: tên đăng nhập trong ADM_NAMES (và trong isAdmin() của luật Firestore v5).
//  - Trang quản trị: tab 🧙 Tu tiên → nút "🛡️ Quản trị" (chỉ admin thấy), hoặc bảng ☁️ → "Trang quản trị".
//    1. Tặng linh thạch cho 1 tài khoản hoặc cả server   → gifts/{id}
//    2. Mã đăng ký trong ngày (tạo tài khoản mới cần mã) → config/reg (chỉ admin đọc), cloud.js kiểm tra qua reg/{uid}
//    3. Lịch mở đấu giá (thứ + giờ, thêm phiên đặc biệt)  → config/game.auc, config/game.aucOnce
//    4. Thông báo toàn server                              → notice/{id}
//    5. Chọn boss tuần (tuần này / tuần sau)               → config/game.wb { "<số tuần>": chỉ số GBOSS }
//  Phía người chơi: nhận quà (ghi gclaim/{uid} trước rồi mới cộng 💎, nên mỗi tài khoản chỉ nhận 1 lần),
//  hiện thông báo mới, áp lịch đấu giá + boss tuần.
//  Nạp SAU auction.js (dùng AUC_CFG, TU_SUBS, CL_HOOKS). Mọi tên toàn cục dùng tiền tố adm/ADM.
// ============================================================
// Tài khoản admin (tên đăng nhập). Phải khớp danh sách trong hàm isAdmin() của luật Firestore.
const ADM_NAMES = ['admin', 'haruki990'];
const ADM_CFGKEY = 'zh_srv_cfg', ADM_NSEEN = 'zh_notice_seen';
const ADM_AUC0 = { dow: AUC_CFG.dow, hour: AUC_CFG.hour, min: AUC_CFG.min || 0 };
const ADM = { cfg: {}, un: [], claimed: null, gifts: [], busy: false, again: false, notices: [], uid: '' };
try { ADM.cfg = JSON.parse(localStorage.getItem(ADM_CFGKEY) || '{}') || {}; } catch (e) { ADM.cfg = {}; }
const admCfgDoc = id => CL.db.collection('config').doc(id);
const admNum = (v, lo, hi, d) => { v = Math.floor(+v); return Number.isFinite(v) && v >= lo && v <= hi ? v : d; };
const admTz = ms => new Date(ms + AUC_CFG.tz * 3600e3); // đọc giờ UTC+7 bằng getUTC*
const admDayEnd = () => { const t = admTz(Date.now()); return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + 1) - AUC_CFG.tz * 3600e3 - 1; };
const admFmt = ms => { const t = admTz(ms); return `${String(t.getUTCDate()).padStart(2, '0')}/${String(t.getUTCMonth() + 1).padStart(2, '0')} ${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`; };

// ---------- áp cấu hình server (lịch đấu giá, boss tuần) ----------
function admApply() {
  const c = ADM.cfg || {}, a = c.auc || {};
  AUC_CFG.dow = admNum(a.dow, 0, 6, ADM_AUC0.dow);
  AUC_CFG.hour = admNum(a.hour, 0, 23, ADM_AUC0.hour);
  AUC_CFG.min = admNum(a.min, 0, 59, ADM_AUC0.min);
  AUC_CFG.once = +c.aucOnce || 0;
  if (S.week && S.week.k === gWeekIdx()) gEnsureWeek(); // đổi boss tuần này nếu chưa đánh trận nào
}
function admBossFor(k) { const v = ((ADM.cfg || {}).wb || {})[k]; return Number.isInteger(v) && v >= 0 && v < GBOSS.length ? v : null; }
// boss tuần: admin chọn thì dùng boss đó. Đổi giữa tuần chỉ áp cho người chưa đánh trận nào trong tuần.
const adm_gEnsureWeek = gEnsureWeek;
gEnsureWeek = function () {
  const W = adm_gEnsureWeek(), b = admBossFor(W.k);
  if (b != null && W.boss !== b && !W.battles && !W.dmg && !(typeof GB !== 'undefined' && GB)) {
    W.boss = b;
    if (S.wx && S.wx.k === W.k && !Object.values(S.wx.r || {}).some(x => x.battles || x.dmg)) S.wx = null;
    save();
  }
  return W;
};
admApply();

// ---------- khởi động sau khi đăng nhập ----------
function admBoot(u) {
  ADM.un.forEach(f => f()); ADM.un = []; ADM.uid = u.uid; ADM.claimed = null; CL.admin = false;
  ADM.un.push(admCfgDoc('game').onSnapshot(sn => {
    ADM.cfg = sn.exists ? sn.data() : {}; localStorage.setItem(ADM_CFGKEY, JSON.stringify(ADM.cfg)); admApply();
  }, () => { }));
  ADM.un.push(CL.db.collection('notice').orderBy('ts', 'desc').limit(10).onSnapshot(q => {
    ADM.notices = q.docs.map(d => Object.assign({ id: d.id }, d.data())); admBanner();
    if (gSub === 'adm' && tab === 'hero') admDrawList('notice');
  }, () => { }));
  admGiftsBoot(u).catch(e => console.warn('gifts', e));
  (async () => {
    if (!ADM_NAMES.includes(clName(u).toLowerCase())) return;
    CL.admin = true;
    if (!TU_SUBS.find(x => x[0] === 'adm')) TU_SUBS.push(['adm', '🛡️ Quản trị', () => admPage()]);
    const g = $('#gsub'); if (g && tab === 'hero' && !g.querySelector('[data-sub="adm"]')) g.insertAdjacentHTML('beforeend', `<button data-sub="adm" class="${gSub === 'adm' ? 'on' : ''}">🛡️ Quản trị</button>`);
    if (gSub === 'adm' && tab === 'hero') admPage();
  })();
}
CL_HOOKS.push(admBoot);
if (typeof CL !== 'undefined' && CL.user) admBoot(CL.user);

// ---------- quà linh thạch (người chơi nhận) ----------
async function admGiftsBoot(u) {
  const acc = clName(u).toLowerCase(), ref = CL.db.collection('gclaim').doc(u.uid);
  const sn = await ref.get();
  if (ADM.uid !== u.uid) return;
  ADM.claimRef = ref; ADM.claimed = (sn.exists && sn.data().ids) || {};
  ADM.un.push(CL.db.collection('gifts').where('to', 'in', [acc, '*']).limit(100).onSnapshot({ includeMetadataChanges: true }, q => {
    ADM.gifts = q.docs.filter(d => !d.metadata.hasPendingWrites).map(d => Object.assign({ id: d.id }, d.data())); admClaim(); // bỏ quà chưa được máy chủ xác nhận
  }, e => console.warn('gifts', e)));
}
async function admClaim() {
  if (ADM.busy) { ADM.again = true; return; }
  ADM.busy = true;
  do {
    ADM.again = false;
    const uid = ADM.uid, list = ADM.gifts.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0));
    for (const g of list) {
      if (!ADM.claimed || ADM.claimed[g.id] || (g.exp && g.exp < Date.now()) || !(g.ls > 0)) continue;
      try { await ADM.claimRef.set({ ids: { [g.id]: Date.now() } }, { merge: true }); } catch (e) { continue; }
      if (ADM.uid !== uid) break;
      ADM.claimed[g.id] = Date.now();
      S.ls += g.ls; save(); if (typeof header === 'function') header();
      admPopup(`🎁 Quà từ admin: <b>+${g.ls} 💎 linh thạch</b>${g.to === '*' ? ' (toàn server)' : ''}${g.msg ? `<br><i>${esc(g.msg)}</i>` : ''}`);
    }
  } while (ADM.again);
  ADM.busy = false;
}
function admPopup(html) {
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
  ov.innerHTML = `<div class="card" style="max-width:360px;width:100%;margin:0;text-align:center"><div style="font-size:42px">🎁</div><p>${html}</p><button class="pri">Nhận</button></div>`;
  ov.querySelector('button').onclick = () => ov.remove();
  document.body.appendChild(ov);
}

// ---------- thông báo toàn server (người chơi thấy) ----------
function admBanner() {
  const seen = +localStorage.getItem(ADM_NSEEN) || 0, n = ADM.notices.find(x => (x.ts || 0) > seen && Date.now() - (x.ts || 0) < 7 * 864e5);
  let b = document.getElementById('adm-nb');
  if (!n) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'adm-nb'; b.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:65;max-width:min(560px,94vw);width:max-content;padding:10px 14px;border-radius:12px;border:2px solid #e0b84f;background:var(--card);color:var(--tx);box-shadow:0 4px 18px rgba(0,0,0,.4);display:flex;gap:10px;align-items:flex-start;text-align:left'; document.body.appendChild(b); }
  b.innerHTML = `<span style="font-size:22px">📢</span><div style="flex:1"><b>Thông báo</b> <span class="mut" style="font-size:12px">${admFmt(n.ts)}</span><div style="white-space:pre-wrap">${esc(n.t)}</div></div><button style="margin:0;padding:3px 10px">Đã đọc</button>`;
  b.querySelector('button').onclick = () => { localStorage.setItem(ADM_NSEEN, String(n.ts)); admBanner(); };
}

// ---------- trang quản trị ----------
const admBack = () => tmBack();
function admPage() {
  if (!CL.admin) { view.innerHTML = `<div class="card">Chỉ tài khoản admin mới vào được trang này.</div><div class="row"><button id="adm-bk">← Về Tu tiên</button></div>`; $('#adm-bk').onclick = admBack; return; }
  const k = gWeekIdx(), c = ADM.cfg || {}, wb = c.wb || {}, def = i => ((i % GBOSS.length) + GBOSS.length) % GBOSS.length;
  const bossSel = (id, wk) => `<select id="${id}" style="width:100%"><option value="">Mặc định (xoay vòng): ${esc(GBOSS[def(wk)].n)}</option>${GBOSS.map((b, i) => `<option value="${i}" ${wb[wk] === i ? 'selected' : ''}>${esc(b.n)} ${b.h} · ${esc(b.el)}</option>`).join('')}</select>`;
  const once = +c.aucOnce || 0, onceVal = once ? admTz(once).toISOString().slice(0, 16) : '';
  view.innerHTML = `<div class="card" style="text-align:left"><h3 style="margin:0">🛡️ Trang quản trị</h3><p class="mut" style="margin:4px 0 0">Đăng nhập: <b>${esc(clName(CL.user))}</b>. Mọi giờ trên trang này là giờ Việt Nam (UTC+7).</p></div>

  <div class="card" style="text-align:left"><b>💎 Tặng linh thạch</b>
    <p class="mut" style="margin:4px 0 6px;font-size:13px">Người nhận được quà khi đang online hoặc lần đăng nhập tới (cộng vào nhân vật đang chơi, mỗi tài khoản nhận 1 lần).</p>
    <label style="display:flex;gap:6px;align-items:center;margin:4px 0"><input type="checkbox" id="adm-gall" style="width:auto;margin:0"> Toàn server (mọi tài khoản)</label>
    <input id="adm-gto" maxlength="20" placeholder="Tên tài khoản nhận quà" autocapitalize="off" spellcheck="false">
    <div style="display:flex;gap:6px"><input id="adm-gls" type="number" min="1" max="10000000" placeholder="Số linh thạch" style="flex:1"><input id="adm-gexp" type="number" min="1" max="60" value="7" title="Số ngày còn nhận được" style="width:90px"></div>
    <div class="mut" style="font-size:12px;margin:-4px 0 4px">Ô nhỏ: số ngày quà còn hạn nhận.</div>
    <input id="adm-gmsg" maxlength="120" placeholder="Lời nhắn (không bắt buộc)">
    <div class="row"><button class="pri" id="adm-gsend">🎁 Gửi quà</button></div>
    <div id="adm-glist" class="mut" style="font-size:13px">Đang tải…</div></div>

  <div class="card" style="text-align:left"><b>🔑 Mã đăng ký trong ngày</b>
    <p class="mut" style="margin:4px 0 6px;font-size:13px">Người tạo tài khoản mới phải nhập đúng mã này. Mã hết hạn lúc 23:59 hôm nay. Tài khoản cũ không cần mã.</p>
    <div id="adm-rcur" class="mut">Đang tải…</div>
    <div style="display:flex;gap:6px"><input id="adm-rcode" maxlength="20" placeholder="Mã mới (4–20 ký tự chữ/số)" style="flex:1;text-transform:uppercase" autocapitalize="characters" spellcheck="false"><button id="adm-rrand" style="margin:0">🎲</button></div>
    <div class="row"><button class="pri" id="adm-rsave">Lưu mã hôm nay</button><button id="adm-roff">Khóa đăng ký</button></div></div>

  <div class="card" style="text-align:left"><b>🔨 Lịch đấu giá</b>
    <p class="mut" style="margin:4px 0 6px;font-size:13px">Phiên kế tiếp: <b>${aucFmtWhen(aucSlot().start)}</b> · lịch hằng tuần hiện tại: <b>${aucSchedTxt()}</b></p>
    <div style="display:flex;gap:6px"><select id="adm-adow" style="flex:1">${AUC_DOW.map((d, i) => `<option value="${i}" ${AUC_CFG.dow === i ? 'selected' : ''}>${d}</option>`).join('')}</select>
      <input id="adm-atime" type="time" value="${String(AUC_CFG.hour).padStart(2, '0')}:${String(AUC_CFG.min || 0).padStart(2, '0')}" style="width:130px"></div>
    <div class="row"><button class="pri" id="adm-asave">Lưu lịch hằng tuần</button><button id="adm-adef">Về mặc định (Thứ Tư 15:00)</button></div>
    <div style="margin-top:6px"><b style="font-size:14px">Phiên đặc biệt</b> <span class="mut" style="font-size:12px">(mở thêm 1 phiên vào thời điểm bất kỳ, trước phiên hằng tuần)</span></div>
    <div style="display:flex;gap:6px"><input id="adm-aonce" type="datetime-local" value="${onceVal}" style="flex:1"><button id="adm-aoset" style="margin:0">Đặt</button><button id="adm-aoclr" style="margin:0" ${once ? '' : 'disabled'}>Bỏ</button></div></div>

  <div class="card" style="text-align:left"><b>📢 Thông báo toàn server</b>
    <textarea id="adm-ntxt" maxlength="300" rows="3" placeholder="Nội dung thông báo (tối đa 300 ký tự)" style="width:100%;box-sizing:border-box"></textarea>
    <div class="row"><button class="pri" id="adm-nsend">📢 Gửi thông báo</button></div>
    <div id="adm-nlist" class="mut" style="font-size:13px"></div></div>

  <div class="card" style="text-align:left"><b>👹 Boss tuần</b>
    <p class="mut" style="margin:4px 0 6px;font-size:13px">Đổi boss tuần này chỉ áp cho người chưa đánh trận nào trong tuần; người đã đánh giữ boss cũ đến hết tuần.</p>
    <div style="margin:4px 0">Tuần này (còn ${gDaysLeft()} ngày)</div>${bossSel('adm-b0', k)}
    <div style="margin:8px 0 4px">Tuần sau</div>${bossSel('adm-b1', k + 1)}
    <div class="row"><button class="pri" id="adm-bsave">Lưu boss tuần</button></div></div>
  <div class="row"><button id="adm-bk">← Về Tu tiên</button></div>`;
  tuNavMount();
  $('#adm-bk').onclick = admBack;
  const busy = async (btn, fn) => { btn.disabled = true; try { await fn(); } catch (e) { toast(admErr(e)); } btn.disabled = false; };
  const setGame = (data, okMsg) => admCfgDoc('game').set(data, { merge: true }).then(() => { toast(okMsg); setTimeout(admPage, 300); });

  // quà
  const allBox = $('#adm-gall'); allBox.onchange = () => { $('#adm-gto').disabled = allBox.checked; };
  $('#adm-gsend').onclick = e => busy(e.target, async () => {
    const all = allBox.checked, to = all ? '*' : $('#adm-gto').value.trim().toLowerCase(), ls = Math.floor(+$('#adm-gls').value), days = admNum($('#adm-gexp').value, 1, 60, 7), msg = $('#adm-gmsg').value.trim().slice(0, 120);
    if (!all && !/^[a-z0-9_.-]{3,20}$/.test(to)) return toast('Nhập tên tài khoản nhận quà (hoặc chọn Toàn server).');
    if (!(ls > 0 && ls <= 1e7)) return toast('Số linh thạch từ 1 đến 10.000.000.');
    let warn = '';
    if (!all) { const q = await CL.db.collection('reg').where('acc', '==', to).limit(1).get(); if (q.empty) warn = ' (chưa thấy tài khoản này kích hoạt, quà vẫn chờ khi họ đăng nhập)'; }
    if (!confirmBox(`Gửi ${ls} 💎 cho ${all ? 'TOÀN SERVER' : to}?`)) return;
    await CL.db.collection('gifts').add({ to, ls, msg, ts: Date.now(), exp: Date.now() + days * 864e5, by: clName(CL.user) });
    toast('🎁 Đã gửi quà' + warn); $('#adm-gls').value = ''; $('#adm-gmsg').value = ''; admDrawList('gifts');
  });
  admDrawList('gifts');

  // mã đăng ký
  const drawReg = d => { const ok = d && d.code && d.exp > Date.now(); $('#adm-rcur').innerHTML = ok ? `Mã hiện tại: <b style="font-size:20px;letter-spacing:2px;user-select:all">${esc(d.code)}</b> · hết hạn ${admFmt(d.exp)}` : '<span class="bad-t">Chưa có mã còn hạn: hiện không ai tạo được tài khoản mới.</span>'; };
  admCfgDoc('reg').get().then(sn => drawReg(sn.exists ? sn.data() : null)).catch(e => { $('#adm-rcur').textContent = admErr(e); });
  $('#adm-rrand').onclick = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]; $('#adm-rcode').value = s; };
  $('#adm-rsave').onclick = e => busy(e.target, async () => {
    const code = $('#adm-rcode').value.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,20}$/.test(code)) return toast('Mã cần 4–20 ký tự chữ không dấu hoặc số.');
    const d = { code, exp: admDayEnd(), ts: Date.now(), by: clName(CL.user) };
    await admCfgDoc('reg').set(d); drawReg(d); $('#adm-rcode').value = ''; toast('🔑 Đã lưu mã đăng ký hôm nay');
  });
  $('#adm-roff').onclick = e => busy(e.target, async () => { const d = { code: '-', exp: 0, ts: Date.now(), by: clName(CL.user) }; await admCfgDoc('reg').set(d); drawReg(d); toast('Đã khóa tạo tài khoản mới'); });

  // lịch đấu giá
  $('#adm-asave').onclick = e => busy(e.target, async () => {
    const [h, m] = ($('#adm-atime').value || '15:00').split(':').map(Number);
    await setGame({ auc: { dow: +$('#adm-adow').value, hour: admNum(h, 0, 23, 15), min: admNum(m, 0, 59, 0) } }, '🔨 Đã lưu lịch đấu giá');
  });
  $('#adm-adef').onclick = e => busy(e.target, () => setGame({ auc: Object.assign({}, ADM_AUC0) }, 'Đã đặt lại lịch mặc định'));
  $('#adm-aoset').onclick = e => busy(e.target, async () => {
    const v = $('#adm-aonce').value; if (!v) return toast('Chọn ngày giờ cho phiên đặc biệt.');
    const ms = Date.parse(v + ':00Z') - AUC_CFG.tz * 3600e3; // ô nhập hiểu là giờ Việt Nam
    if (!(ms > Date.now() + 60e3)) return toast('Thời điểm phải ở tương lai.');
    if (ms >= aucSlot().start && aucSlot().start > Date.now()) toast('Lưu ý: phiên đặc biệt sau phiên hằng tuần kế tiếp sẽ chỉ hiện khi phiên tuần đã xong.');
    await setGame({ aucOnce: ms }, '🔨 Đã đặt phiên đặc biệt ' + aucFmtWhen(ms));
  });
  $('#adm-aoclr').onclick = e => busy(e.target, () => setGame({ aucOnce: 0 }, 'Đã bỏ phiên đặc biệt'));

  // thông báo
  $('#adm-nsend').onclick = e => busy(e.target, async () => {
    const t = $('#adm-ntxt').value.trim(); if (!t) return toast('Nhập nội dung thông báo.');
    await CL.db.collection('notice').add({ t: t.slice(0, 300), ts: Date.now(), by: clName(CL.user) });
    $('#adm-ntxt').value = ''; toast('📢 Đã gửi thông báo cho cả server');
  });
  admDrawList('notice');

  // boss tuần
  $('#adm-bsave').onclick = e => busy(e.target, async () => {
    const del = firebase.firestore.FieldValue.delete(), wbNew = {};
    Object.keys(wb).forEach(x => { if (+x < k) wbNew[x] = del; }); // dọn các tuần cũ
    [['adm-b0', k], ['adm-b1', k + 1]].forEach(([id, wk]) => { const v = $('#' + id).value; wbNew[wk] = v === '' ? del : +v; });
    await setGame({ wb: wbNew }, '👹 Đã lưu boss tuần');
  });
}
function admDrawList(kind) {
  if (kind === 'notice') {
    const el = $('#adm-nlist'); if (!el) return;
    el.innerHTML = ADM.notices.length ? '<div style="margin-top:6px">Đã gửi gần đây:</div>' + ADM.notices.map(n => `<div style="display:flex;gap:6px;align-items:flex-start;margin:4px 0;padding:4px 0;border-top:1px solid var(--bd)"><div style="flex:1;white-space:pre-wrap">${admFmt(n.ts)} · ${esc(n.t)}</div><button data-del="${n.id}" style="margin:0;padding:2px 8px">Xóa</button></div>`).join('') : '';
    el.onclick = ev => { const b = ev.target.closest('[data-del]'); if (b) { b.disabled = true; CL.db.collection('notice').doc(b.dataset.del).delete().catch(e => toast(admErr(e))); } };
    return;
  }
  const el = $('#adm-glist'); if (!el) return;
  CL.db.collection('gifts').orderBy('ts', 'desc').limit(15).get().then(q => {
    if (!$('#adm-glist')) return;
    el.innerHTML = q.empty ? 'Chưa gửi quà nào.' : '<div style="margin-top:6px">Quà đã gửi gần đây:</div>' + q.docs.map(d => { const g = d.data(), live = !g.exp || g.exp > Date.now(); return `<div style="display:flex;gap:6px;align-items:center;margin:3px 0;padding-top:3px;border-top:1px solid var(--bd)"><div style="flex:1">${admFmt(g.ts)} · <b>${g.to === '*' ? 'Toàn server' : esc(g.to)}</b> +${g.ls} 💎${g.msg ? ' · ' + esc(g.msg) : ''} · ${live ? 'còn hạn tới ' + admFmt(g.exp) : 'hết hạn'}</div>${live ? `<button data-del="${d.id}" style="margin:0;padding:2px 8px" title="Người chưa nhận sẽ không nhận được nữa">Thu hồi</button>` : ''}</div>`; }).join('');
    el.onclick = ev => { const b = ev.target.closest('[data-del]'); if (b) { b.disabled = true; CL.db.collection('gifts').doc(b.dataset.del).delete().then(() => admDrawList('gifts')).catch(e => toast(admErr(e))); } };
  }).catch(e => { el.textContent = admErr(e); });
}
const admErr = e => /permission/i.test(e && e.message || '') ? 'Firestore từ chối: cần dán luật Firestore v5 trong Firebase.' : (e && e.message) || 'Lỗi không rõ';
// hộp xác nhận nhẹ (tránh confirm() chặn trình duyệt khi thử tự động: window.ADM_NOCONFIRM)
const confirmBox = t => window.ADM_NOCONFIRM ? true : window.confirm(t);
