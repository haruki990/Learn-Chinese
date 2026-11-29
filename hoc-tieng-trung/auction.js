// ============================================================
//  ĐẤU GIÁ TÔNG MÔN: mỗi Thứ Tư 15:00 (giờ Việt Nam / Bangkok, UTC+7) mở một phiên đấu giá trong tông môn.
//  - Phòng chờ mở trước AUC_CFG.lobbyMin phút. Ai vào phòng trước giờ bắt đầu thì được ghi danh.
//  - Đúng giờ bắt đầu phòng KHÓA: người chưa ghi danh không vào được nữa (luật Firestore cũng chặn ghi danh muộn).
//  - Các món lần lượt lên sàn, mỗi món AUC_CFG.lotSec giây. Có người ra giá ở giây cuối thì gia hạn thêm (chống "cướp giây cuối").
//  - Ra giá = linh thạch bị giữ lại ngay. Bị người khác trả cao hơn thì tự hoàn lại. Thắng thì nhận đồ, linh thạch không hoàn.
//  Nạp SAU sect.js (dùng TM, tmCol, tmPage, tmDrawHead, tmSummary, tmSys, tmErr, tmLv, cpMe...). index.html nạp file này bằng "defer".
//  Firestore: sects/{mã}/auction/{yyyy-mm-dd của Thứ Tư}:
//    { wk, start, sid, lv, ri, lots:[lot], roster:{ uid:{name,char,ri,at} }, cur, lotStart, lotEnd, bid:{uid,name,amt,ts}|null, nb, res:[{uid,name,amt}|null], done }
//    lot: { k:'gear', it, base, step } | { k:'cores', n, ... } | { k:'ticket', n, ... } | { k:'bi', b:{id:n}, ... }
//  Linh thạch đang giữ lưu trong S.aucHold["mã|tuần|số món"] = { amt, p? }. S.aucGot = các món đã nhận (chống nhận 2 lần).
//  Mọi tên toàn cục ở đây dùng tiền tố auc/AUC.
// ============================================================
const AUC_CFG = {
  dow: 3, hour: 15, tz: 7, // Thứ Tư (0 = Chủ nhật) lúc 15:00, múi giờ UTC+7
  lobbyMin: 30,            // phòng chờ mở trước giờ bắt đầu 30 phút
  lotSec: 60,              // thời gian mỗi món
  snipeSec: 15,            // ra giá khi còn dưới 15 giây thì đồng hồ quay về 15 giây
  gapSec: 6,               // nghỉ giữa 2 món (hiện người thắng món trước)
  startPct: .5,            // giá khởi điểm đồ = 50% giá cùng loại ở Tiên Phủ
  stepPct: .1, minStep: 5, // bước giá = 10% giá khởi điểm, tối thiểu 5 💎
  expPer: 20,              // mỗi 20 💎 tiêu ở phiên đấu giá: +1 kinh nghiệm tông môn
  showH: 20                // sau giờ bắt đầu vẫn xem kết quả phiên này trong 20 giờ, rồi chuyển sang tuần sau
};
const AUC = { sid: '', wk: '', ref: null, doc: null, un: null, tick: 0, act: 0, busy: false, last: '' };
const aucNow = () => Date.now() + (window.AUC_OFS || 0); // AUC_OFS chỉ dùng khi thử nghiệm
const aucR5 = x => Math.max(5, Math.round(x / 5) * 5);
const aucHold = () => { if (!S.aucHold || typeof S.aucHold !== 'object') S.aucHold = {}; return S.aucHold; };
const aucGot = () => { if (!Array.isArray(S.aucGot)) S.aucGot = []; return S.aucGot; };
const aucKey = (sid, wk, i) => sid + '|' + wk + '|' + i;
const aucCol = sid => tmCol().doc(sid).collection('auction');
const aucFmtLeft = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return d ? `${d} ngày ${h} giờ` : h ? `${h} giờ ${m} phút` : m ? `${m}:${String(x).padStart(2, '0')}` : x + ' giây'; };
// giờ hiển thị theo UTC+7 (không phụ thuộc múi giờ của máy)
const aucFmtWhen = ms => { const t = new Date(ms + AUC_CFG.tz * 3600e3); return `${['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][t.getUTCDay()]} ${String(t.getUTCDate()).padStart(2, '0')}/${String(t.getUTCMonth() + 1).padStart(2, '0')} lúc ${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`; };

