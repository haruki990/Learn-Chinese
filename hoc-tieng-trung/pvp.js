// ============================================================
//  LUẬN KIẾM ĐÀI: PvP 1 đấu 1 theo thời gian thực (Firebase). Nạp SAU sect.js.
//  - Hai người (đã đăng nhập ☁️) nhập cùng mã phòng. Mỗi lượt cả hai thấy CÙNG MỘT câu hỏi.
//  - Ai trả lời ĐÚNG TRƯỚC thì được đánh. Ai đúng trước do Firestore quyết: câu trả lời ghi bằng transaction,
//    luật Firestore chỉ cho ghi người thắng lượt (win) khi win còn trống => bản ghi đầu tiên tới máy chủ thắng,
//    không dựa vào đồng hồ của từng máy.
//  - Sai: mất lượt trả lời câu đó (đối thủ vẫn được trả lời). Cả hai sai hoặc hết giờ: không ai đánh.
//  - Mỗi đòn trúng +1 nộ, KHÔNG cần đúng liên tiếp, trả lời sai không mất nộ. Nộ 5 = chiêu thức, nộ 10 = tuyệt kỹ
//    (thanh nộ 10 ô giống trận boss), sau 10 quay về 0.
//  - Đối thủ đứng bên trái, ảnh và hiệu ứng chiêu của đối thủ được lật ngang (VFX mirror) để đánh từ trái sang phải.
//  Phòng là tài liệu pvp/{mã}:
//    { phase:'lobby'|'fight'|'done', fid, round, bg, lv, q:{stem,o[],ok,ex,w,so,sa}, win:null|uid|'x', ans:{uid:'ok'|'no'},
//      ev:{r,by,k:'atk'|'skill'|'ult'|'none',dmg,crit}, hp:{uid}, mx:{uid}, rg:{uid}, res:{w,fid,ff}, ts,
//      p:{ uid:{name,char,lv,ri,xp,cp,st:{hp,atk,def,crit},ready,seen} } }
// ============================================================
const PV_CFG = {
  qSec: 15,            // giây cho mỗi câu
  hpMul: 1.2,          // máu PvP = HP chỉ số × hpMul
  ev: 5,               // nộ 5 = chiêu thức, 10 = tuyệt kỹ
  mul: { atk: 1, skill: 2, ult: 3.5 },
  floor: { atk: .04, skill: .08, ult: .14 }, // sát thương tối thiểu (× máu tối đa đối thủ) để người yếu hơn vẫn thắng được nhờ trả lời nhanh
  cap: { atk: .3, skill: .4, ult: .5 },      // tối đa mỗi đòn (× máu tối đa đối thủ)
  delay: { atk: 1500, skill: 2500, ult: 3500, none: 1700 }, // chờ sau mỗi lượt cho xong hiệu ứng rồi mới ra câu mới
  idleMs: 25000,       // không thấy tín hiệu quá lâu = rời phòng (đang đấu thì xử thua)
  beatMs: 5000,
  rewardsPerDay: 5,
  win: { ls: 40, xp: 30 }, lose: { ls: 10, xp: 10 }, perCorrectXp: 5
};
let PV = null;
const pvRef = room => CL.db.collection('pvp').doc(room);
const pvSt = () => { if (!S.pvp || typeof S.pvp !== 'object') S.pvp = { w: 0, l: 0, done: [] }; if (!Array.isArray(S.pvp.done)) S.pvp.done = []; return S.pvp; };
function pvMe() {
  const st = gStats();
  return { name: (S.hero.name || 'Đạo hữu').slice(0, 20), char: S.hero.char || 'kiem', lv: S.level || 1, ri: realmInfo(S.xp).ri, xp: S.xp, cp: gCP(st),
    st: { hp: Math.round(st.hp), atk: Math.round(st.atk), def: Math.round(st.def), crit: st.crit || 0 }, seen: Date.now() };
}
const pvAct = (d, now) => Object.entries((d && d.p) || {}).filter(([, v]) => v && (now || Date.now()) - (v.seen || 0) < PV_CFG.idleMs);
const pvOpp = d => { const k = Object.keys((d && d.p) || {}).find(k => k !== CL.user.uid); return k ? Object.assign({ uid: k }, d.p[k]) : null; };
const pvKind = rg => rg % (PV_CFG.ev * 2) === 0 ? 'ult' : rg % PV_CFG.ev === 0 ? 'skill' : 'atk';

