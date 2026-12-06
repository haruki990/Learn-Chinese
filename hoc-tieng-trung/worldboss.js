// ============================================================
//  BOSS THẾ GIỚI (toàn server): Cthulhu → Surtr → Bàn Cổ luân phiên, mỗi con sống đến khi bị hạ gục.
//  - Một tài liệu Firestore wboss/cur cho cả server:
//      { gen, idx, boss, max, dmg, ri, born, dead, deadAt, killer:{uid,name}, p: { uid: { n, a, c, ri, dmg, ts } } }
//    Sát thương cộng bằng FieldValue.increment; đoạn máu cuối (txZone) đi qua transaction để ghi đúng MỘT người kết liễu.
//    Boss chết: sau WB_CFG.respawnMin phút, người đầu tiên mở màn boss thế giới chép bản cũ sang wbhist/{gen}
//    và gọi boss kế tiếp (gen + 1, idx + 1).
//  - Máu = WB_CFG.hpMul (100) × máu quái tuần ở cảnh giới cao nhất trong số người đã đánh boss trước (lần đầu: người gọi boss).
//    Boss đánh lại mỗi người theo cảnh giới của chính người đó (gBossStats, như phòng boss online), nên ai cũng vào đánh được.
//  - 2 hình thái: cơ bản (> 30% máu) dùng Skill 1; nộ (≤ 30% máu) ATK ×1,5, DEF ×1,25, xen kẽ Skill 2 và Skill 1.
//  - Câu hỏi không theo tu vi: trộn HSK1–5 (wbQuestion).
//  - Thưởng khi boss bị hạ: theo % sát thương đóng góp (wbRewards). Người kết liễu chắc chắn nhận 1 món
//    Tuyệt Phẩm (phẩm cao nhất) đúng phẩm cảnh giới của mình + 1 thuộc tính ẩn ngẫu nhiên (it.hx).
//  Nạp sau cloud.js, features.js. Hiệu ứng chiêu boss: vfx/wboss-fx.js
// ============================================================
const WB_CFG = {
  sec: 120,          // giây mỗi trận
  cdMin: 20,         // phút nghỉ giữa 2 trận của một người
  hpMul: 100,        // máu = 100 × máu quái tuần
  rageAt: .3,        // ≤ 30% máu: hình thái nộ
  rageAtk: 1.5, rageDef: 1.25,
  skill2Mul: 1.6,    // sát thương Skill 2 so với đòn thường
  respawnMin: 5,     // phút chờ boss kế tiếp sau khi bị hạ
  maxHit: .01,       // một đòn tối đa 1% máu boss (chống ghi sai)
  txZone: .03,       // 3% máu cuối: mọi đòn đi qua transaction để biết ai kết liễu
  ticketShare: .1,   // đóng góp ≥ 10%: +1 vé quay
};
const WBOSS = [
  { id: 'wb_cthulhu', k: 'cthulhu', n: 'Cthulhu', h: '克苏鲁', p: 'Kèsūlǔ', t: 'Ngoại Vực Tà Thần', el: 'Hư Không', els: ['khong'], c: '#b061ff', bgc: '#0d0818', bgn: 'Ngoại Vực Thâm Uyên',
    s: 'Tà thần ngủ dưới đáy thâm uyên ngoài cõi hư không. Mỗi lần hắn trở mình, không gian rách toạc và xúc tu tràn qua khe nứt nuốt chửng vạn linh.' },
  { id: 'wb_surtr', k: 'surtr', n: 'Surtr', h: '苏尔特尔', p: 'Sū\'ěrtè\'ěr', t: 'Diệt Thế Viêm Ma', el: 'Hỏa', els: ['hoa'], c: '#ff6a1a', bgc: '#1d0804', bgn: 'Diệt Thế Hỏa Vực',
    s: 'Hỏa cự nhân canh giữ hỏa vực tận thế. Thanh hỏa kiếm của hắn từng thiêu rụi chư thần trong buổi hoàng hôn cuối cùng.' },
  { id: 'wb_banco', k: 'banco', n: 'Bàn Cổ', h: '盘古', p: 'Pángǔ', t: 'Khai Thiên Cự Thần', el: 'Hỗn Độn', els: [], c: '#ffd66b', bgc: '#0b0d22', bgn: 'Thái Sơ Hỗn Độn',
    s: 'Cự thần sinh ra từ trứng hỗn độn, một búa bổ đôi trời đất. Nay ý chí thái sơ của ngài thức tỉnh để thử thách tu sĩ khắp cõi.' },
];
WBOSS.forEach(b => { if (typeof GBGC === 'object') GBGC[b.id] = b.bgc; });
const WB = { unsub: null, doc: null, B: null, tm: 0, lt: 0, seen: 0, view: '' };
const wbRef = () => CL.db.collection('wboss').doc('cur');
const wbHistRef = gen => CL.db.collection('wbhist').doc(String(gen));
const wbS = () => { if (!S.wb || typeof S.wb !== 'object') S.wb = { next: 0, joined: [], claimed: [] }; ['joined', 'claimed'].forEach(k => { if (!Array.isArray(S.wb[k])) S.wb[k] = []; }); return S.wb; };
const wbBoss = d => WBOSS[((d && d.idx) || 0) % WBOSS.length];
const wbRi = () => Math.min(realmInfo(S.xp).ri, GCFG.bossHp.length - 1);
const wbLeft = d => Math.max(0, (d.max || 0) - (d.dmg || 0));
const wbRage = d => d && d.max && wbLeft(d) <= d.max * WB_CFG.rageAt;
const wbFmt = n => Math.round(n).toLocaleString('vi-VN');
const wbMe = () => ({ n: (S.hero && S.hero.name) || 'Đạo hữu', a: (typeof clName === 'function' && CL.user ? clName(CL.user) : '') || '', c: (S.hero && S.hero.char) || 'kiem', ri: wbRi() });