// ---------- lịch phiên ----------
// Phiên hiện tại: Thứ Tư gần nhất (theo UTC+7); hết AUC_CFG.showH giờ sau giờ bắt đầu thì chuyển sang Thứ Tư tuần sau.
function aucSlot(now) {
  now = now == null ? aucNow() : now;
  const H = 3600e3, D = 864e5, t = new Date(now + AUC_CFG.tz * H), dow = t.getUTCDay();
  const mid = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - ((dow - AUC_CFG.dow + 7) % 7) * D;
  let start = mid + AUC_CFG.hour * H - AUC_CFG.tz * H;
  if (now >= start + AUC_CFG.showH * H) start += 7 * D;
  return { start, open: start - AUC_CFG.lobbyMin * 60e3, wk: new Date(start + AUC_CFG.tz * H).toISOString().slice(0, 10) };
}
// trạng thái phiên: wait (chưa mở phòng) · lobby (phòng chờ) · live (đang đấu) · done (đã xong)
function aucPhase(slot, d, now) {
  now = now == null ? aucNow() : now;
  if (d && d.done) return 'done';
  if (now < slot.open) return 'wait';
  if (now < slot.start) return 'lobby';
  if (!d || !Object.keys(d.roster || {}).length) return 'done';
  return 'live';
}

// ---------- vật phẩm lên sàn ----------
const AUC_BI = ['bi_reveal', 'bi_power', 'bi_heal', 'bi_guard'];
function aucGear(r, tier, q, finale) {
  const slot = r() < .3 ? 'weapon' : GSLOTS[(r() * GSLOTS.length) | 0], it = gGen(slot, Math.max(1, Math.min(8, tier)), r, q);
  if (finale) { Object.keys(it.st).forEach(s => { it.st[s] = gRoundStat(s, it.st[s] * 1.15); }); it.name += ' (Trấn Phái)'; }
  it.src = 'auc'; delete it.uid;
  const base = aucR5(45 * GT[it.tier - 1].m * GQ[q - 1].m ** 2 * AUC_CFG.startPct * (finale ? 1.5 : 1));
  return { k: 'gear', it, base, finale: !!finale };
}
// 8 món: đồ chỉ số cao xen kẽ vật phẩm đặc biệt, món cuối là "Trấn Phái Chí Bảo". Phẩm đồ theo cảnh giới cao nhất trong tông môn.
function aucMakeLots(seed, ri, lv) {
  const r = gRng(seed), T = gTierForRealm(Math.max(0, Math.min(8, ri || 0))), L = LSM[Math.min(8, ri || 0)];
  const bi = {}; shuffle(AUC_BI.slice()).slice(0, 3).forEach(id => { bi[id] = 2 + Math.floor(lv / 5); });
  const biCost = Object.entries(bi).reduce((a, [id, n]) => a + ((BITEMS.find(b => b.id === id) || {}).price || 40) * n, 0);
  const nC = 8 + 2 * lv, nT = 1 + Math.floor(lv / 4);
  const lots = [
    aucGear(r, T, 4),
    { k: 'cores', n: nC, base: aucR5(nC * 5 * L) },
    aucGear(r, T, 5),
    { k: 'bi', b: bi, base: aucR5(biCost * .5) },
    aucGear(r, T + 1, 4),
    { k: 'ticket', n: nT, base: aucR5(nT * FX_CFG.ticket * .5) },
    aucGear(r, T + 1, 5),
    aucGear(r, T + 2, 5, true)
  ];
  lots.forEach(l => { l.step = Math.max(AUC_CFG.minStep, aucR5(l.base * AUC_CFG.stepPct)); });
  return lots;
}
function aucLotName(l) {
  if (l.k === 'gear') return l.it.name;
  if (l.k === 'cores') return `${l.n} Yêu Đan`;
  if (l.k === 'ticket') return `${l.n} Vé quay nhân vật`;
  return 'Túi phù chiến: ' + Object.entries(l.b).map(([id, n]) => `${n} ${(itemOf(id) || {}).name || id}`).join(', ');
}
function aucLotHTML(l, big) {
  if (l.k === 'gear') {
    const it = Object.assign({ lvl: 0 }, l.it), t = GT[it.tier - 1], xs = it.xs || [], gq = GQ[gQOf(it) - 1];
    const chips = Object.keys(it.st).map(s => `<span class="chip" style="font-size:12px;padding:2px 7px;${xs.includes(s) ? `border-color:${gq.c};color:${gq.c}` : ''}">${xs.includes(s) ? '✦ ' : ''}${GSTATN[s]} +${gStatOf(it, s)}</span>`).join(' ');
    const fx = it.fx ? `<div class="mut" style="font-size:12px">🔒 (+${gFxLv(it)}) ${GFX[it.fx].n}: ${GFX[it.fx].d(gFxVal(it))}</div>` : '';
    return `<div class="item" style="align-items:flex-start;margin:0;${l.finale ? 'border-color:#e0b84f;box-shadow:0 0 14px rgba(224,184,79,.55)' : ''}">${gIconHTML(it, big ? (it.slot === 'weapon' ? 110 : 70) : undefined)}
      <div class="nm"><b style="color:${t.c}">${l.finale ? '👑 ' : ''}${esc(it.name)}</b><small>${t.n} · ${gQTag(it)} · ${GSLOTN[it.slot]} · yêu cầu ${REALMS[t.minRealm].h} ${REALMS[t.minRealm].n}</small>
      <div style="margin:4px 0">${chips}</div>${fx}</div></div>`;
  }
  const img = l.k === 'cores' ? '' : l.k === 'ticket' ? '' : `items/${Object.keys(l.b)[0]}.webp`;
  const ico = l.k === 'cores' ? '🔮' : l.k === 'ticket' ? '🎟️' : '';
  const desc = l.k === 'cores' ? 'Dùng để cường hóa trang bị' : l.k === 'ticket' ? 'Quay nhân vật ở Phường thị → Nhân vật' : 'Vật phẩm hỗ trợ khi đánh boss';
  return `<div class="item" style="align-items:center;margin:0;border-color:#9b6bd6">${img ? `<img src="${img}" alt="" style="width:${big ? 64 : 46}px;height:${big ? 64 : 46}px;object-fit:contain">` : `<span style="font-size:${big ? 46 : 32}px;width:${big ? 64 : 46}px;text-align:center">${ico}</span>`}
    <div class="nm"><b style="color:#9b6bd6">✨ ${esc(aucLotName(l))}</b><small>Vật phẩm đặc biệt · ${desc}</small></div></div>`;
}
// trao món thắng cho người chơi (chỉ gọi một lần mỗi món, có kiểm tra S.aucGot)
function aucGrant(l) {
  if (l.k === 'gear') { const it = Object.assign({}, l.it, { uid: 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), lvl: 0, isNew: true }); S.bag.push(it); }
  else if (l.k === 'cores') S.cores = (S.cores || 0) + l.n;
  else if (l.k === 'ticket') fxG().t = (fxG().t || 0) + l.n;
  else Object.entries(l.b).forEach(([id, n]) => { biInv()[id] = (biInv()[id] || 0) + n; });
}