// câu hỏi chung: người ghi lượt mới tạo câu theo cấp HSK thấp hơn của hai người
function pvMakeQ(lv) {
  const L0 = S.level; S.level = lv || 1; let q;
  try { q = gQuestion(); } finally { S.level = L0; }
  const w = q.word && q.word.id ? { id: q.word.id, h: q.word.h, p: q.word.p, m: q.word.m } : null;
  return { stem: q.stem, o: q.opts.map(o => o.label), ok: q.opts.findIndex(o => o.ok), ex: q.expl || '', w, so: !!q.speakOnShow, sa: !!q.speakOnAnswer };
}
// sát thương: chỉ số người đánh vs người đỡ, khắc hệ ×1.2 / bị khắc ×0.85, có sàn và trần theo máu tối đa đối thủ
function pvDmg(a, b, k) {
  const A = a.st || {}, B = b.st || {}, mxB = Math.round((B.hp || 100) * PV_CFG.hpMul);
  let d = (A.atk || 10) * (.9 + Math.random() * .2), crit = false;
  if (Math.random() * 100 < (A.crit || 0)) { d *= 1.6; crit = true; }
  d *= PV_CFG.mul[k];
  const ea = gElOf(a.char || 'kiem'), eb = gElOf(b.char || 'kiem');
  if (GEL[ea] && GEL[ea].k.includes(eb)) d *= 1.2; else if (GEL[eb] && GEL[eb].k.includes(ea)) d *= .85;
  d = Math.max(d * .25, d - (B.def || 0) * .5);
  d = Math.max(d, mxB * PV_CFG.floor[k] * (crit ? 1.3 : 1));
  return { dmg: Math.round(Math.min(d, mxB * PV_CFG.cap[k])), crit };
}

// ---------- Firestore ----------
async function pvJoin(room) {
  const ref = pvRef(room), uid = CL.user.uid, me = Object.assign(pvMe(), { ready: false });
  await CL.db.runTransaction(async tx => {
    const sn = await tx.get(ref), d = sn.data(), now = Date.now();
    if (!sn.exists) { tx.set(ref, { phase: 'lobby', fid: 0, round: 0, win: null, bg: Math.floor(Math.random() * GBOSS.length), ts: now, p: { [uid]: me } }); return; }
    const p = d.p || {};
    if (p[uid]) { tx.update(ref, { [`p.${uid}`]: Object.assign({}, me, { ready: d.phase === 'lobby' ? false : !!p[uid].ready }), ts: now }); return; }
    if (Object.keys(p).length < 2) { tx.update(ref, { [`p.${uid}`]: me, ts: now }); return; }
    if (now - (d.ts || 0) > 120000) { tx.set(ref, { phase: 'lobby', fid: d.fid || 0, round: (d.round || 0) + 1, win: null, bg: d.bg || 0, ts: now, p: { [uid]: me } }); return; } // phòng bỏ hoang: nhận lại
    throw new Error('FULL');
  });
}
const pvTx = fn => CL.db.runTransaction(async tx => { const ref = pvRef(PV.room), x = (await tx.get(ref)).data(); if (x) { const up = fn(x); if (up) tx.update(ref, Object.assign(up, { ts: Date.now() })); } });
function pvBeat() {
  if (!PV || !CL.user) return;
  const uid = CL.user.uid, now = Date.now(), d = PV.d;
  const up = { [`p.${uid}.seen`]: now, ts: now };
  // phòng chờ: dọn người đã rời (đóng tab) để người khác vào được
  if (d && d.phase !== 'fight') Object.entries(d.p || {}).forEach(([k, v]) => { if (k !== uid && now - ((v && v.seen) || 0) > PV_CFG.idleMs * 2) up[`p.${k}`] = firebase.firestore.FieldValue.delete(); });
  pvRef(PV.room).update(up).catch(() => {});
  // lượt đã xong mà chưa sang câu mới (lần ghi trước lỗi): thử lại
  if (d && d.phase === 'fight' && d.win && PV.evDone === d.round && PV.resAt && now - PV.resAt > (PV.wait || 2000) + 3000) pvAdvance(d.round);
  if (d && d.phase === 'fight' && !d.win && PV.r === d.round && PV.qAt && now - PV.qAt > PV_CFG.qSec * 1000 + 4000) pvNoWin(d.round, 1);
  // đang đấu mà đối thủ mất tín hiệu quá lâu: xử thắng
  if (d && d.phase === 'fight') { const o = pvOpp(d); if (o && now - (o.seen || 0) > PV_CFG.idleMs) pvTx(x => x.phase === 'fight' && x.fid === d.fid ? { phase: 'done', res: { w: uid, fid: x.fid, ff: true } } : null).catch(() => {}); }
}
async function pvLeave() {
  const P = PV; pvStop(); if (!P || !CL.user) return;
  const uid = CL.user.uid;
  try {
    await CL.db.runTransaction(async tx => {
      const ref = pvRef(P.room), x = (await tx.get(ref)).data(); if (!x || !x.p || !x.p[uid]) return;
      const rest = Object.keys(x.p).filter(k => k !== uid);
      if (!rest.length) { tx.delete(ref); return; }
      const up = { [`p.${uid}`]: firebase.firestore.FieldValue.delete(), ts: Date.now() };
      if (x.phase === 'fight') Object.assign(up, { phase: 'done', res: { w: rest[0], fid: x.fid, ff: true } }); // bỏ trận = thua
      tx.update(ref, up);
    });
  } catch (e) {}
}
function pvStop() { if (PV) { if (PV.unsub) PV.unsub(); clearInterval(PV.hb); clearInterval(PV.tm); clearTimeout(PV.qt); clearTimeout(PV.at); clearTimeout(PV.rt); } PV = null; }

