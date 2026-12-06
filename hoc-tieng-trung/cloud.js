// ============================================================
//  LƯU TIẾN ĐỘ LÊN MÂY (Firebase Auth + Firestore)
//  Đăng nhập bằng tên tài khoản + mật khẩu. Mỗi tài khoản có 1 tài liệu saves/{uid}:
//    { data: JSON của S, slots: JSON nhân vật đã lưu, ts: thời điểm lưu, name }
//  Nạp sau features.js. Cần mở game qua http(s) (start.bat hoặc GitHub Pages), không chạy với file://.
// ============================================================
const CLOUD_CFG = {
  apiKey: 'AIzaSyCWwvnL7ijjbvi2ZQckL9sEPTYknDucqR8',
  authDomain: 'learn-chinese-959b8.firebaseapp.com',
  projectId: 'learn-chinese-959b8',
  storageBucket: 'learn-chinese-959b8.firebasestorage.app',
  messagingSenderId: '80058371267',
  appId: '1:80058371267:web:008471c15705e17ac32676'
};
const CLOUD_UIDKEY = 'zh_cloud_uid', CLOUD_SKIP = 'zh_cloud_skip', CLOUD_DELAY = 4000;
// Đăng nhập bằng TÊN TÀI KHOẢN: tên được đổi thành email ẩn <tên>@<CLOUD_DOMAIN> để dùng Firebase Email/Password.
// Không có email thật nên không có chức năng quên mật khẩu.
const CLOUD_DOMAIN = 'hoc-tieng-trung.game';
const clMail = n => n.toLowerCase() + '@' + CLOUD_DOMAIN;
const clName = u => u ? ((u.email || '').endsWith('@' + CLOUD_DOMAIN) ? u.email.slice(0, -CLOUD_DOMAIN.length - 1) : (u.email || u.displayName || '')) : '';
const CL = { ok: false, user: null, ready: false, timer: 0, busy: false, last: 0, err: '' };

function cloudAvail() { return !!window.firebase && /^https?:$/.test(location.protocol); }
function cloudBoot() {
  if (!cloudAvail()) { CL.err = location.protocol === 'file:' ? 'Đăng nhập chỉ chạy khi mở game qua start.bat hoặc link web, không chạy khi nhấp đúp index.html.' : 'Không tải được thư viện Firebase (cần Internet).'; return; }
  try {
    firebase.initializeApp(CLOUD_CFG);
    CL.auth = firebase.auth(); CL.db = firebase.firestore(); CL.ok = true;
    CL.auth.onAuthStateChanged(async u => {
      CL.ready = true;
      if (!u) { CL.user = null; cloudPrompt(); cloudBar(); return; }
      if (!(await cloudReg(u))) { cloudBar(); return; } // chưa kích hoạt: đã đăng xuất, bảng đăng nhập hiện lỗi
      CL.user = u; cloudPull(); cloudBar();
      CL_HOOKS.forEach(f => { try { f(u); } catch (e) { console.error(e); } });
    });
  } catch (e) { CL.err = 'Lỗi khởi tạo Firebase: ' + e.message; }
}
// Các module khác (admin.js…) đăng ký hàm chạy khi đã đăng nhập VÀ tài khoản đã kích hoạt
const CL_HOOKS = [];
// ---------- kích hoạt tài khoản bằng mã đăng ký trong ngày ----------
// reg/{uid} = { acc, ts, code }. Luật Firestore chỉ cho tạo khi code trùng mã admin đặt trong config/reg (còn hạn),
// hoặc tài khoản cũ đã có bản lưu saves/{uid}. Chưa có reg thì mọi dữ liệu online đều bị luật chặn.
async function cloudReg(u) {
  const ref = CL.db.collection('reg').doc(u.uid), code = CL.regCode || '', fresh = CL.regNew;
  CL.regCode = ''; CL.regNew = false;
  try { if ((await ref.get()).exists) return true; }
  catch (e) { if (!/permission/i.test(e.message)) return true; } // mất mạng: cho chơi tiếp, luật vẫn chặn khi ghi
  try { await ref.set({ acc: clName(u).toLowerCase(), ts: Date.now(), code }); return true; }
  catch (e) {
    if (!/permission/i.test(e.message)) return true;
    CL.regErr = code ? 'Mã đăng ký sai hoặc đã hết hạn. Hãy hỏi admin mã của hôm nay.' : 'Tài khoản chưa được kích hoạt: nhập mã đăng ký của hôm nay (hỏi admin) rồi bấm Đăng nhập.';
    if (fresh) { try { await u.delete(); } catch (x) { } } // tài khoản vừa tạo mà sai mã: xóa luôn để tên được dùng lại
    try { await CL.auth.signOut(); } catch (x) { }
    cloudPanel(); return false;
  }
}
const cloudDoc = () => CL.db.collection('saves').doc(CL.user.uid);