// ---------- đối soát linh thạch đang giữ ----------
// Gọi mỗi khi thấy dữ liệu phiên mới: món đã bị trả cao hơn thì hoàn tiền, món đã thắng thì trao đồ.
function aucSettle(sid, wk, d) {
  if (!CL.user) return;
  const uid = CL.user.uid, H = aucHold(), pre = sid + '|' + wk + '|', msgs = [];
  let ch = false;
  Object.keys(H).filter(k => k.startsWith(pre)).forEach(k => {
    const h = H[k], i = +k.slice(pre.length); if (h.p && Date.now() - h.p < 30000) return; // đang gửi giá, chờ kết quả
    const res = d && (d.res || [])[i], lot = d && (d.lots || [])[i];
    if (d && res !== undefined && res && res.uid === uid && lot) { // thắng
      if (!aucGot().includes(k)) { aucGot().push(k); aucGrant(lot); msgs.push(`🔨 Bạn đấu giá thành công ${aucLotName(lot)} với ${h.amt} 💎`); }
      delete H[k]; ch = true; return;
    }
    const top = d && d.cur === i && !d.done && d.bid && d.bid.uid === uid && d.bid.amt === h.amt;
    if (top) return; // vẫn đang giữ giá cao nhất
    S.ls += h.amt; delete H[k]; ch = true; msgs.push(`💎 Hoàn ${h.amt} linh thạch (bị trả giá cao hơn ở món ${i + 1})`);
  });
  if (aucGot().length > 60) S.aucGot = aucGot().slice(-60);
  if (ch) { save(); header(); msgs.forEach((m, j) => setTimeout(() => toast(m), j * 1500)); }
}
// lúc mở game: đối soát các phiên cũ còn giữ tiền (vd: bị trả giá cao hơn khi đã tắt game)
async function aucSettleAll() {
  if (!tmCan()) return;
  const groups = {};
  Object.keys(aucHold()).forEach(k => { const [sid, wk] = k.split('|'); groups[sid + '|' + wk] = [sid, wk]; });
  for (const [sid, wk] of Object.values(groups)) {
    if (AUC.sid === sid && AUC.wk === wk && AUC.doc) continue;
    try { const sn = await aucCol(sid).doc(wk).get(); aucSettle(sid, wk, sn.exists ? sn.data() : null); }
    catch (e) { if (/permission/i.test(e.message || '')) aucSettle(sid, wk, null); } // không còn ở tông môn đó: hoàn tiền
  }
}