// ---------- câu hỏi: không theo tu vi, trộn HSK1–5 ----------
function wbQuestion() {
  const L0 = S.level, w = [1, 1.2, 1.4, 1.4, 1.3], tot = w.reduce((a, b) => a + b, 0); // nặng hơn chút về HSK3–5
  let r = Math.random() * tot, L = 1; for (let i = 0; i < 5; i++) { if (r < w[i]) { L = i + 1; break; } r -= w[i]; }
  S.level = Math.min(L, Math.max(...GHSK_AVAIL));
  try { return gQuestion(); } finally { S.level = L0; }
}

// ---------- thuộc tính ẩn: 1 dòng chỉ số thêm (mạnh gấp 1,5 dòng thường) trên đồ kết liễu ----------
function wbKillItem() {
  const ri = realmInfo(S.xp).ri, tier = gTierForRealm(ri), slot = Math.random() < .3 ? 'weapon' : pick(GSLOTS);
  const it = gGen(slot, tier, null, 5), m = GT[tier - 1].m * GQ[4].m;
  const pool = Object.keys(GXS).filter(s => !(it.xs || []).includes(s)), s = pick(pool.length ? pool : Object.keys(GXS));
  const v = gRoundStat(s, GXS[s] * m * 1.5 * (.9 + Math.random() * .2));
  it.st[s] = gRoundStat(s, (it.st[s] || 0) + v); it.hx = s; it.hxv = v;
  it.name += ' (Thế Giới)'; it.src = 'wkill'; it.isNew = true;
  if (S.bag.length >= GCFG.bagMax) { const p = gSellPrice(it); S.ls += p; it.autoSold = p; } else S.bag.push(it);
  return it;
}

// ---------- Firestore ----------
// gọi boss đầu tiên, hoặc boss kế tiếp khi boss cũ đã chết đủ respawnMin phút (ai mở trước thì ghi, chỉ ghi một lần)
async function wbEnsure() {
  const ref = wbRef();
  await CL.db.runTransaction(async tx => {
    const sn = await tx.get(ref), d = sn.exists ? sn.data() : null, now = Date.now();
    if (d && !(d.dead && now >= (d.deadAt || 0) + WB_CFG.respawnMin * 60000)) return;
    const pri = d ? Object.values(d.p || {}).reduce((m, v) => Math.max(m, (v && v.ri) || 0), 0) : 0;
    const ri = Math.max(0, Math.min(GCFG.bossHp.length - 1, Math.max(pri, d ? 0 : wbRi())));
    const gen = d ? (d.gen || 0) + 1 : 1, idx = d ? ((d.idx || 0) + 1) % WBOSS.length : 0;
    if (d) tx.set(wbHistRef(d.gen || 0), d);
    tx.set(ref, { gen, idx, boss: WBOSS[idx].k, ri, max: Math.round(gWeekStats(ri).max * WB_CFG.hpMul), dmg: 0, born: now, dead: false, deadAt: 0, killer: null, p: {} });
  });
}
async function wbHit(dmg) {
  const d = WB.doc, uid = CL.user.uid, ref = wbRef(), FV = firebase.firestore.FieldValue, gen = d && d.gen;
  if (!d || d.dead) return {};
  dmg = Math.max(0, Math.min(Math.round(dmg), Math.floor(d.max * WB_CFG.maxHit)));
  if (!dmg) return {};
  const me = wbMe();
  if (wbLeft(d) - dmg > d.max * WB_CFG.txZone) {
    await ref.update({ dmg: FV.increment(dmg), [`p.${uid}.dmg`]: FV.increment(dmg), [`p.${uid}.n`]: me.n, [`p.${uid}.a`]: me.a, [`p.${uid}.c`]: me.c, [`p.${uid}.ri`]: me.ri, [`p.${uid}.ts`]: Date.now() });
    return {};
  }
  let kill = false;
  await CL.db.runTransaction(async tx => {
    const x = (await tx.get(ref)).data() || {}; kill = false;
    if (x.gen !== gen || x.dead) return;
    const nd = Math.min(x.max, (x.dmg || 0) + dmg), add = nd - (x.dmg || 0), pr = ((x.p || {})[uid]) || {};
    const up = { dmg: nd, [`p.${uid}`]: { n: me.n, a: me.a, c: me.c, ri: me.ri, dmg: (pr.dmg || 0) + add, ts: Date.now() } };
    if (nd >= x.max) { kill = true; Object.assign(up, { dead: true, deadAt: Date.now(), killer: { uid, name: me.n } }); }
    tx.update(ref, up);
  });
  return { kill };
}
// dự phòng: máu đã hết mà chưa đánh dấu chết (đòn cộng dồn cùng lúc) → người gây sát thương cao nhất tính là kết liễu
async function wbFinish() {
  const ref = wbRef();
  await CL.db.runTransaction(async tx => {
    const x = (await tx.get(ref)).data() || {};
    if (x.dead || (x.dmg || 0) < (x.max || 1)) return;
    const top = Object.entries(x.p || {}).sort((a, b) => (b[1].dmg || 0) - (a[1].dmg || 0))[0];
    tx.update(ref, { dmg: x.max, dead: true, deadAt: Date.now(), killer: top ? { uid: top[0], name: top[1].n || 'Đạo hữu' } : null });
  });
}