// Khi đăng nhập: so sánh bản trên mây với bản trên máy, bản nào mới hơn thì dùng bản đó
async function cloudPull() {
  try {
    const snap = await cloudDoc().get(), linked = localStorage.getItem(CLOUD_UIDKEY) === CL.user.uid;
    if (snap.exists) {
      const d = snap.data();
      // máy này chưa từng gắn với tài khoản này (máy mới / người khác) hoặc bản trên mây mới hơn => lấy bản trên mây
      if (!linked || (d.ts || 0) > (S.__ts || 0) + 1000) {
        const data = JSON.parse(d.data);
        window.__noSave = true;
        localStorage.setItem(KEY, d.data);
        if (d.slots) localStorage.setItem(SLOTKEY, d.slots);
        localStorage.setItem(CLOUD_UIDKEY, CL.user.uid);
        toast('☁️ Đã tải tiến độ của ' + (data.hero && data.hero.name || 'bạn') + ' từ tài khoản');
        setTimeout(() => location.reload(), 600); return;
      }
    }
    localStorage.setItem(CLOUD_UIDKEY, CL.user.uid);
    await cloudPush(); // chưa có bản trên mây, hoặc bản trên máy mới hơn
  } catch (e) { cloudFail(e); }
}
async function cloudPush() {
  if (!CL.user || CL.busy || window.__noSave) return;
  CL.busy = true; clearTimeout(CL.timer);
  try {
    const slots = localStorage.getItem(SLOTKEY) || '', data = JSON.stringify(S);
    const doc = { data, ts: S.__ts || Date.now(), name: (S.hero && S.hero.name) || '' };
    if (data.length + slots.length < 900000) doc.slots = slots; // giới hạn 1MB/tài liệu của Firestore
    await cloudDoc().set(doc);
    CL.last = Date.now(); CL.err = '';
  } catch (e) { cloudFail(e); }
  CL.busy = false; cloudBar();
}
function cloudFail(e) {
  CL.err = /permission|PERMISSION/.test(e.message) ? 'Firestore từ chối quyền ghi: kiểm tra mục Rules trong Firebase.' : /offline|unavailable/i.test(e.message) ? 'Đang mất mạng, sẽ lưu lên mây khi có mạng.' : e.message;
  cloudBar();
}
// mọi lần save() đều ghi mốc thời gian và hẹn đẩy lên mây sau vài giây
const cl_save = save;
save = function () {
  if (window.__noSave) return;
  S.__ts = Date.now(); cl_save();
  if (CL.user) { clearTimeout(CL.timer); CL.timer = setTimeout(cloudPush, CLOUD_DELAY); }
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && CL.user && CL.timer) cloudPush(); });