// ---------- thao tác Firestore ----------
async function aucEnsure(sid, slot) { // tạo phiên + ghi danh (chỉ trong giờ phòng chờ)
  const ref = aucCol(sid).doc(slot.wk), uid = CL.user.uid, m = cpMe();
  const me = { name: m.name, char: m.char, ri: m.ri, at: Date.now() };
  const sd = TM.doc || TM.mine || {}, mem = Object.entries(sd.m || {}).filter(([k]) => (sd.mids || []).includes(k)).map(([, v]) => v);
  const ri = Math.max(m.ri || 0, ...mem.map(v => v.ri || 0)), lv = tmLv(sd.exp);
  await CL.db.runTransaction(async tx => {
    const sn = await tx.get(ref);
    if (aucNow() >= slot.start) return; // đã khóa
    if (!sn.exists) {
      tx.set(ref, { wk: slot.wk, start: slot.start, sid, lv, ri, lots: aucMakeLots(sid + '|' + slot.wk, ri, lv), roster: { [uid]: me }, cur: -1, lotStart: 0, lotEnd: 0, bid: null, nb: 0, res: [], done: false });
    } else if (!(sn.data().roster || {})[uid]) tx.update(ref, { ['roster.' + uid]: me });
  });
}
async function aucBegin() { // tới giờ: mở món đầu tiên (ai trong phòng thấy trước thì làm)
  let ok = false;
  await CL.db.runTransaction(async tx => {
    const d = (await tx.get(AUC.ref)).data(); ok = false;
    if (!d || d.done || d.cur !== -1 || aucNow() < d.start) return;
    const now = aucNow(); ok = true;
    tx.update(AUC.ref, { cur: 0, lotStart: now, lotEnd: now + AUC_CFG.lotSec * 1000, bid: null, nb: 0 });
  });
  if (ok) tmSys(AUC.sid, `🔨 Phiên đấu giá tông môn bắt đầu với ${Object.keys(AUC.doc.roster || {}).length} người tham gia, phòng đã khóa!`).catch(() => {});
}
async function aucClose(i) { // hết giờ món i: chốt người thắng, chuyển món kế tiếp
  let sold = null;
  await CL.db.runTransaction(async tx => {
    const d = (await tx.get(AUC.ref)).data(); sold = null;
    if (!d || d.done || d.cur !== i || aucNow() < d.lotEnd) return;
    const now = aucNow(), res = (d.res || []).slice(); while (res.length < i) res.push(null);
    res[i] = d.bid ? { uid: d.bid.uid, name: d.bid.name, amt: d.bid.amt } : null;
    const last = i + 1 >= (d.lots || []).length;
    tx.update(AUC.ref, last ? { res, cur: i + 1, bid: null, done: true }
      : { res, cur: i + 1, bid: null, nb: 0, lotStart: now + AUC_CFG.gapSec * 1000, lotEnd: now + (AUC_CFG.gapSec + AUC_CFG.lotSec) * 1000 });
    if (d.bid) { sold = { name: d.bid.name, amt: d.bid.amt, lot: d.lots[i] }; tx.update(tmCol().doc(AUC.sid), { exp: firebase.firestore.FieldValue.increment(Math.floor(d.bid.amt / AUC_CFG.expPer)) }); }
  });
  if (sold) tmSys(AUC.sid, `🔨 ${sold.name} đấu giá thành công ${aucLotName(sold.lot)} với ${sold.amt} 💎`).catch(() => {});
}
async function aucBid(i, amt) {
  const uid = CL.user.uid, H = aucHold(), k = aucKey(AUC.sid, AUC.wk, i);
  if (H[k]) return toast('Bạn đang giữ giá cao nhất món này rồi.');
  if (S.ls < amt) return toast('Không đủ linh thạch 💎');
  S.ls -= amt; H[k] = { amt, p: Date.now() }; save(); header(); // giữ linh thạch trước, lỗi thì hoàn
  try {
    await CL.db.runTransaction(async tx => {
      const d = (await tx.get(AUC.ref)).data(), now = aucNow();
      if (!d || d.done || d.cur !== i) throw new Error('Món này đã kết thúc.');
      if (!(d.roster || {})[uid]) throw new Error('Bạn không có tên trong phiên đấu giá này.');
      if (now < d.lotStart) throw new Error('Món này chưa mở.');
      if (now >= d.lotEnd) throw new Error('Đã hết giờ ra giá.');
      if (d.bid && d.bid.uid === uid) throw new Error('Bạn đang giữ giá cao nhất rồi.');
      const lot = d.lots[i], min = d.bid ? d.bid.amt + lot.step : lot.base;
      if (amt < min) throw new Error('Đã có người trả ' + (d.bid ? d.bid.amt : 0) + ' 💎, hãy ra giá từ ' + min + ' 💎.');
      const up = { bid: { uid, name: cpMe().name, amt, ts: now }, nb: (d.nb || 0) + 1 };
      if (d.lotEnd - now < AUC_CFG.snipeSec * 1000) up.lotEnd = now + AUC_CFG.snipeSec * 1000;
      tx.update(AUC.ref, up);
    });
    delete H[k].p; save();
  } catch (e) {
    if (H[k] && H[k].p) { S.ls += amt; delete H[k]; save(); header(); }
    toast(tmErr(e));
  }
  aucDraw();
}