// ---------- thưởng theo % đóng góp (nhận 1 lần mỗi boss, lưu S.wb.claimed) ----------
function wbBoard(d) { return Object.entries((d && d.p) || {}).filter(([, v]) => v && v.dmg > 0).map(([uid, v]) => ({ uid, n: v.n || 'Đạo hữu', c: v.c || 'kiem', dmg: v.dmg || 0 })).sort((a, b) => b.dmg - a.dmg); }
function wbRewards(d) {
  const W = wbS(), uid = CL.user.uid, gen = d.gen;
  if (!d.dead || W.claimed.includes(gen)) return null;
  const me = (d.p || {})[uid]; W.claimed.push(gen); W.claimed = W.claimed.slice(-40); W.joined = W.joined.filter(g => g !== gen);
  if (!me || !(me.dmg > 0)) { save(); return null; }
  const share = me.dmg / d.max, board = wbBoard(d), rank = board.findIndex(r => r.uid === uid) + 1, lines = [];
  const ls = lsGain(Math.round(80 + Math.min(1500, share * 3000))), cores = 5 + Math.min(120, Math.round(share * 400)), xp = 60 + Math.min(300, Math.round(share * 1000));
  S.ls += ls; S.cores += cores; lines.push(`Đóng góp <b>${(share * 100).toFixed(share < .01 ? 3 : 2)}%</b> (hạng ${rank}/${board.length}): +${wbFmt(ls)} 💎 · +${cores} Yêu Đan · +${xp} tu vi`);
  const items = [];
  if (share >= .005) items.push(gDrop('boss', 1));
  if (share >= .03) items.push(gDrop('kill', 1));
  let tk = (share >= WB_CFG.ticketShare ? 1 : 0) + (rank === 1 ? 2 : rank > 0 && rank <= 3 ? 1 : 0);
  if (tk && typeof fxG === 'function') { fxG().t += tk; lines.push(`🎟️ +${tk} vé quay nhân vật${rank <= 3 ? ' (top ' + rank + ')' : ''}`); }
  if (!items.length) lines.push('<span class="mut">Đóng góp từ 0,5% nhận thêm trang bị boss, từ 3% thêm 1 món Cực Phẩm trở lên.</span>');
  items.forEach(it => { it.src = 'wboss'; lines.push(gDropHTML(it)); });
  if (d.killer && d.killer.uid === uid) {
    const it = wbKillItem(), kls = lsGain(300); S.ls += kls;
    lines.push(`🗡️ <b>Thưởng kết liễu</b>: +${wbFmt(kls)} 💎 và 1 món ${GQ[4].n} phẩm ${GT[it.tier - 1].n} kèm thuộc tính ẩn 🔮 ${GSTATN[it.hx]} +${it.hxv}:` + gDropHTML(it));
  }
  save(); addXP(xp); header();
  return lines;
}
// boss cũ mình từng đánh đã chết và bị thay: đọc wbhist/{gen} để nhận thưởng
async function wbClaimOld() {
  const W = wbS(), cur = WB.doc && WB.doc.gen, out = [];
  for (const g of W.joined.slice()) {
    if (g === cur || W.claimed.includes(g)) continue;
    try { const sn = await wbHistRef(g).get(); if (sn.exists) { const L = wbRewards(sn.data()); if (L) out.push({ d: sn.data(), L }); } else if (cur && g < cur - 3) W.joined = W.joined.filter(x => x !== g); } catch (e) { /* mạng lỗi: thử lại lần sau */ }
  }
  return out;
}