// ---------- giao diện ----------
function cloudBar() {
  let b = document.getElementById('cl-bar');
  if (!b) { b = document.createElement('button'); b.id = 'cl-bar'; b.style.cssText = 'position:fixed;right:10px;bottom:74px;z-index:50;border-radius:99px;padding:6px 12px;border:1px solid var(--bd);background:var(--card);color:var(--tx);font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.25);cursor:pointer'; b.onclick = cloudPanel; document.body.appendChild(b); }
  b.textContent = CL.user ? (CL.err ? '☁️⚠️ ' : '☁️ ') + (clName(CL.user) || 'Đã đăng nhập') : '☁️ Đăng nhập lưu tiến độ';
}
function cloudPrompt() { if (!sessionStorage.getItem(CLOUD_SKIP)) cloudPanel(); }
function cloudPanel() {
  const old = document.getElementById('cl-ov'); if (old) old.remove();
  const ov = document.createElement('div'); ov.id = 'cl-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
  const u = CL.user;
  ov.innerHTML = `<div class="card" style="max-width:380px;width:100%;text-align:left;margin:0"><h3 style="margin:0 0 6px">☁️ Tài khoản lưu tiến độ</h3>
    ${!CL.ok ? `<p class="bad-t">${esc(CL.err || 'Chưa dùng được đăng nhập.')}</p>`
      : u ? `<p>Đang đăng nhập: <b>${esc(clName(u))}</b></p><p class="mut" style="font-size:11px;margin:-4px 0 6px;user-select:all">UID: ${esc(u.uid)}</p><p class="mut">Tiến độ tự lưu lên mây vài giây sau mỗi thay đổi.${CL.last ? ' Lần lưu gần nhất: ' + new Date(CL.last).toLocaleTimeString() : ''}</p>${CL.err ? `<p class="bad-t">${esc(CL.err)}</p>` : ''}
        <div class="row"><button class="pri" id="cl-now">Lưu ngay</button><button id="cl-out">Đăng xuất</button>${CL.admin ? '<button id="cl-adm">🛡️ Trang quản trị</button>' : ''}</div>`
      : `<p class="mut" style="margin:0 0 8px">Đăng nhập để tiến độ (nhân vật, trang bị, tu vi, tháp…) được lưu theo tài khoản. Sang máy khác chỉ cần đăng nhập là có lại dữ liệu.</p>
        <input id="cl-em" maxlength="20" placeholder="Tên tài khoản (3–20 ký tự: chữ, số, _ . -)" autocomplete="username" autocapitalize="off" spellcheck="false"><input id="cl-pw" type="password" placeholder="Mật khẩu (ít nhất 6 ký tự)" autocomplete="current-password">
        <input id="cl-code" maxlength="20" placeholder="Mã đăng ký hôm nay (chỉ cần khi tạo tài khoản)" autocomplete="off" autocapitalize="characters" spellcheck="false">
        <div class="row"><button class="pri" id="cl-in">Đăng nhập</button><button id="cl-up">Tạo tài khoản</button></div>
        <p class="mut" style="font-size:12px;margin:4px 0 0">Hãy nhớ kỹ mật khẩu: tài khoản không gắn email nên không lấy lại được mật khẩu.</p>`}
    <div id="cl-msg" class="bad-t" style="min-height:18px"></div>
    <div class="row"><button id="cl-x">${u ? 'Đóng' : 'Chơi không cần tài khoản'}</button></div></div>`;
  document.body.appendChild(ov);
  const $$ = id => ov.querySelector('#' + id), msg = t => { $$('cl-msg').textContent = t; };
  const close = () => { sessionStorage.setItem(CLOUD_SKIP, '1'); ov.remove(); };
  $$('cl-x').onclick = close; ov.onclick = e => { if (e.target === ov) close(); };
  const viErr = e => ({ 'auth/invalid-email': 'Tên tài khoản không hợp lệ.', 'auth/missing-password': 'Hãy nhập mật khẩu.', 'auth/weak-password': 'Mật khẩu cần ít nhất 6 ký tự.', 'auth/email-already-in-use': 'Tên này đã có người dùng. Nếu là tài khoản của bạn, hãy bấm Đăng nhập.', 'auth/invalid-credential': 'Sai tên tài khoản hoặc mật khẩu.', 'auth/invalid-login-credentials': 'Sai tên tài khoản hoặc mật khẩu.', 'auth/wrong-password': 'Sai mật khẩu.', 'auth/user-not-found': 'Chưa có tài khoản tên này, hãy bấm Tạo tài khoản.', 'auth/operation-not-allowed': 'Cách đăng nhập này chưa được bật trong Firebase (Authentication → Sign-in method).', 'auth/unauthorized-domain': 'Tên miền này chưa được thêm vào Authorized domains của Firebase.', 'auth/popup-closed-by-user': 'Đã đóng cửa sổ đăng nhập.', 'auth/too-many-requests': 'Thử quá nhiều lần, chờ một lát rồi thử lại.' }[e.code] || e.message);
  const run = p => p.then(() => { ov.remove(); }).catch(e => msg(viErr(e)));
  if (CL.regErr && !u) msg(CL.regErr);
  if (!CL.ok) return;
  if (u) {
    if ($$('cl-adm')) $$('cl-adm').onclick = () => { ov.remove(); gSub = 'adm'; go('hero'); };
    $$('cl-now').onclick = () => cloudPush().then(() => { msg(''); toast('☁️ Đã lưu lên mây'); ov.remove(); });
    $$('cl-out').onclick = async () => { await cloudPush(); await CL.auth.signOut(); localStorage.removeItem(CLOUD_UIDKEY); ov.remove(); toast('Đã đăng xuất. Tiến độ trên máy này vẫn giữ.'); };
    return;
  }
  const nm = () => $$('cl-em').value.trim(), pw = () => $$('cl-pw').value;
  const chk = () => { if (!/^[A-Za-z0-9_.-]{3,20}$/.test(nm())) { msg('Tên tài khoản cần 3–20 ký tự, chỉ gồm chữ không dấu, số, dấu _ . -'); return false; } if (pw().length < 6) { msg('Mật khẩu cần ít nhất 6 ký tự.'); return false; } return true; };
  const code = () => $$('cl-code').value.trim().toUpperCase();
  $$('cl-in').onclick = () => { if (chk()) { CL.regErr = ''; CL.regCode = code(); CL.regNew = false; run(CL.auth.signInWithEmailAndPassword(clMail(nm()), pw())); } };
  $$('cl-up').onclick = () => {
    if (!chk()) return;
    if (!code()) return msg('Cần mã đăng ký của hôm nay để tạo tài khoản (hỏi admin).');
    CL.regErr = ''; CL.regCode = code(); CL.regNew = true; run(CL.auth.createUserWithEmailAndPassword(clMail(nm()), pw()));
  };
  $$('cl-pw').onkeydown = e => { if (e.key === 'Enter') $$('cl-in').click(); };
}

cloudBoot();
cloudBar();