// ---------- giao diện ----------
function aucStop() { if (AUC.un) AUC.un(); clearInterval(AUC.tick); AUC.un = null; AUC.tick = 0; AUC.doc = null; AUC.ref = null; AUC.sid = AUC.wk = ''; }
const auc_tmStop = tmStop;
tmStop = function () { aucStop(); auc_tmStop(); };

async function aucPage(sid) {
  tmStop(); cpStop();
  if (!tmCan()) { toast('Hãy đăng nhập tài khoản trước.'); return cloudPanel(); }
  const slot = aucSlot(), uid = CL.user.uid;
  if (!TM.mine || TM.mine.id !== sid) await tmMine(true).catch(() => {});
  view.innerHTML = '<div class="card">Đang vào phòng đấu giá…</div>';
  if (aucPhase(slot, null) === 'lobby') {
    try { await aucEnsure(sid, slot); } catch (e) { view.innerHTML = `<div class="card"><p class="bad-t">${esc(tmErr(e))}</p><div class="row"><button id="auc-bk">← Tông môn</button></div></div>`; $('#auc-bk').onclick = () => tmPage(sid); return; }
  }
  AUC.sid = sid; AUC.wk = slot.wk; AUC.slot = slot; AUC.ref = aucCol(sid).doc(slot.wk); AUC.got = false; AUC.ens = false;
  AUC.un = AUC.ref.onSnapshot(sn => {
    if (AUC.sid !== sid) return;
    AUC.doc = sn.exists ? sn.data() : null; AUC.got = true;
    aucSettle(sid, slot.wk, AUC.doc); aucDraw();
  }, e => { view.innerHTML = `<div class="card"><p class="bad-t">${esc(tmErr(e))}</p><p class="mut">Nếu báo thiếu quyền: cần thêm quy tắc "auction" trong Firebase Rules (xem HANDOFF.md).</p><div class="row"><button id="auc-bk">← Tông môn</button></div></div>`; $('#auc-bk').onclick = () => tmPage(sid); });
  AUC.tick = setInterval(() => { if (AUC.sid === sid) aucTick(); }, 500);
}
function aucTick() {
  const d = AUC.doc, now = aucNow(); if (!AUC.got) return;
  // phòng chờ → hết giờ chờ: vẽ lại để khóa phòng / bắt đầu
  const ph = aucPhase(AUC.slot, d);
  if (ph !== AUC.ph) return aucDraw();
  if (ph === 'live' && d && (d.roster || {})[CL.user.uid] && now - AUC.act > 2000) {
    if (d.cur === -1) { AUC.act = now; aucBegin().catch(() => {}); }
    else if (d.cur >= 0 && d.cur < (d.lots || []).length && now >= d.lotEnd + 300) { AUC.act = now; aucClose(d.cur).catch(() => {}); }
  }
  // chỉ cập nhật đồng hồ, không vẽ lại cả trang
  const t = $('#auc-t'); if (t) t.textContent = aucTimerTxt(d, now);
  const bar = $('#auc-bar'); if (bar && d && d.cur >= 0) { const tot = Math.max(1, d.lotEnd - d.lotStart); bar.style.width = Math.max(0, Math.min(100, (d.lotEnd - now) / tot * 100)) + '%'; bar.style.background = d.lotEnd - now < AUC_CFG.snipeSec * 1000 ? '#d0402f' : '#e0b84f'; }
  const k = d ? d.cur + ':' + (now < d.lotStart) : '';
  if (k !== AUC.last) aucDraw();
}
function aucTimerTxt(d, now) {
  const ph = aucPhase(AUC.slot, d, now);
  if (ph === 'wait') return 'Phòng chờ mở sau ' + aucFmtLeft(AUC.slot.open - now);
  if (ph === 'lobby') return 'Bắt đầu sau ' + aucFmtLeft(AUC.slot.start - now);
  if (ph === 'live' && d) {
    if (d.cur === -1) return 'Đang mở món đầu tiên…';
    if (now < d.lotStart) return 'Món tiếp theo sau ' + aucFmtLeft(d.lotStart - now);
    return now < d.lotEnd ? 'Còn ' + aucFmtLeft(d.lotEnd - now) : 'Đang chốt giá…';
  }
  return '';
}
function aucDraw() {
  const d = AUC.doc, slot = AUC.slot, now = aucNow(), uid = CL.user && CL.user.uid; if (!slot || !AUC.got) return;
  const ph = aucPhase(slot, d, now), inR = !!(d && (d.roster || {})[uid]);
  AUC.ph = ph; AUC.last = d ? d.cur + ':' + (now < d.lotStart) : '';
  const rules = `<p class="mut" style="font-size:13px;margin:6px 0">Mỗi <b>Thứ Tư 15:00</b> (giờ Việt Nam) mở phiên đấu giá tông môn, phòng chờ mở trước ${AUC_CFG.lobbyMin} phút. Chỉ ai <b>vào phòng trước giờ bắt đầu</b> mới được tham gia, sau đó phòng khóa. Mỗi món ${AUC_CFG.lotSec} giây, có người ra giá khi còn dưới ${AUC_CFG.snipeSec} giây thì đồng hồ quay về ${AUC_CFG.snipeSec} giây. Ra giá thì linh thạch được giữ lại, bị trả cao hơn sẽ tự hoàn. Mỗi ${AUC_CFG.expPer} 💎 chi ra cộng 1 kinh nghiệm tông môn.</p>`;
  const head = `<div class="card" style="text-align:left"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;flex:1">🔨 Đấu giá tông môn</h3><span class="chip">💎 ${S.ls}</span></div>
    <div class="mut">Phiên ${aucFmtWhen(slot.start)} · <b id="auc-t">${aucTimerTxt(d, now)}</b></div>${rules}</div>`;
  const back = `<div class="row"><button id="auc-bk">← Về tông môn</button></div>`;
  const roster = d ? Object.values(d.roster || {}).sort((a, b) => (a.at || 0) - (b.at || 0)) : [];
  const rosterHTML = `<div class="card" style="text-align:left"><b>👥 Đã vào phòng (${roster.length})</b><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">${roster.map(p => `<span class="chip" style="display:inline-flex;align-items:center;gap:4px"><img src="${charImg(p.char || 'kiem', 'bust')}" alt="" style="width:20px;height:20px;border-radius:50%;object-fit:cover">${esc(p.name || 'Đạo hữu')}</span>`).join('') || '<span class="mut">Chưa có ai.</span>'}</div></div>`;
  const lotsHTML = (d && d.lots || []).map((l, i) => {
    const r = (d.res || [])[i], st = i < d.cur || d.done ? (r ? `<span class="ok-t">Đã bán cho <b>${esc(r.name)}</b> · ${r.amt} 💎</span>${r.uid === uid ? ' 🎉' : ''}` : '<span class="mut">Không ai ra giá</span>')
      : i === d.cur ? '<b style="color:#e0b84f">▶ Đang đấu giá</b>' : `<span class="mut">Khởi điểm ${l.base} 💎 · bước ${l.step} 💎</span>`;
    return `<div style="margin:6px 0;${i < d.cur || d.done ? 'opacity:.75' : ''}"><div class="mut" style="font-size:12px">Món ${i + 1}/${d.lots.length} · ${st}</div>${i === d.cur && !d.done ? `<div style="font-size:13px">${esc(aucLotName(l))}</div>` : aucLotHTML(l)}</div>`;
  }).join('');
  let body = '';
  if (ph === 'wait') body = `<div class="card"><div style="font-size:42px">⏳</div><p>Phòng chờ mở lúc <b>${aucFmtWhen(slot.open)}</b>.<br>Hãy quay lại trước <b>${aucFmtWhen(slot.start)}</b> để được tham gia.</p></div>`;
  else if (ph === 'lobby') body = (inR ? `<div class="card"><div style="font-size:42px">✅</div><p>Bạn đã ghi danh. Đừng rời đi quá lâu: phiên bắt đầu lúc <b>${aucFmtWhen(slot.start)}</b>.</p></div>` : `<div class="card"><p class="bad-t">Chưa ghi danh được, hãy vào lại phòng.</p></div>`)
    + rosterHTML + (lotsHTML ? `<div class="card" style="text-align:left"><b>📜 Danh sách vật phẩm phiên này</b>${lotsHTML}</div>` : '');
  else if (!inR) body = `<div class="card"><div style="font-size:42px">🔒</div><p>Phiên đấu giá đã bắt đầu lúc ${aucFmtWhen(slot.start)}, <b>phòng đã khóa</b>.<br>Lần sau hãy vào phòng trước giờ bắt đầu nhé.</p></div>`
    + (ph === 'done' && d ? `<div class="card" style="text-align:left"><b>📜 Kết quả phiên này</b>${lotsHTML}</div>` : '');
  else if (ph === 'done') {
    const mine = (d.res || []).map((r, i) => r && r.uid === uid ? i : -1).filter(i => i >= 0);
    body = `<div class="card"><div style="font-size:42px">🏁</div><p>Phiên đấu giá đã kết thúc.${mine.length ? ` Bạn thắng <b>${mine.length}</b> món, đồ đã vào hành trang.` : ''}</p></div><div class="card" style="text-align:left"><b>📜 Kết quả</b>${lotsHTML}</div>`;
  } else {
    const i = d.cur, l = d.lots[i], gap = i >= 0 && now < d.lotStart, prev = i > 0 ? (d.res || [])[i - 1] : null;
    const hold = aucHold()[aucKey(AUC.sid, AUC.wk, i)], top = d.bid, min = top ? top.amt + l.step : (l ? l.base : 0), mineTop = top && top.uid === uid;
    const bids = l ? [min, min + l.step * 2, min + l.step * 5] : [];
    body = i < 0 || !l ? `<div class="card">Đang mở món đầu tiên…</div>` : `<div class="card" style="text-align:left">
      ${gap && i > 0 ? `<div style="margin-bottom:8px;padding:8px;border-radius:10px;background:rgba(224,184,79,.12)">🔨 Món ${i}: ${prev ? `<b>${esc(prev.name)}</b> thắng với ${prev.amt} 💎` : 'không ai ra giá'}</div>` : ''}
      <div class="mut" style="font-size:12px">Món ${i + 1}/${d.lots.length}${gap ? ' · sắp lên sàn' : ''}</div>${aucLotHTML(l, true)}
      <div class="bar" style="height:8px;margin:8px 0"><i id="auc-bar" style="width:100%;background:#e0b84f"></i></div>
      <div style="font-size:18px;margin:4px 0">${top ? `Giá cao nhất: <b style="color:#e0b84f">${top.amt} 💎</b> · ${mineTop ? '<b class="ok-t">bạn đang dẫn đầu</b>' : esc(top.name)}` : `Giá khởi điểm: <b>${l.base} 💎</b>`}</div>
      <div class="mut" style="font-size:12px">Bước giá ${l.step} 💎 · ${d.nb || 0} lượt ra giá${hold ? ` · đang giữ ${hold.amt} 💎 của bạn` : ''}</div>
      <div class="row" id="auc-bids">${bids.map(v => `<button class="pri" data-bid="${v}" ${gap || mineTop || S.ls < v ? 'disabled' : ''}>Ra giá ${v} 💎</button>`).join('')}</div>
      <div style="display:flex;gap:6px"><input id="auc-amt" type="number" min="${min}" step="${l.step}" placeholder="Giá khác (≥ ${min})" style="flex:1;margin:0"><button id="auc-go" style="margin:0" ${gap || mineTop ? 'disabled' : ''}>Ra giá</button></div>
      </div><div class="card" style="text-align:left"><b>📜 Các món trong phiên</b>${lotsHTML}</div>` + rosterHTML;
  }
  const ai0 = $('#auc-amt'), keep = ai0 && ai0.dataset.lot === String(d && d.cur) ? ai0.value : '';
  view.innerHTML = head + body + back;
  const ai1 = $('#auc-amt'); if (ai1) { ai1.dataset.lot = String(d.cur); if (keep) ai1.value = keep; }
  if (ph === 'lobby' && !inR && !AUC.ens) { AUC.ens = true; aucEnsure(AUC.sid, slot).catch(e => toast(tmErr(e))); }
  $('#auc-bk').onclick = () => tmPage(AUC.sid);
  const bb = $('#auc-bids'); if (bb) bb.onclick = e => { const b = e.target.closest('[data-bid]'); if (b && !b.disabled) { b.disabled = true; aucBid(d.cur, +b.dataset.bid); } };
  const go2 = $('#auc-go'); if (go2) go2.onclick = () => { const v = Math.floor(+$('#auc-amt').value || 0), l = d.lots[d.cur], min = d.bid ? d.bid.amt + l.step : l.base; if (v < min) return toast('Hãy ra giá từ ' + min + ' 💎.'); go2.disabled = true; aucBid(d.cur, v); };
  const ai = $('#auc-amt'); if (ai) ai.onkeydown = e => { if (e.key === 'Enter' && go2) go2.click(); };
  aucTick();
}