// ---------- giao diện ----------
const WB_CSS = `
.wbc{position:relative;overflow:hidden;border-radius:14px;border:2px solid var(--wbc);background:#08070c;color:#f1efe8;text-align:left;margin-bottom:10px}
.wbc::before{content:'';position:absolute;inset:0;background:var(--wbbg) 50% 50%/cover no-repeat;opacity:.55}
.wbc>*{position:relative}
.wbc .wbc-in{display:flex;gap:10px;align-items:center;padding:10px}
.wbc .wbc-img{flex:none;width:38%;max-width:220px;aspect-ratio:4/3;object-fit:contain;filter:drop-shadow(0 6px 10px rgba(0,0,0,.7))}
.wbc.rage .wbc-img{filter:drop-shadow(0 0 14px #ff2a2a) saturate(1.3);animation:wbPulse 1.4s ease-in-out infinite}
.wbc b.wbn{font-size:20px;text-shadow:0 2px 4px #000}
.wbc .mut{color:#d8d3c6!important}
.wbc .bar{height:12px;background:rgba(255,255,255,.12)}
.wbtag{display:inline-block;padding:1px 8px;border-radius:99px;font-size:12px;font-weight:700;background:rgba(0,0,0,.55);border:1px solid var(--wbc);color:var(--wbc)}
.wbtag.rage{border-color:#ff3b30;color:#ff8a7a;animation:wbPulse 1.2s ease-in-out infinite}
@keyframes wbPulse{0%,100%{filter:brightness(1)}50%{filter:brightness(1.35)}}
.gbs.wb-arena .gbw .ar-b{width:54%;left:0;bottom:6%;max-height:80%}
.gbs.wb-arena .gbw .ar-b .ar-i{animation-duration:3.4s}
.gbs.wb-arena.wb-rage .gbw .ar-b img{filter:drop-shadow(0 0 8px rgba(255,42,42,.75)) drop-shadow(0 6px 8px rgba(0,0,0,.55)) saturate(1.3) brightness(1.05)}
.gbs.wb-arena.wb-rage .gbw-st::after{content:'';position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 60px rgba(255,30,20,.45);animation:wbPulse 1.6s ease-in-out infinite}
.wb-form{font-size:11px;font-weight:700;margin-left:6px;color:#9fd8ff}.wb-rage .wb-form{color:#ff8a7a}
@media (prefers-reduced-motion:reduce){.wbc.rage .wbc-img,.wbtag.rage,.gbs.wb-arena.wb-rage .gbw-st::after{animation:none}}`;
function wbCss() { if (!document.getElementById('wb-css')) { const s = document.createElement('style'); s.id = 'wb-css'; s.textContent = WB_CSS; document.head.appendChild(s); } }
function wbBoardHTML(d, n) {
  const b = wbBoard(d), tot = d.max || 1, uid = CL.user && CL.user.uid, medal = ['🥇', '🥈', '🥉'];
  let rows = b.slice(0, n || 10); const mi = b.findIndex(r => r.uid === uid);
  if (mi >= (n || 10)) rows = rows.concat([b[mi]]);
  if (!rows.length) return '<div class="mut">Chưa ai gây sát thương. Hãy là người đầu tiên!</div>';
  return rows.map(r => { const i = b.indexOf(r), me = r.uid === uid, kl = d.killer && d.killer.uid === r.uid;
    return `<div style="display:flex;align-items:center;gap:6px;margin:3px 0;font-size:12px"><span style="width:22px;text-align:center">${medal[i] || i + 1}</span>
      <img src="${charImg(r.c, 'bust')}" alt="" style="width:20px;height:20px;border-radius:50%;object-fit:cover">
      <span style="width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${me ? 'font-weight:700' : ''}">${esc(r.n)}${me ? ' (bạn)' : ''}</span>
      <span class="bar" style="flex:1;height:8px;margin:0"><i style="width:${Math.min(100, r.dmg / tot * 100 * 5).toFixed(1)}%;background:${kl ? '#ff9f1c' : me ? 'var(--ac2)' : '#6b8cce'}"></i></span>
      <span style="min-width:96px;text-align:right">${wbFmt(r.dmg)} <span class="mut">(${(r.dmg / tot * 100).toFixed(2)}%)</span>${kl ? ' 🗡️' : ''}</span></div>`; }).join('');
}
function wbCardHTML(d, small) {
  const b = wbBoss(d), left = wbLeft(d), pct = d.max ? left / d.max * 100 : 100, rage = wbRage(d) && !d.dead;
  return `<div class="wbc${rage ? ' rage' : ''}" style="--wbc:${b.c};--wbbg:url('bg/${b.id}.webp')"><div class="wbc-in">
    <img class="wbc-img" src="bosses/${b.id}.webp" alt="">
    <div style="flex:1;min-width:0"><span class="wbtag">🌍 Boss thế giới · đời thứ ${d.gen || 1}</span>${rage ? ' <span class="wbtag rage">🔥 Hình thái nộ</span>' : ''}
      <div><b class="wbn">${esc(b.n)}</b> <span style="font-size:18px">${b.h}</span> <span class="mut">${esc(b.p)}</span></div>
      <div class="mut">${esc(b.t)} · Hệ ${esc(b.el)} · ${REALMS[d.ri || 0].n}</div>
      <div class="bar"><i style="width:${pct.toFixed(2)}%;background:${rage ? 'linear-gradient(90deg,#8b0000,#ff3b30)' : 'linear-gradient(90deg,#9e2a1f,#e0503b)'}"></i></div>
      <div class="mut" style="font-size:12px">${d.dead ? '💀 Đã bị hạ gục' : `HP ${wbFmt(left)} / ${wbFmt(d.max)} (${pct.toFixed(2)}%)`}</div>
      ${small ? '' : `<div class="mut" style="font-size:12px;margin-top:4px">${esc(b.s)}</div>`}</div></div></div>`;
}
function wbStop() { if (WB.unsub) WB.unsub(); WB.unsub = null; clearInterval(WB.tm); clearInterval(WB.lt); if (WB.B) { WB.B.over = true; clearTimeout(WB.B.nt); } WB.B = null; WB.doc = null; WB.view = ''; }
const wb_render = render;
render = function () { wbStop(); wb_render(); };

// lối vào ở tab Chiến đấu: thẻ boss thế giới trên cùng (đọc nhanh 1 lần, không giữ kết nối)
const wb_vFight = vFight;
vFight = function () {
  wb_vFight();
  wbCss();
  const box = document.createElement('div'); box.id = 'wb-entry';
  box.innerHTML = `<div class="card" style="text-align:left;border:2px solid #b061ff;padding:10px"><b>🌍 Boss thế giới</b> <span class="mut">· toàn server cùng đánh, sống đến khi bị hạ gục. Cthulhu → Surtr → Bàn Cổ luân phiên.</span>
    <div id="wb-mini" class="mut" style="margin:6px 0">${typeof CL !== 'undefined' && CL.user ? 'Đang tải…' : 'Cần đăng nhập ☁️ để tham gia.'}</div>
    <div class="row"><button class="pri" id="wb-open">🌍 Vào đánh boss thế giới</button></div></div>`;
  view.insertBefore(box, view.firstChild);
  $('#wb-open').onclick = vWorldBoss;
  if (typeof CL !== 'undefined' && CL.user && CL.db) wbRef().get().then(sn => { const m = document.getElementById('wb-mini'); if (!m) return; m.innerHTML = sn.exists ? wbCardHTML(sn.data(), true) : 'Chưa có boss. Bấm vào để triệu hồi boss đầu tiên.'; }).catch(() => { const m = document.getElementById('wb-mini'); if (m) m.textContent = 'Chưa đọc được boss thế giới (kiểm tra mạng / Firestore Rules).'; });
};

