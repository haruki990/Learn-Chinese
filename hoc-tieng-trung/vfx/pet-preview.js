// =====================================================================
// PET PREVIEW (chỉ cho người phát triển): mở index.html?pet=1, hoặc trang xem thử độc lập (tools/pet/build_pet_preview.js)
// Dựng thẻ nhân vật thật + linh thú động, chỉnh thông số trực tiếp. Không đổi S / save / cửa hàng.
// =====================================================================
(function () {
  'use strict';
  const F = window.PetFX; if (!F) return;
  const $ = s => document.querySelector(s);
  const NAMES = window.PET_PREVIEW_NAMES || { pet_dragon: 'Tiểu Thanh Long', pet_tiger: 'Bạch Hổ con', pet_phoenix: 'Tiểu Phượng Hoàng' };
  const ST = { pet: Object.keys(F.registry)[0], char: 'kiem', anim: true, w: 270 };
  const css = `
.petp{background:rgba(9,14,22,.92);color:#e6f6ff;border:1px solid rgba(41,201,245,.35);border-radius:12px;padding:12px;margin-top:10px;text-align:left;font:14px system-ui}
.petp h4{margin:0 0 6px;font-size:15px;color:#9fe6ff}
.petp .r{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:8px 0}
.petp button{border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.07);color:#e6f6ff;border-radius:8px;padding:7px 10px;font:600 13px system-ui;cursor:pointer}
.petp button.on{background:#29c9f5;color:#06121c;border-color:#29c9f5}
.petp label{display:inline-flex;gap:6px;align-items:center;font-size:13px}
.petp input[type=range]{width:120px}
.petp select{background:#0b1622;color:#e6f6ff;border:1px solid rgba(255,255,255,.22);border-radius:6px;padding:5px}
.petp .stat{font:12px ui-monospace,Menlo,monospace;color:#bfefff;white-space:pre-wrap;line-height:1.5;background:rgba(0,0,0,.35);padding:6px 8px;border-radius:8px;min-height:3em}
.petp-stagewrap{display:flex;justify-content:center;padding:28px 0 18px;overflow:hidden}
.petp-stagewrap .stage{margin:0}`;

  function charSrc(id) { return (window.PET_PREVIEW_CHARS || {})[id] || ('chars/' + id + '_card.webp'); }
  function staticSrc(id) { return (window.PET_PREVIEW_STATIC || {})[id] || ('items/' + id + '.webp'); }
  function chars() { return Object.keys(window.PET_PREVIEW_CHARS || { kiem: 1, hoa: 1, thuy: 1, bang: 1, thu: 1 }); }

  function stageHTML() {
    const anim = ST.anim, id = ST.pet;
    return `<div class="stage${anim ? ' pet-stage' : ''}" ${anim ? `data-pet="${id}" data-pet-force="1"` : ''} style="width:${ST.w}px">
      <div class="frm" style="background:linear-gradient(135deg,#e9d39a,#a9822f)">${anim ? '<div class="pet-l0"></div><canvas class="pet-cv-b"></canvas>' : ''}<img src="${charSrc(ST.char)}" alt="" style="width:100%;display:block;border-radius:13px;${anim ? 'position:relative;z-index:1;background:none' : 'background:radial-gradient(circle at 50% 42%,#5a5288 0%,#2a2640 70%,#1d1a2c 100%)'}"></div>
      <img class="peti" src="${staticSrc(id)}" alt="">${anim ? '<canvas class="pet-cv-f"></canvas>' : ''}</div>`;
  }
  let cur = null;
  function rebuild() {
    const box = $('#petp-stage'); if (!box) return;
    const keep = cur && cur.opt ? Object.assign({}, cur.opt) : null, paused = cur && cur.paused;
    box.innerHTML = stageHTML(); cur = null;
    F.scan(box);
    const st = box.querySelector('.stage'); const p = st && st._pet;
    if (p) { cur = p; if (keep) Object.assign(p.opt, keep); p.paused = paused; p.dbg = $('#pp-info') && $('#pp-info').checked; }
    syncFrames();
  }
  function cfg() { return F.registry[ST.pet]; }
  function slider(id, label, key, min, max, step, fmt) {
    return `<label>${label} <input type="range" id="${id}" data-k="${key}" min="${min}" max="${max}" step="${step}"> <b id="${id}-v"></b></label>`;
  }
  const SL = [['pp-spd', 'Tốc độ vòng (ms)', 'orbitDuration', 3000, 16000, 250], ['pp-rx', 'Bán kính ngang', 'radiusX', .2, .7, .01], ['pp-ry', 'Bán kính dọc', 'radiusY', .03, .35, .01],
    ['pp-sz', 'Cỡ linh thú', 'petScale', .18, .6, .01], ['pp-bob', 'Biên độ nhấp nhô', 'bobAmplitude', 0, .08, .005], ['pp-cy', 'Tâm dọc', 'centerY', .3, .95, .01]];
  function syncSliders() {
    const c = cfg();
    for (const [id, , k] of SL) { const el = $('#' + id); if (el) { el.value = c[k]; $('#' + id + '-v').textContent = (+c[k]).toFixed(k === 'orbitDuration' ? 0 : 2); } }
  }
  function syncFrames() {
    const sel = $('#pp-frame'); if (!sel) return; const c = cfg();
    sel.innerHTML = '<option value="auto">Tự động theo hướng bay</option>' + Array.from({ length: c.frameCount || c.cols * c.rows }, (_, i) => `<option value="${i}">Khung ${i}</option>`).join('');
  }
  function build(host) {
    if (!$('#petp-css')) { const s = document.createElement('style'); s.id = 'petp-css'; s.textContent = css; document.head.appendChild(s); }
    host.innerHTML = `<div id="petp-stage" class="petp-stagewrap"></div>
    <div class="petp"><h4>🐉 Pet Animation Preview</h4>
      <div class="r"><label>Linh thú <select id="pp-pet">${Object.keys(F.registry).map(k => `<option value="${k}">${NAMES[k] || k}</option>`).join('')}</select></label>
        <label>Nhân vật <select id="pp-char">${chars().map(k => `<option>${k}</option>`).join('')}</select></label>
        <label>Cỡ thẻ <select id="pp-w"><option>200</option><option selected>270</option><option>340</option></select></label></div>
      <div class="r"><button id="pp-play" class="on">⏸ Tạm dừng</button><button id="pp-mode" class="on">Động</button><button id="pp-rest">Nghỉ ngay</button></div>
      <div class="r">${SL.map(s => slider(...s)).join('')}</div>
      <div class="r"><label>Khung <select id="pp-frame"></select></label><label><input type="checkbox" id="pp-flip"> lật ngang</label></div>
      <div class="r"><label><input type="checkbox" id="pp-depth" checked> Trước/sau (độ sâu)</label><label><input type="checkbox" id="pp-part" checked> Hạt linh khí</label>
        <label><input type="checkbox" id="pp-path"> Vẽ quỹ đạo</label><label><input type="checkbox" id="pp-info"> Số khung trên linh thú</label></div>
      <div class="stat" id="pp-stat"></div>
      <small style="color:#9ab">Quỹ đạo: cam = nửa sau (sau lưng nhân vật), xanh = nửa trước. Thông số chỉ đổi trong trang này.</small></div>`;
    const on = (id, ev, fn) => $('#' + id).addEventListener(ev, fn);
    on('pp-pet', 'change', e => { ST.pet = e.target.value; syncSliders(); rebuild(); });
    on('pp-char', 'change', e => { ST.char = e.target.value; rebuild(); });
    on('pp-w', 'change', e => { ST.w = +e.target.value; rebuild(); });
    on('pp-play', 'click', e => { if (!cur) return; cur.paused = !cur.paused; e.target.textContent = cur.paused ? '▶ Chạy' : '⏸ Tạm dừng'; e.target.classList.toggle('on', !cur.paused); });
    on('pp-mode', 'click', e => { ST.anim = !ST.anim; e.target.textContent = ST.anim ? 'Động' : 'Ảnh tĩnh (như cũ)'; e.target.classList.toggle('on', ST.anim); rebuild(); });
    on('pp-rest', 'click', () => { if (cur && cur.state === 'ORBIT') cur.restAt = cur.th + Math.PI * .6; });
    for (const [id, , k] of SL) on(id, 'input', e => { cfg()[k] = +e.target.value; $('#' + id + '-v').textContent = (+e.target.value).toFixed(k === 'orbitDuration' ? 0 : 2); if (cur) { cur.W = 0; } });
    const fr = () => { if (!cur) return; const v = $('#pp-frame').value; cur.opt.frame = v === 'auto' ? null : +v; cur.opt.flip = $('#pp-flip').checked; };
    on('pp-frame', 'change', fr); on('pp-flip', 'change', fr);
    on('pp-depth', 'change', e => cur && (cur.opt.depth = e.target.checked));
    on('pp-part', 'change', e => cur && (cur.opt.particles = e.target.checked));
    on('pp-path', 'change', e => cur && (cur.opt.path = e.target.checked));
    on('pp-info', 'change', e => cur && (cur.dbg = e.target.checked));
    syncSliders(); rebuild();
    setInterval(() => {
      const s = $('#pp-stat'); if (!s) return;
      if (!ST.anim) { s.textContent = 'Ảnh tĩnh: giống giao diện hiện tại'; return; }
      if (!cur) { s.textContent = 'Đang tải atlas...'; return; }
      const i = cur.info; s.textContent = `trạng thái ${i.state || '-'} · khung ${i.frame} (${String(i.frame).startsWith('-') ? 'lật ngang' : 'gốc'}) · hướng bay ${i.head}°\nlớp ${i.layer} · độ sâu ${i.depth} · hạt ${i.parts}/${cfg().particleLimit} · kiểu ${cfg().motionType}`;
    }, 200);
  }
  F.preview = { build, rebuild, ST };
  if (window.PET_PREVIEW_HOST) build(document.querySelector(window.PET_PREVIEW_HOST));
})();