// ---------- giao diện ----------
const fx_pv_render = render;
render = function () { if (PV) pvLeave(); fx_pv_render(); };
const pv_vFight = vFight;
vFight = function () {
  pv_vFight();
  const anchor = ($('#cp-open') && $('#cp-open').closest('.card')) || view.querySelector('.card'); if (!anchor) return;
  const P = pvSt();
  anchor.insertAdjacentHTML('afterend', `<div class="card" style="text-align:left"><b>⚔️ Luận Kiếm Đài (PvP 1 đấu 1)</b> <span class="mut">· đấu trí với một đạo hữu khác (cần đăng nhập ☁️)</span>
    <p class="mut" style="margin:6px 0">Hai người cùng nhận một câu hỏi, <b>ai trả lời đúng trước thì được đánh</b>. Mỗi đòn trúng +1 nộ (không cần liên tiếp): nộ ${PV_CFG.ev} tung chiêu thức, nộ ${PV_CFG.ev * 2} tung tuyệt kỹ. Hạ máu đối thủ về 0 để thắng.${P.w || P.l ? ` Thành tích: <b>${P.w}</b> thắng · ${P.l} thua.` : ''}</p>
    <div class="row"><button class="pri" id="pv-open">⚔️ Vào Luận Kiếm Đài</button></div></div>`);
  $('#pv-open').onclick = vPvp;
};
function pvCss() {
  if (document.getElementById('pvp-css')) return;
  const s = document.createElement('style'); s.id = 'pvp-css';
  s.textContent = `.gbs.pvp .gbw .ar-b{left:2%;width:42%}
.gbs.pvp .ar-b .ar-i{animation:arBob 2.1s ease-in-out infinite}
.gbs.pvp .ar-b .ar-i img{object-fit:contain;transform:none;filter:drop-shadow(0 6px 8px rgba(0,0,0,.55))}
.gbs.pvp .gbw-hb .gbw-rage{flex-direction:row}.gbs.pvp .gbw-hb .gbw-rl{text-align:left}
.pv-st{font-size:13px;min-height:18px;margin-top:6px}
.pv-vs{display:flex;gap:10px;align-items:stretch;margin:8px 0}.pv-vs>div{flex:1;border:1px solid var(--bd);border-radius:12px;padding:8px;text-align:center}
.pv-vs img{width:72px;height:72px;object-fit:contain}.pv-vs .x{flex:0;align-self:center;border:0;font-size:22px;font-weight:800}`;
  document.head.appendChild(s);
}
function vPvp() {
  if (PV) pvLeave();
  if (typeof CL === 'undefined' || !CL.ok) { toast('Luận Kiếm Đài cần mở game qua start.bat hoặc link web và có Internet.'); return; }
  if (!CL.user) { toast('Hãy đăng nhập tài khoản trước để vào Luận Kiếm Đài.'); return cloudPanel(); }
  const P = pvSt();
  view.innerHTML = `<div class="card" style="text-align:left"><h3 style="margin:0 0 6px">⚔️ Luận Kiếm Đài</h3>
    <p class="mut" style="margin:0 0 8px">Bạn và đối thủ nhập cùng một mã phòng (mỗi phòng tối đa 2 người). Đặt mã khó đoán để người lạ không vào nhầm.</p>
    <label class="mut">Mã phòng</label><input id="pv-room" maxlength="12" value="${esc(P.room || '')}" placeholder="vd: kiem123">
    <div class="row"><button class="pri" id="pv-join">Vào phòng</button><button id="pv-back">← Về trận chiến</button></div>
    <div id="pv-err" class="bad-t"></div></div>`;
  $('#pv-back').onclick = () => go('fight');
  $('#pv-room').onkeydown = e => { if (e.key === 'Enter') $('#pv-join').click(); };
  $('#pv-join').onclick = async () => {
    const room = ($('#pv-room').value.trim().replace(/[^A-Za-z0-9_-]/g, '') || 'pk1').slice(0, 12);
    P.room = room; save();
    $('#pv-join').disabled = true;
    try {
      await pvJoin(room);
      PV = { room, d: null, sig: '', r: 0, evDone: 0, fid: 0, doneFid: 0 };
      PV.unsub = pvRef(room).onSnapshot(sn => { if (!PV || PV.room !== room) return; PV.d = sn.data() || null; pvOnSnap(); }, e => { const el = $('#pv-err'); if (el) el.textContent = pvErr(e); });
      PV.hb = setInterval(pvBeat, PV_CFG.beatMs);
    } catch (e) { const el = $('#pv-err'); if (el) el.textContent = pvErr(e); const b = $('#pv-join'); if (b) b.disabled = false; }
  };
}
const pvErr = e => e && e.message === 'FULL' ? 'Phòng này đã đủ 2 người. Hãy chọn mã khác.' : /permission/i.test((e && e.message) || '') ? 'Firestore chưa cho phép Luận Kiếm Đài: cần cập nhật Firebase Rules (khối pvp).' : 'Không vào được phòng: ' + ((e && e.message) || e);