function vWorldBoss() {
  wbStop(); wbCss();
  if (typeof CL === 'undefined' || !CL.ok) return toast('Boss thế giới cần mở game qua start.bat hoặc link web và có Internet.');
  if (!CL.user) { toast('Hãy đăng nhập tài khoản trước để đánh boss thế giới.'); return cloudPanel(); }
  WB.view = 'lobby';
  view.innerHTML = '<div class="card">🌍 Đang kết nối boss thế giới…</div>';
  WB.unsub = wbRef().onSnapshot(sn => {
    WB.doc = sn.exists ? sn.data() : null;
    if (!WB.doc || (WB.doc.dead && Date.now() >= (WB.doc.deadAt || 0) + WB_CFG.respawnMin * 60000)) { wbEnsure().catch(e => wbErr(e)); if (!WB.doc) return; }
    if (WB.doc && WB.doc.dmg >= WB.doc.max && !WB.doc.dead) wbFinish().catch(() => {});
    if (WB.B && !WB.B.over) return wbOnDoc();
    if (WB.view === 'lobby') wbLobby();
  }, e => wbErr(e));
  clearInterval(WB.lt); WB.lt = setInterval(() => { if (tab !== 'fight') return wbStop(); if (WB.view === 'lobby' && WB.doc) wbLobbyTick(); }, 1000);
}
function wbErr(e) { const m = /permission/i.test((e && e.message) || '') ? 'Firestore chưa cho phép boss thế giới: cần dán quy tắc v6 (wboss, wbhist) vào Firebase Rules.' : 'Lỗi boss thế giới: ' + ((e && e.message) || e); if (WB.view === 'lobby') view.innerHTML = `<div class="card bad-t">${esc(m)}</div><div class="row"><button id="wb-back">← Về trận chiến</button></div>`; const b = $('#wb-back'); if (b) b.onclick = () => go('fight'); }
const wbCd = () => Math.max(0, (wbS().next || 0) - Date.now());
async function wbLobby(extra) {
  const d = WB.doc; if (!d) return;
  const uid = CL.user.uid, me = (d.p || {})[uid], b = wbBoss(d), W = wbS();
  let msgs = extra || [];
  // nhận thưởng: boss hiện tại đã chết, hoặc boss cũ mình từng đánh
  if (d.dead && me && !W.claimed.includes(d.gen)) { const L = wbRewards(d); if (L) msgs = msgs.concat([`<b>👑 ${esc(b.n)} đã bị hạ gục! Phần thưởng của bạn:</b>`].concat(L)); }
  if (!WB.claiming) { WB.claiming = true; wbClaimOld().then(arr => { WB.claiming = false; if (arr.length && WB.view === 'lobby') wbLobby(arr.flatMap(o => [`<b>👑 Thưởng boss ${esc(wbBoss(o.d).n)} (đời ${o.d.gen}):</b>`].concat(o.L))); }).catch(() => { WB.claiming = false; }); }
  if (msgs.length) WB.msgs = msgs;
  const share = me && d.max ? me.dmg / d.max : 0;
  view.innerHTML = `${wbCardHTML(d)}
    <div class="card" style="text-align:left">
      ${d.dead ? `<p style="margin:0 0 6px">🗡️ Người kết liễu: <b style="color:#ff9f1c">${esc((d.killer && d.killer.name) || '?')}</b>${d.killer && d.killer.uid === uid ? ' (bạn)' : ''}</p><div class="mean" id="wb-cd">Boss kế tiếp (${esc(WBOSS[((d.idx || 0) + 1) % WBOSS.length].n)}) xuất hiện sau <b id="wb-rs"></b></div>`
        : `<div id="wb-act"></div>`}
      <p class="mut" style="margin:6px 0 0">Sát thương của bạn: <b>${wbFmt((me && me.dmg) || 0)}</b> (${(share * 100).toFixed(3)}%)${d.dead ? '' : ' · Hình thái: ' + (wbRage(d) ? '<b class="bad-t">🔥 Nộ</b> (ATK ×' + WB_CFG.rageAtk + ', tung Skill 2)' : '<b>Cơ bản</b>')}</p>
    </div>
    ${WB.msgs ? `<div class="card" style="text-align:left;border:2px solid var(--gold,#e0b84f)">${WB.msgs.map(l => `<div style="margin:4px 0">${l}</div>`).join('')}</div>` : ''}
    <div class="card" style="text-align:left"><b>📊 Bảng đóng góp</b> <span class="mut">· ${wbBoard(d).length} người đã đánh</span>${wbBoardHTML(d)}</div>
    <div class="card" style="text-align:left"><b>📜 Luật boss thế giới</b><ul class="mut" style="margin:6px 0 0;padding-left:18px;font-size:13px">
      <li>Cả server cùng đánh một boss, máu giữ nguyên giữa các trận cho tới khi bị hạ gục. Thứ tự: Cthulhu → Surtr → Bàn Cổ → lặp lại.</li>
      <li>Máu boss = ${WB_CFG.hpMul} lần máu quái tuần. Boss đánh trả theo cảnh giới của chính bạn.</li>
      <li>Câu hỏi trộn từ HSK1 đến HSK5, không theo tu vi. Mỗi trận ${WB_CFG.sec} giây, nghỉ ${WB_CFG.cdMin} phút giữa 2 trận.</li>
      <li>Trả lời sai: hình thái cơ bản tung Skill 1; dưới ${WB_CFG.rageAt * 100}% máu boss nộ hóa (ATK ×${WB_CFG.rageAtk}, DEF ×${WB_CFG.rageDef}), xen kẽ Skill 2 (×${WB_CFG.skill2Mul}) và Skill 1.</li>
      <li>Khi boss bị hạ, mọi người nhận thưởng theo % sát thương: linh thạch, Yêu Đan, tu vi; từ 0,5% có trang bị boss, từ 3% thêm 1 món Cực Phẩm trở lên, từ ${WB_CFG.ticketShare * 100}% thêm vé quay; top 3 thêm vé quay.</li>
      <li>🗡️ Người kết liễu chắc chắn nhận 1 món <b>Tuyệt Phẩm</b> đúng phẩm cảnh giới của mình kèm 1 <b>thuộc tính ẩn</b> ngẫu nhiên.</li></ul></div>
    <div class="row"><button id="wb-back">← Về trận chiến</button></div>`;
  $('#wb-back').onclick = () => go('fight');
  wbLobbyTick(true);
}
function wbLobbyTick(first) {
  const d = WB.doc; if (!d) return;
  if (d.dead) { const ms = (d.deadAt || 0) + WB_CFG.respawnMin * 60000 - Date.now(), el = $('#wb-rs'); if (el) el.textContent = ms > 0 ? gFmt(ms) : 'ngay bây giờ…'; if (ms <= 0 && !WB.spawning) { WB.spawning = true; wbEnsure().catch(e => wbErr(e)).then(() => { WB.spawning = false; }); } return; }
  const a = $('#wb-act'); if (!a) return;
  const cd = wbCd(), key = cd > 0 ? 'cd' : 'go';
  if (!first && a.dataset.k === key && key === 'cd') { const el = $('#wb-cdt'); if (el) el.textContent = gFmt(cd); return; }
  if (!first && a.dataset.k === key) return;
  a.dataset.k = key;
  a.innerHTML = cd > 0 ? `<div class="mean">⏳ Hồi sức: <b id="wb-cdt">${gFmt(cd)}</b></div>` : `<div class="row"><button class="pri" id="wb-go">⚔️ Khiêu chiến ${esc(wbBoss(d).n)} (${WB_CFG.sec}s)</button></div>`;
  const g = $('#wb-go'); if (g) g.onclick = wbStart;
}