// ---------- lối vào: trang tông môn + thẻ tông môn ở tab Chiến đấu ----------
function aucBadge() {
  const slot = aucSlot(), now = aucNow(), ph = now < slot.open ? 'wait' : now < slot.start ? 'lobby' : 'after';
  return { slot, ph, txt: ph === 'lobby' ? `🔨 <b>Phòng đấu giá đang mở</b>, bắt đầu sau ${aucFmtLeft(slot.start - now)}. Vào ngay để được tham gia!`
    : ph === 'after' ? `🔨 Phiên đấu giá ${aucFmtWhen(slot.start)} đã bắt đầu (phòng khóa với người vào sau).`
    : `🔨 Phiên đấu giá tiếp theo: <b>${aucFmtWhen(slot.start)}</b> (phòng mở trước ${AUC_CFG.lobbyMin} phút).` };
}
const auc_tmDrawHead = tmDrawHead;
tmDrawHead = function () {
  auc_tmDrawHead();
  const h = $('#tm-head'); if (!h || !TM.doc) return;
  const b = aucBadge(), row = h.querySelector('.row');
  const html = `<div id="auc-sect" style="margin:8px 0;padding:8px;border-radius:10px;border:1px solid #e0b84f;background:rgba(224,184,79,.08)">${b.txt}<div class="row" style="margin-top:6px"><button class="${b.ph === 'lobby' ? 'pri' : ''}" id="auc-in">🔨 Phòng đấu giá</button></div></div>`;
  if (row) row.insertAdjacentHTML('beforebegin', html); else h.insertAdjacentHTML('beforeend', html);
  $('#auc-in').onclick = () => aucPage(TM.sid);
};
const auc_tmSummary = tmSummary;
tmSummary = async function () {
  await auc_tmSummary();
  const s = $('#tm-sum'); if (!s || !TM.mine) return;
  const b = aucBadge(); if (b.ph !== 'lobby') return;
  s.insertAdjacentHTML('beforeend', `<br>${b.txt} <button id="auc-jb" class="pri" style="padding:3px 10px;margin-left:4px">Vào phòng</button>`);
  const me = TM.mine; $('#auc-jb').onclick = () => aucPage(me.id);
};

// đối soát tiền giữ của các phiên cũ sau khi đăng nhập xong
(function aucBoot() {
  if (typeof CL === 'undefined' || !CL.ok) return;
  CL.auth.onAuthStateChanged(u => { if (u) setTimeout(() => aucSettleAll().catch(() => {}), 3000); });
})();