function pvOnSnap() {
  const d = PV.d;
  if (tab !== 'fight') return pvLeave();
  if (!d || !d.p || !d.p[CL.user.uid]) { pvStop(); toast('Bạn đã rời Luận Kiếm Đài.'); return go('fight'); }
  if (d.phase === 'fight') { if (PV.fid !== d.fid) pvStartFight(); return pvSync(); }
  if (d.phase === 'done') {
    if (PV.B && !PV.B.over && PV.fid === d.fid) {
      if (d.ev && d.ev.r === d.round && PV.evDone !== d.round) return pvSync(); // còn phải diễn đòn kết liễu
      if (PV.ending) return; // đang chờ hiệu ứng xong
      return pvEnd(); // đối thủ bỏ trận
    }
    if (PV.showLobby || !PV.B) return pvLobby();
    return;
  }
  pvLobby();
}
function pvCard(p, me) {
  if (!p) return `<div><div style="font-size:40px;opacity:.4">❔</div><div class="mut">Đang chờ đối thủ…</div><div class="mut" style="font-size:12px">Gửi mã phòng cho bạn bè</div></div>`;
  return `<div><img src="${charImg(p.char || 'kiem', 'card')}" alt="" style="${me ? 'transform:scaleX(-1)' : ''}"><div><b>${esc(p.name || 'Đạo hữu')}</b>${me ? ' (bạn)' : ''}</div>
    <div class="mut" style="font-size:12px">${REALMS[p.ri] ? REALMS[p.ri].n : ''} · HSK${p.lv || 1} · ⚔️ ${p.cp || 0}</div>
    <div style="margin-top:4px">${p.ready ? '✅ Sẵn sàng' : '<span class="mut">Chưa sẵn sàng</span>'}</div></div>`;
}
function pvLobby() {
  const d = PV.d, uid = CL.user.uid, me = d.p[uid], opp = pvOpp(d), oppOn = opp && Date.now() - (opp.seen || 0) < PV_CFG.idleMs;
  const sig = JSON.stringify([d.phase, d.res, Object.entries(d.p).map(([k, v]) => [k, v.name, v.char, v.ready, v.cp, v.lv])]);
  if (PV.sig === sig && $('#pv-rd')) return; PV.sig = sig;
  pvCss();
  const last = d.res, P = pvSt();
  view.innerHTML = `<div class="card" style="text-align:left"><b>⚔️ Luận Kiếm Đài · phòng "${esc(PV.room)}"</b>
    <div class="pv-vs">${pvCard(oppOn ? opp : null, false)}<div class="x">VS</div>${pvCard(me, true)}</div>
    <p class="mut" style="margin:4px 0">Câu hỏi theo cấp HSK thấp hơn của hai người${opp ? ` (HSK${Math.min(me.lv || 1, opp.lv || 1)})` : ''}. ${PV_CFG.qSec} giây mỗi câu, sai thì mất lượt câu đó. Thành tích của bạn: ${P.w} thắng · ${P.l} thua.</p>
    ${last && last.w ? `<p>Trận trước: 🏆 <b>${esc((d.p[last.w] || {}).name || 'Đạo hữu')}</b> thắng${last.ff ? ' (đối thủ bỏ trận)' : ''}</p>` : ''}
    <div class="row"><button class="pri" id="pv-rd" ${oppOn ? '' : 'disabled'}>${me.ready ? '⏳ Đang chờ đối thủ… (bấm để hủy)' : '✅ Sẵn sàng'}</button><button id="pv-out">Rời phòng</button></div>
    <div class="pv-st mut" id="pv-ls">${oppOn ? (opp.ready ? 'Đối thủ đã sẵn sàng!' : 'Chờ đối thủ bấm Sẵn sàng…') : ''}</div></div>`;
  $('#pv-out').onclick = () => { pvLeave(); go('fight'); };
  $('#pv-rd').onclick = () => {
    const m = Object.assign(pvMe(), { ready: !me.ready });
    pvRef(PV.room).update({ [`p.${uid}`]: m, ts: Date.now() }).then(() => pvTryStart()).catch(e => toast(pvErr(e)));
  };
  pvTryStart();
}
// cả hai cùng sẵn sàng: bắt đầu trận (ai thấy trước thì ghi, transaction bảo đảm chỉ một lần)
function pvTryStart() {
  const d = PV && PV.d; if (!d || d.phase === 'fight') return;
  const act = pvAct(d); if (act.length !== 2 || !act.every(([, v]) => v.ready)) return;
  pvTx(x => {
    const a = pvAct(x); if (x.phase === 'fight' || a.length !== 2 || !a.every(([, v]) => v.ready)) return null;
    const lv = Math.min(...a.map(([, v]) => v.lv || 1)), up = { phase: 'fight', fid: (x.fid || 0) + 1, round: (x.round || 0) + 1, lv, q: pvMakeQ(lv), win: null, ans: {}, ev: null, res: null, hp: {}, mx: {}, rg: {} };
    Object.keys(x.p).forEach(k => { if (!a.find(([u]) => u === k)) up[`p.${k}`] = firebase.firestore.FieldValue.delete(); });
    a.forEach(([k, v]) => { const m = Math.round(((v.st && v.st.hp) || 100) * PV_CFG.hpMul); up.hp[k] = m; up.mx[k] = m; up.rg[k] = 0; up[`p.${k}.ready`] = false; });
    return up;
  }).catch(() => {});
}
function pvStartFight() {
  const d = PV.d, opp = pvOpp(d); if (!opp) return;
  pvCss();
  PV.fid = d.fid; PV.r = 0; PV.evDone = 0; PV.showLobby = false; PV.ending = false; PV.opp = opp;
  PV.B = { over: false, correct: 0, wrong: 0, hits: 0 };
  const bs = GBOSS[d.bg] || GBOSS[0];
  view.innerHTML = gBattleHTML(bs, { p: 'pv', tm: PV_CFG.qSec + 's', info: `⚔️ Luận Kiếm Đài · ${gElLabel(opp.char || 'kiem')} vs ${gElLabel(S.hero.char || 'kiem')} · HSK${d.lv || 1}`,
    hint: 'Phím 1–4 chọn đáp án · ai đúng trước thì được đánh' });
  const sc = view.querySelector('.gbs'); if (sc) sc.classList.add('pvp');
  const bi = view.querySelector('#ar-b .ar-i'); if (bi) bi.innerHTML = `<img src="${charImg(opp.char || 'kiem', 'card')}" alt="">`;
  const hb = view.querySelector('.gbw-hb');
  if (hb) {
    hb.querySelector('.gbw-nm').innerHTML = `<b>${esc(opp.name || 'Đạo hữu')}</b><span>${REALMS[opp.ri] ? REALMS[opp.ri].n : ''}</span><span class="gbw-v" id="pv-bt"></span>`;
    const sub = hb.querySelector('.gbw-sub'); if (sub) sub.remove();
    hb.insertAdjacentHTML('beforeend', '<div class="gbw-rage" id="pvo-rg"></div><div class="gbw-rl" id="pvo-rl"></div>');
  }
  try { if (window.VFX) { VFX.preload(S.hero.char || 'kiem'); VFX.preload(opp.char || 'kiem'); } } catch (e) {}
  clearInterval(PV.tm);
  PV.tm = setInterval(() => {
    const el = $('#pv-tm'); if (!el || !PV || !PV.B || PV.B.over || !PV.qAt) return;
    const left = PV.locked2 ? 0 : Math.max(0, PV.qAt + PV_CFG.qSec * 1000 - Date.now());
    el.textContent = Math.ceil(left / 1000) + 's'; const tb = $('#pv-tb'); if (tb) tb.style.width = (left / (PV_CFG.qSec * 10)) + '%';
  }, 250);
}
function pvBars() {
  const d = PV.d, uid = CL.user.uid, o = PV.opp && PV.opp.uid; if (!d.hp) return;
  const set = (bar, txt, hp, mx) => { const b = $('#' + bar); if (b) b.style.width = Math.max(0, hp / (mx || 1) * 100) + '%'; const t = $('#' + txt); if (t) t.textContent = Math.max(0, hp) + ' / ' + mx; };
  set('pv-ph', 'pv-pt', Math.max(0, d.hp[uid]), d.mx[uid]); set('pv-bh', 'pv-bt', Math.max(0, d.hp[o]), d.mx[o]);
  gRage('pv', (d.rg || {})[uid] || 0, PV_CFG.ev); gRage('pvo', (d.rg || {})[o] || 0, PV_CFG.ev); // gRage tự lấy số dư theo 10
}
function pvSync() {
  const d = PV.d, B = PV.B; if (!B) return;
  if (PV.r !== d.round && d.phase === 'fight') pvShowQ();
  if (d.win && PV.evDone !== d.round && d.ev && d.ev.r === d.round) pvResolve();
  else if (!d.win && d.phase === 'fight' && PV.opp && (d.ans || {})[CL.user.uid] === 'no' && (d.ans || {})[PV.opp.uid] === 'no') { pvNoWin(d.round); pvBars(); pvAnsNote(); }
  else { pvBars(); pvAnsNote(); }
}
function pvShowQ() {
  const d = PV.d, q = d.q, B = PV.B; PV.r = d.round; PV.mine = null; PV.locked2 = false; PV.qAt = Date.now();
  clearTimeout(PV.qt); clearTimeout(PV.at);
  $('#pv-q').innerHTML = `${q.stem}<div id="pv-o">${q.o.map((o, i) => `<button class="opt" data-i="${i}"><span class="kn">${i + 1}</span>${o}</button>`).join('')}</div><div class="pv-st" id="pv-s"></div>`;
  const sp = $('#gq-spk'); if (sp && q.w) sp.onclick = () => speak(q.w);
  if (q.so && q.w) speak(q.w);
  $('#pv-o').onclick = e => { const b = e.target.closest('.opt'); if (b && PV && PV.mine == null && !PV.locked2 && !B.over) pvAnswer(+b.dataset.i); };
  $('#pv-log').innerHTML = '';
  const r = d.round;
  PV.qt = setTimeout(() => { const x = PV && PV.d; if (x && x.phase === 'fight' && x.round === r && x.win == null) pvNoWin(r, 1); }, PV_CFG.qSec * 1000 + 800);
  pvBars();
}
function pvAnsNote() {
  const d = PV.d, o = PV.opp && PV.opp.uid, s = $('#pv-s'); if (!s || d.win) return;
  const oa = (d.ans || {})[o];
  if (PV.mine === 'no') s.innerHTML = '❌ Bạn trả lời sai, mất lượt câu này' + (oa ? '' : ' · chờ đối thủ…');
  else if (oa === 'no') s.innerHTML = `<span class="mut">${esc(PV.opp.name || 'Đối thủ')} trả lời sai! Cơ hội của bạn</span>`;
}
function pvAnswer(i) {
  const d = PV.d, r = d.round, uid = CL.user.uid, right = i === d.q.ok, btns = [...document.querySelectorAll('#pv-o .opt')];
  PV.mine = right ? 'ok' : 'no';
  btns[i].classList.add(right ? 'ok' : 'no'); if (!right) btns.forEach(b => { b.disabled = true; });
  rpgOnAnswer(right); if (right) PV.B.correct++; else PV.B.wrong++;
  if (d.q.sa && d.q.w) speak(d.q.w);
  pvAnsNote();
  // KHÔNG dùng transaction: một lần ghi thẳng. Luật Firestore chỉ cho ghi win khi win còn trống và ar (lượt của câu trả lời)
  // đúng bằng lượt hiện tại, nên ai tới máy chủ trước thì thắng, lần ghi sau / trả lời muộn bị từ chối nguyên khối (kể cả phần trừ máu).
  const o = PV.opp.uid, ref = pvRef(PV.room), FV = firebase.firestore.FieldValue, now = Date.now();
  if (!right) {
    ref.update({ [`ans.${uid}`]: 'no', ar: r, ts: now }).then(() => {
      const x = PV && PV.d; if (x && x.round === r && x.win == null && (x.ans || {})[o] === 'no') pvNoWin(r);
    }).catch(() => {});
    return;
  }
  const rg = ((d.rg || {})[uid] || 0) + 1, k = pvKind(rg), h = pvDmg(d.p[uid], d.p[o], k);
  ref.update({ win: uid, ar: r, [`ans.${uid}`]: 'ok', [`rg.${uid}`]: FV.increment(1), [`hp.${o}`]: FV.increment(-h.dmg), ev: { r, by: uid, k, dmg: h.dmg, crit: h.crit }, ts: now })
    .catch(e => { if (!/permission/i.test(e.message || '')) toast(pvErr(e)); else console.info('[PvP] đối thủ nhanh hơn', r); }); // bị từ chối = đối thủ đã nhanh hơn
}
const pvNoWin = (r, to) => pvRef(PV.room).update({ win: 'x', ar: r, ev: Object.assign({ r, k: 'none' }, to ? { to: 1 } : {}), ts: Date.now() }).catch(() => {});
// một lượt đã có kết quả: hiện đáp án, diễn đòn, hẹn ra câu mới
function pvResolve() {
  const d = PV.d, ev = d.ev, uid = CL.user.uid, B = PV.B, q = d.q, r = d.round; PV.evDone = r; PV.locked2 = true; clearTimeout(PV.qt);
  const btns = [...document.querySelectorAll('#pv-o .opt')]; btns.forEach(b => { b.disabled = true; }); if (btns[q.ok]) btns[q.ok].classList.add('ok');
  const mine = ev.by === uid, on = esc(PV.opp.name || 'Đối thủ');
  let s = '';
  if (ev.k === 'none') s = ev.to ? '⏳ Hết giờ, không ai trả lời đúng.' : '😶 Cả hai đều sai, không ai được đánh.';
  else if (mine) s = `⚡ Bạn nhanh hơn! ${ev.k === 'ult' ? '🔥 Tuyệt kỹ' : ev.k === 'skill' ? '✨ Chiêu thức' : '⚔️'} -${ev.dmg}${ev.crit ? ' (chí mạng)' : ''}`;
  else s = `💥 ${on} trả lời đúng trước${PV.mine === 'ok' ? ' (bạn chậm hơn một chút)' : ''}: ${ev.k === 'ult' ? 'tuyệt kỹ' : ev.k === 'skill' ? 'chiêu thức' : 'đánh'} -${ev.dmg}`;
  const st = $('#pv-s'); if (st) st.innerHTML = s;
  $('#pv-log').innerHTML = `<div class="mut">${q.ex}</div>`;
  if (mine) B.hits++;
  const show = () => pvBars();
  if (ev.k !== 'none') pvPlay(ev, mine, show); else show();
  const wait = PV_CFG.delay[ev.k] || 1600, dead = Object.keys(d.hp || {}).find(k => d.hp[k] <= 0);
  PV.resAt = Date.now(); PV.wait = wait;
  if (d.phase === 'done' || dead) {
    PV.ending = true;
    if (dead && d.phase === 'fight') { const w = Object.keys(d.hp).find(k => k !== dead); pvTx(x => x.phase === 'fight' && x.fid === d.fid ? { phase: 'done', res: { w, fid: x.fid } } : null).catch(() => {}); }
    PV.rt = setTimeout(() => { if (PV && PV.B === B) pvEnd(); }, wait); return;
  }
  PV.at = setTimeout(() => pvAdvance(r), wait + (mine ? 0 : 300));
}
// sang câu mới (ai tới trước thì ghi; transaction bảo đảm chỉ tăng lượt một lần). Lỗi mạng: nhịp tim sẽ thử lại
function pvAdvance(r) {
  if (!PV) return;
  pvTx(x => x.phase === 'fight' && x.round === r && x.win != null && !Object.values(x.hp || {}).some(h => h <= 0) ? { round: r + 1, q: pvMakeQ(x.lv), win: null, ans: {}, ev: null } : null).catch(() => {});
}
function pvPlay(ev, mine, after) {
  const V = window.VFX, cid = mine ? (S.hero.char || 'kiem') : (PV.opp.char || 'kiem'), kind = ev.k === 'ult' ? 'ultimate' : 'normal';
  if (ev.k !== 'atk' && V && V.playInArena) {
    const pr = V.playInArena(cid, kind, { dmg: ev.dmg, mirror: !mine, noSkip: true });
    if (pr) { const ph = mine ? 'ar-b' : 'ar-p'; pr.then(() => { after(); gArReplay(document.getElementById(ph), 'hit'); }); return; }
  }
  if (mine) { gArenaFx('atk', { dmg: ev.dmg, crit: ev.crit || ev.k !== 'atk' }); if (ev.k !== 'atk') gArSpawn(`<div class="ar-n info" style="color:#ffe27a">${ev.k === 'ult' ? 'Tuyệt kỹ!' : 'Chiêu thức!'}</div>`, 30, 8, 1000); }
  else pvHurt(ev);
  setTimeout(after, 250);
}
// đối thủ (bên trái) đánh mình (bên phải)
function pvHurt(ev) {
  const ar = document.getElementById('ar'), P = document.getElementById('ar-p'), B = document.getElementById('ar-b'); if (!ar) return;
  gArReplay(B, 'lunge');
  setTimeout(() => {
    gArReplay(P, 'hit'); gArSpawn('<div class="ar-sl" style="transform:rotate(35deg)"></div>', 70, 38, 400);
    const big = ev.crit || ev.k !== 'atk'; if (big) gArReplay(ar, 'quake');
    gArSpawn(`<div class="ar-n bad ${big ? 'crit' : ''}">${ev.k === 'ult' ? '<small style="font-size:15px">TUYỆT KỸ</small><br>' : ev.k === 'skill' ? '<small style="font-size:15px">CHIÊU THỨC</small><br>' : ev.crit ? '<small style="font-size:15px">CHÍ MẠNG</small><br>' : ''}-${ev.dmg} HP</div>`, 75, 20);
    const pb = $('#pv-ph'); if (pb) gArReplay(pb.parentElement, 'flash');
    try { if (navigator.vibrate) navigator.vibrate(big ? [60, 40, 90] : 70); } catch (e) {}
  }, 170);
}
function pvEnd() {
  const d = PV.d, uid = CL.user.uid, res = d.res || { w: Object.keys(d.hp || {}).find(k => d.hp[k] > 0), fid: d.fid }, B = PV.B || { correct: 0, wrong: 0, hits: 0 }, P = pvSt();
  B.over = true; PV.doneFid = res.fid; clearTimeout(PV.qt); clearTimeout(PV.at);
  const win = res.w === uid, key = PV.room + ':' + res.fid, lines = [];
  if (!P.done.includes(key) && PV.fid === res.fid) {
    P.done.push(key); P.done = P.done.slice(-30);
    if (win) P.w = (P.w || 0) + 1; else P.l = (P.l || 0) + 1;
    const t = today(); if (P.d !== t) { P.d = t; P.n = 0; }
    if (P.n < PV_CFG.rewardsPerDay && B.correct > 0) { // phải trả lời đúng ít nhất 1 câu (chống vào rồi thoát ngay để lấy thưởng)
      P.n++; const R = win ? PV_CFG.win : PV_CFG.lose, ls = lsGain(R.ls), xp = R.xp + B.correct * PV_CFG.perCorrectXp;
      S.ls += ls; lines.push(`Thưởng: +${ls} 💎 · +${xp} tu vi`); save(); addXP(xp);
    } else { save(); lines.push(`Hôm nay đã nhận đủ ${PV_CFG.rewardsPerDay} lần thưởng Luận Kiếm Đài (vẫn được đấu, chỉ không có thưởng).`); }
  }
  const on = esc((d.p[res.w === uid ? (PV.opp || {}).uid : res.w] || PV.opp || {}).name || 'Đối thủ');
  view.innerHTML = `<div class="card"><div class="han" style="font-size:52px">${win ? '🏆' : '🥀'}</div><h3 style="margin:4px 0">${win ? 'Bạn thắng!' : 'Bạn thua!'}</h3>
    <div class="mean">${win ? (res.ff ? `${on} đã rời trận.` : `Bạn đã đánh bại ${on}.`) : `${on} đã thắng trận này.`}</div>
    <div class="mut" style="margin:6px 0">Đúng ${B.correct} · Sai ${B.wrong} · Ra đòn ${B.hits} lần · Thành tích: ${P.w} thắng · ${P.l} thua</div>
    ${lines.map(l => `<div style="margin:4px 0">${l}</div>`).join('')}</div>
    <div class="row"><button class="pri" id="pv-again">⚔️ Đấu lại</button><button id="pv-out">Rời phòng</button></div>`;
  $('#pv-again').onclick = () => {
    PV.showLobby = true; PV.sig = '';
    pvTx(x => x.phase === 'done' ? { phase: 'lobby', round: (x.round || 0) + 1, win: null } : null).catch(() => {}).then(() => { if (PV && PV.d) pvLobby(); });
  };
  $('#pv-out').onclick = () => { pvLeave(); go('fight'); };
}