// ---------- trận đánh ----------
function wbStart() {
  const d = WB.doc; if (!d || d.dead) return toast('Boss đã bị hạ gục.');
  if (wbCd() > 0) return toast('Chưa hồi sức: còn ' + gFmt(wbCd()));
  const b = wbBoss(d), ri = wbRi(), st = gStats(), bs0 = gBossStats(ri);
  const my = gElOf(S.hero.char || 'kiem'), a = b.els.filter(e => GEL[my].k.includes(e)).length, dd = b.els.filter(e => GEL[e].k.includes(my)).length, net = a - dd;
  const t = WB_CFG.sec + (st.fx.swift || 0);
  const W = wbS(); W.next = Date.now() + WB_CFG.cdMin * 60000; if (!W.joined.includes(d.gen)) W.joined.push(d.gen); save();
  WB.B = { gen: d.gen, bid: b.k, st, pmax: st.hp, php: st.hp, combo: 0, dmg: 0, correct: 0, wrong: 0, over: false, rageN: 0, atk: bs0.atk, def0: bs0.def, def: bs0.def,
    mdmg: net >= 2 ? 1.75 : net === 1 ? 1.5 : net === 0 ? 1 : .8, mtaken: net > 0 ? .85 : net === 0 ? 1 : 1.25, endAt: Date.now() + t * 1000, total: t, rage: false };
  const B = WB.B; WB.view = 'fight'; WB.msgs = null;
  const bs = { id: b.id, n: b.n, h: b.h };
  view.innerHTML = gBattleHTML(bs, { p: 'wb', tm: t + 's', items: 1,
    sub: `<span class="wb-form" id="wb-form"></span>`,
    info: `<b>${esc(b.n)}</b> · ${esc(b.t)} · Hệ ${esc(b.el)} · câu hỏi HSK1–5<br><span class="mut">${net > 0 ? 'Bạn khắc chế boss: sát thương ×' + B.mdmg : net < 0 ? 'Boss khắc chế bạn: sát thương ×' + B.mdmg : 'Không khắc chế'}</span>`,
    hint: 'Phím 1–4 chọn đáp án · Enter sang câu tiếp / bỏ qua chiêu' });
  const sc = view.querySelector('.gbs'); if (sc) sc.classList.add('wb-arena');
  try { if (window.VFX) { VFX.preload('wb_' + b.k); VFX.preload(S.hero.char || 'kiem'); } } catch (e) {}
  clearInterval(WB.tm); WB.tm = setInterval(wbTick, 250);
  wbOnDoc(); wbNextQ();
}
function wbBars() {
  const B = WB.B, d = WB.doc; if (!B || !d) return;
  const hb = $('#wb-bh'); if (hb) { hb.style.width = Math.max(0, wbLeft(d) / d.max * 100) + '%'; $('#wb-bt').textContent = wbFmt(wbLeft(d)) + ' / ' + wbFmt(d.max); }
  const pb = $('#wb-ph'); if (pb) { pb.style.width = Math.max(0, B.php / B.pmax * 100) + '%'; $('#wb-pt').textContent = Math.max(0, Math.round(B.php)) + ' / ' + B.pmax; }
  gRage('wb', B.combo); const cb = $('#wb-cb'); if (cb) cb.textContent = B.combo ? 'x' + B.combo : '';
}
function wbOnDoc() {
  const B = WB.B, d = WB.doc; if (!B || B.over || !d) return;
  if (d.gen !== B.gen || d.dead) { wbBars(); return wbEnd(d.gen !== B.gen || d.dead ? 'killed' : 'time'); }
  const rage = wbRage(d);
  if (rage !== B.rage) {
    B.rage = rage; B.def = Math.round(B.def0 * (rage ? WB_CFG.rageDef : 1));
    const sc = view.querySelector('.gbs'); if (sc) sc.classList.toggle('wb-rage', rage);
    if (rage && typeof gArSpawn === 'function') gArSpawn(`<div class="ar-n" style="font-size:22px;color:#ff6a5a">🔥 ${esc(wbBoss(d).n)} NỘ HÓA!</div>`, 28, 6, 1600);
  }
  const f = $('#wb-form'); if (f) f.textContent = rage ? '🔥 Hình thái nộ' : 'Hình thái cơ bản';
  wbBars();
}
function wbTick() {
  const B = WB.B; if (!B || B.over) return clearInterval(WB.tm);
  if (tab !== 'fight') return wbStop();
  if (B.pauseAt) { const el = $('#wb-tm'); if (el) el.textContent = '⏸'; return; }
  const left = Math.max(0, B.endAt - Date.now()), el = $('#wb-tm');
  if (el) { el.textContent = Math.ceil(left / 1000) + 's'; const tb = $('#wb-tb'); if (tb) tb.style.width = Math.min(100, left / (B.total * 1000) * 100) + '%'; }
  if (left <= 0) wbEnd('time');
}
function wbNextQ() {
  const B = WB.B; if (!B || B.over) return;
  if (B.pauseAt && !B.freezeQ) { B.endAt += Date.now() - B.pauseAt; B.pauseAt = 0; }
  const q = B.q = wbQuestion(); B.locked = false;
  $('#wb-q').innerHTML = `${q.stem}<div id="wb-o">${q.opts.map((o, i) => `<button class="opt" data-i="${i}"><span class="kn">${i + 1}</span>${o.label}</button>`).join('')}</div>`;
  const sp = $('#gq-spk'); if (sp) sp.onclick = () => speak(q.word);
  if (q.speakOnShow && q.word) speak(q.word);
  $('#wb-o').onclick = e => { const b = e.target.closest('.opt'); if (b && !B.locked && !B.over) wbAnswer(+b.dataset.i); };
  biMount(null, B, 'wb');
}
async function wbAnswer(i) {
  const B = WB.B, q = B.q, right = q.opts[i].ok, d = WB.doc; B.locked = true;
  if (B.freezeQ) { B.endAt += Date.now() - B.pauseAt; B.pauseAt = 0; B.freezeQ = false; } // hết Định Thời Phù
  const btns = [...document.querySelectorAll('#wb-o .opt')];
  btns[i].classList.add(right ? 'ok' : 'no'); btns[q.opts.findIndex(o => o.ok)].classList.add('ok');
  if (q.speakOnAnswer && q.word) speak(q.word);
  rpgOnAnswer(right);
  let log = '', total = 0, ult = null, bossSkill = null, hurt = null;
  if (right) {
    B.correct++; B.combo++;
    total = cpHit(B); log = total ? `⚔️ ${wbFmt(total)} sát thương` : '💨 Trượt!';
    const ev = fxUltCombo();
    if (B.combo % ev !== 0) gArenaFx(total ? 'atk' : 'miss', { dmg: total });
    const c = fxCur(); if (c && c.fx === 'heal') { const h = Math.round(B.pmax * c.v / 100); B.php = Math.min(B.pmax, B.php + h); log += ` · 💚 +${h} HP`; }
    if (c && c.fx === 'time') { B.endAt += c.v * 1000; B.total += c.v; log += ` · ⏳ +${c.v} giây`; }
    if (B.combo % ev === 0) {
      const ud = Math.max(1, cpHit(B, GULT_MULT * fxUltMul())); total += ud; ult = gUltEl(); B.ultDmg = ud; B.ult2 = 0;
      const dragon = typeof gEqPetSp === 'function' && gEqPetSp('double');
      if (dragon && Math.random() * 100 < dragon.v) { const u2 = Math.max(1, cpHit(B, GULT_MULT * fxUltMul())); total += u2; B.ult2 = u2; log = `🐉 <b>Song Long</b>: tung chiêu lần 2 thêm ${wbFmt(u2)} sát thương<br>` + log; }
      log = ((window.vfxSkillLog && vfxSkillLog(B.combo, ev, ud)) || `🌟 <b>Chiêu cuối</b>: ${wbFmt(ud)} sát thương<br>`) + log;
    }
    if (total && B.st.fx.vamp) B.php = Math.min(B.pmax, B.php + Math.round(total * B.st.fx.vamp / 100));
    if (total) {
      B.dmg += total;
      wbHit(total).then(r => { if (r && r.kill) { B.kill = true; toast('🗡️ Bạn đã kết liễu boss thế giới!'); } }).catch(e => { if (/permission/i.test(e.message)) toast('Firestore từ chối ghi sát thương boss thế giới (cần quy tắc v6).'); });
    }
  } else {
    B.wrong++;
    const sv = fxOnWrong(B);
    if (!sv || !sv.keepCombo) B.combo = 0;
    if (sv) { log = sv.log; gArenaFx('block'); }
    else {
      const rage = wbRage(d), s2 = rage && B.rageN++ % 2 === 0, atk = B.atk * (rage ? WB_CFG.rageAtk : 1) * (s2 ? WB_CFG.skill2Mul : 1);
      const dm = Math.round(Math.max(1, atk * (.9 + Math.random() * .2) * B.mtaken - B.st.def * .5) * (1 - (B.st.fx.guard || 0) / 100));
      B.php -= dm; hurt = { dmg: dm }; bossSkill = s2 ? 'ultimate' : 'normal';
      const sk = window.VFX && VFX.chars['wb_' + B.bid], skn = sk ? sk[bossSkill] : null;
      log = `💥 ${esc(wbBoss(d).n)} ${skn ? `tung <b>${skn.skillName} ${skn.chineseName}</b>` : 'phản công'}: -${dm} HP`;
    }
  }
  if (!hurt) wbBars();
  $('#wb-log').innerHTML = `${log}<div class="mut" style="margin-top:4px">${q.expl}</div>`;
  biMount(null, B, 'wb');
  const next = () => {
    if (!WB.B || WB.B !== B || B.over) return;
    if (B.php <= 0) return setTimeout(() => wbEnd('dead'), 700);
    B.goNext = () => { clearTimeout(B.nt); B.goNext = null; wbNextQ(); };
    B.nt = setTimeout(B.goNext, right ? 1100 : 1500);
  };
  if (ult) {
    B.pauseAt = Date.now();
    const ua = dmg => ({ boss: 'bosses/wb_' + B.bid + '.webp', arena: { combo: B.combo, every: fxUltCombo(), dmg } });
    await gUltPlay(ult, ua(B.ultDmg));
    if (B.ult2 && WB.B === B && !B.over) { gSongLongFx(B.ult2); await gUltPlay(ult, ua(B.ult2)); }
    if (B.pauseAt) { B.endAt += Date.now() - B.pauseAt; B.pauseAt = 0; }
  }
  if (hurt) {
    B.pauseAt = Date.now(); // đồng hồ dừng trong lúc boss tung chiêu
    const P = document.getElementById('ar-p'), Bo = document.getElementById('ar-b');
    let done = false; const onHit = () => { if (done) return; done = true; gArHurt(hurt, true); wbBars(); };
    let pr = window.playWorldBossSkill ? playWorldBossSkill(B.bid, bossSkill, { onImpact: onHit }) : null;
    if (!pr && window.playMonsterClawStrike) pr = playMonsterClawStrike(Bo, P, { boss: true, onImpact: onHit });
    if (pr) await pr; else gArenaFx('hurt', hurt);
    onHit();
    if (B.pauseAt) { B.endAt += Date.now() - B.pauseAt; B.pauseAt = 0; }
  }
  next();
}
function wbEnd(reason) {
  const B = WB.B; if (!B || B.over) return; B.over = true; clearTimeout(B.nt); clearInterval(WB.tm);
  const d = WB.doc || {}, b = WBOSS.find(x => x.k === B.bid) || WBOSS[0];
  const base = gWeekBase(gWeekStats(wbRi()).max), frac = B.dmg / base;
  const ls = lsGain(Math.round(8 + Math.min(60, frac * 60))), cores = Math.max(1, Math.round(frac * 25)), xp = 15 + B.correct * 8;
  S.ls += ls; S.cores += cores; save(); addXP(xp); header();
  const R = { killed: d.gen === B.gen && d.killer ? '👑 Boss đã bị hạ gục!' : '👑 Boss đã bị hạ gục!', dead: '😵 Bạn bị trọng thương!', time: '⏳ Hết giờ!' }[reason] || 'Kết thúc trận';
  WB.view = 'result';
  view.innerHTML = `<div class="card"><div class="han" style="font-size:52px">${reason === 'killed' ? '👑' : '⚔️'}</div><h3 style="margin:4px 0">${R}</h3>
    <div class="mean">Sát thương trận này: <b>${wbFmt(B.dmg)}</b> · Đúng ${B.correct} · Sai ${B.wrong}</div>
    ${B.kill ? '<p>🗡️ <b>Bạn là người kết liễu!</b> Phần thưởng kết liễu nhận ở màn boss thế giới.</p>' : ''}
    <p style="margin:8px 0">Thưởng tham gia: +${ls} 💎 · +${cores} Yêu Đan · +${xp} tu vi</p>
    <p class="mut">Thưởng lớn theo % đóng góp chia khi ${esc(b.n)} bị hạ gục. Trận kế tiếp mở sau ${WB_CFG.cdMin} phút.</p></div>
    <div class="row"><button class="pri" id="wb-lobby">🌍 Về boss thế giới</button><button id="wb-back">← Về trận chiến</button></div>`;
  WB.B = null;
  $('#wb-lobby').onclick = () => { WB.view = 'lobby'; wbLobby(); };
  $('#wb-back').onclick = () => go('fight');
}
// Enter / Space: sang câu tiếp ngay
document.addEventListener('keydown', e => {
  const B = WB.B; if (!B || B.over || tab !== 'fight') return;
  if (/^(INPUT|TEXTAREA)$/.test((e.target && e.target.tagName) || '')) return;
  if ((e.key === 'Enter' || e.key === ' ') && B.goNext) { e.preventDefault(); B.goNext(); } // phím 1–4 đã có ở rpg.js
});
