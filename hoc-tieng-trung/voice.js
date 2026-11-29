/* ==== Thiết lập giọng đọc ====
   Nguồn đọc:
   - 'pack:<id>'  : file mp3 thu sẵn (VPACKS, mặc định audio/ = Xiaoxiao của Microsoft Edge TTS).
   - 'tts'        : giọng có sẵn trong trình duyệt / hệ điều hành (speechSynthesis), chọn được từng giọng.
   Từ không có file mp3 (từ tự thêm, câu ngữ pháp) luôn đọc bằng giọng trình duyệt đã chọn.
   Lưu trong localStorage 'zh_voice_v1' (chỉ trên máy này, không đồng bộ). */
(function () {
  // Thêm gói giọng mới: tạo thư mục bằng tools/gen_audio.py <giọng> <thư mục>, rồi thêm 1 dòng ở đây.
  const VPACKS = [
    { id: 'xiaoxiao', dir: 'audio', name: 'Xiaoxiao (nữ, giọng chuẩn)', note: 'Thu sẵn, rõ, đọc được khi mạng yếu' },
  ];
  const VKEY = 'zh_voice_v1';
  const DEF = { src: 'pack:xiaoxiao', voice: '', rate: 1, vol: 1, auto: true };
  let V = Object.assign({}, DEF);
  try { Object.assign(V, JSON.parse(localStorage.getItem(VKEY) || '{}')); } catch (e) {}
  const vSave = () => { try { localStorage.setItem(VKEY, JSON.stringify(V)); } catch (e) {} };

  const hasTTS = 'speechSynthesis' in window;
  const isZh = v => /^(zh|cmn|yue)([-_]|$)/i.test(v.lang);
  function zhVoices() {
    if (!hasTTS) return [];
    const rank = v => (/zh[-_]CN|zh-Hans|cmn/i.test(v.lang) ? 0 : /TW|Hant/i.test(v.lang) ? 1 : 2) * 10 + (/natural|online|neural|google/i.test(v.name) ? 0 : 1);
    return speechSynthesis.getVoices().filter(isZh).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }
  function pickVoice() {
    const vs = zhVoices();
    return vs.find(v => v.voiceURI === V.voice) || vs.find(v => /zh[-_]CN|zh-Hans/i.test(v.lang)) || vs[0] || null;
  }
  const langNote = l => /HK|yue/i.test(l) ? 'tiếng Quảng' : /TW|Hant/i.test(l) ? 'Đài Loan' : /CN|Hans|cmn/i.test(l) ? 'Phổ thông' : l;

  let au = null;
  function stopAll() { if (au) { au.pause(); au = null; } if (hasTTS && (speechSynthesis.speaking || speechSynthesis.pending)) { ttsSeq++; speechSynthesis.cancel(); } }

  // Chrome/Edge hay "nuốt" câu đọc khi gọi speak() ngay sau cancel(), hoặc kẹt ở trạng thái tạm dừng,
  // và giọng Online (Natural) của Edge cần mạng tới máy chủ Microsoft. Nên: chờ một nhịp sau cancel,
  // resume(), giữ tham chiếu utterance, và nếu không bắt đầu đọc được thì thử lại / chuyển sang giọng trên máy.
  let ttsU = null, ttsSeq = 0, ttsWarned = false;
  function ttsSay(t, _try) {
    if (!hasTTS || !t) return;
    const seq = ++ttsSeq, tryN = _try || 0;
    const busy = speechSynthesis.speaking || speechSynthesis.pending;
    if (busy) speechSynthesis.cancel();
    const go = () => {
      if (seq !== ttsSeq) return;
      const vs = zhVoices();
      let v = pickVoice();
      if (tryN >= 2) v = vs.find(x => x.localService && /zh[-_]CN|zh-Hans|cmn/i.test(x.lang)) || vs.find(x => x.localService) || v;
      const u = ttsU = new SpeechSynthesisUtterance(t);
      u.lang = v ? v.lang : 'zh-CN';
      if (v) u.voice = v;
      u.rate = Math.max(0.3, Math.min(2, 0.85 * V.rate));
      u.volume = V.vol;
      let started = false;
      u.onstart = () => { started = true; };
      u.onerror = e => { console.warn('TTS lỗi:', e.error, v && v.name); if (!started && e.error !== 'interrupted' && e.error !== 'canceled') retry(); };
      const retry = () => {
        if (seq !== ttsSeq || started) return;
        if (tryN < 2) { ttsSay(t, tryN + 1); return; }
        if (!ttsWarned && typeof toast === 'function') { ttsWarned = true; toast('Giọng trình duyệt không phát được. Giọng "Online" cần mạng; hãy thử chọn giọng khác hoặc dùng giọng thu sẵn.'); }
      };
      speechSynthesis.resume();
      speechSynthesis.speak(u);
      setTimeout(() => { if (!started && seq === ttsSeq && !speechSynthesis.speaking) retry(); }, v && !v.localService ? 2500 : 1200);
    };
    busy || tryN ? setTimeout(go, 120) : go();
  }
  function packSay(pack, w) {
    const src = (pack.dir === 'audio' && window.AUDIO && window.AUDIO[w.id]) || (pack.dir + '/' + w.id + '.mp3');
    stopAll();
    const a = au = new Audio(src);
    a.volume = V.vol;
    a.playbackRate = V.rate;
    a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = true;
    a.play().catch(err => { if (au === a) { console.warn('Audio lỗi:', err); ttsSay(w.h); } });
  }

  // Bấm nút loa (#spk, #gq-spk) là đọc theo yêu cầu; còn lại là tự đọc khi hiện thẻ/đáp án.
  function manual() {
    const e = window.event;
    return !!(e && e.target && e.target.closest && e.target.closest('#spk,#gq-spk,.spk,.vs-test'));
  }

  function say(w) {
    const pk = V.src.startsWith('pack:') && VPACKS.find(p => 'pack:' + p.id === V.src);
    if (pk && /^s\d+$/.test(w.id)) return packSay(pk, w);
    ttsSay(w.h);
  }
  window.vSpeak = function (w) {
    if (!w) return;
    if (!V.auto && !manual()) return;
    say(w);
  };
  window.vSpeakText = t => ttsSay(t);

  // ---------- giao diện ----------
  const css = `
#vchip{font-size:15px}
#vset{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5);padding:16px}
#vset.hide{display:none}
#vset .vs-box{background:var(--card);color:var(--tx);border:1px solid var(--goldl,var(--bd));border-radius:16px;width:min(460px,100%);max-height:calc(100vh - 32px);overflow:auto;padding:16px 16px 14px;box-shadow:0 20px 50px -20px rgba(0,0,0,.7)}
#vset h3{margin:0 0 10px;font-family:var(--serif,inherit);font-size:19px;display:flex;align-items:center;gap:8px}
#vset h3 button{margin-left:auto;border:0;background:none;color:var(--mut);font-size:22px;cursor:pointer;line-height:1}
#vset .vs-sec{margin:12px 0 6px;font-size:13px;color:var(--mut);font-weight:600;text-transform:uppercase;letter-spacing:.4px}
#vset label.vs-opt{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border:1px solid var(--bd);border-radius:11px;margin-bottom:6px;cursor:pointer;background:var(--card2,var(--card))}
#vset label.vs-opt.on{border-color:var(--ac);box-shadow:0 0 0 1px var(--ac) inset}
#vset input[type=radio],#vset input[type=checkbox]{width:auto;flex:none;margin:3px 0 0;padding:0;accent-color:var(--ac)}
#vset label.vs-opt>span{flex:1;text-align:left}
#vset .vs-opt small{display:block;color:var(--mut);font-size:12.5px;margin-top:1px}
#vset select{width:100%;padding:8px;border-radius:9px;border:1px solid var(--bd);background:var(--card);color:var(--tx);font-size:14px;margin-top:6px}
#vset .vs-row{display:flex;align-items:center;gap:10px;margin:8px 0}
#vset .vs-row span:first-child{min-width:72px}
#vset .vs-row input[type=range]{flex:1;width:auto;min-width:0;padding:0;accent-color:var(--ac)}
#vset .vs-row b{min-width:44px;text-align:right;font-variant-numeric:tabular-nums}
#vset .vs-hint{font-size:12.5px;color:var(--mut);margin:6px 0 0;line-height:1.45}
#vset .vs-btns{display:flex;gap:8px;margin-top:14px}
#vset .vs-btns button{flex:1;padding:9px;border-radius:10px;border:1px solid var(--bd);background:var(--card2,var(--card));color:var(--tx);font-size:15px;cursor:pointer}
#vset .vs-btns button.pri{background:var(--ac);border-color:var(--ac);color:var(--onac,#fff)}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const ov = document.createElement('div');
  ov.id = 'vset'; ov.className = 'modal hide';
  ov.innerHTML = '<div class="vs-box" role="dialog" aria-label="Thiết lập giọng đọc"></div>';
  document.body.appendChild(ov);
  ov.addEventListener('click', e => { if (e.target === ov) closeSet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.classList.contains('hide')) closeSet(); });

  const sample = () => {
    const ws = (typeof S !== 'undefined' && S.words || []).filter(w => /^s\d+$/.test(w.id) && w.h.length >= 2 && w.h.length <= 4);
    return ws.length ? ws[Math.random() * ws.length | 0] : { id: 's1', h: '你' };
  };
  const pct = x => Math.round(x * 100) + '%';

  function render() {
    const box = ov.firstChild;
    const vs = zhVoices();
    const cur = pickVoice();
    const packs = VPACKS.map(p => `
      <label class="vs-opt ${V.src === 'pack:' + p.id ? 'on' : ''}"><input type="radio" name="vsrc" value="pack:${p.id}" ${V.src === 'pack:' + p.id ? 'checked' : ''}>
      <span>🎙️ ${p.name}<small>${p.note}</small></span></label>`).join('');
    const opts = vs.map(v => `<option value="${esc(v.voiceURI)}" ${cur && v.voiceURI === cur.voiceURI ? 'selected' : ''}>${esc(v.name)} · ${langNote(v.lang)}${v.localService ? '' : ' · online'}</option>`).join('');
    const ttsInfo = !hasTTS ? 'Trình duyệt này không có giọng đọc.'
      : !vs.length ? 'Máy này chưa có giọng tiếng Trung. Trên Windows: Cài đặt → Thời gian và ngôn ngữ → Giọng nói → Thêm giọng "Chinese (Simplified)". Trình duyệt Microsoft Edge có sẵn nhiều giọng tự nhiên (Xiaoxiao, Yunxi, Xiaoyi...).'
      : `Có ${vs.length} giọng tiếng Trung trên máy này. Mẹo: Microsoft Edge có các giọng "Online (Natural)" rất tự nhiên; Chrome có giọng Google.`;
    box.innerHTML = `
      <h3>🔊 Giọng đọc <button class="vs-x" aria-label="Đóng">×</button></h3>
      <div class="vs-sec">Nguồn đọc</div>
      ${packs}
      <label class="vs-opt ${V.src === 'tts' ? 'on' : ''}"><input type="radio" name="vsrc" value="tts" ${V.src === 'tts' ? 'checked' : ''} ${hasTTS ? '' : 'disabled'}>
      <span>💻 Giọng của trình duyệt / máy<small>Chọn được giọng nam, nữ, Đài Loan... tuỳ máy</small></span></label>
      <select id="vs-voice" ${vs.length ? '' : 'disabled'}>${opts || '<option>Không có giọng tiếng Trung</option>'}</select>
      <p class="vs-hint">${ttsInfo}<br>Từ không có file thu sẵn (từ bạn tự thêm, câu ngữ pháp) luôn đọc bằng giọng trình duyệt ở trên.</p>
      <div class="vs-sec">Cách đọc</div>
      <div class="vs-row"><span>Tốc độ</span><input type="range" id="vs-rate" min="0.5" max="1.5" step="0.05" value="${V.rate}"><b id="vs-rate-v">${pct(V.rate)}</b></div>
      <div class="vs-row"><span>Âm lượng</span><input type="range" id="vs-vol" min="0.1" max="1" step="0.05" value="${V.vol}"><b id="vs-vol-v">${pct(V.vol)}</b></div>
      <label class="vs-opt ${V.auto ? 'on' : ''}" style="margin-top:6px"><input type="checkbox" id="vs-auto" ${V.auto ? 'checked' : ''}><span>Tự đọc khi hiện từ / đáp án<small>Tắt thì chỉ đọc khi bấm nút 🔊</small></span></label>
      <div class="vs-btns"><button class="vs-test">▶ Nghe thử</button><button class="pri vs-ok">Xong</button></div>`;
    box.querySelector('.vs-x').onclick = closeSet;
    box.querySelector('.vs-ok').onclick = closeSet;
    box.querySelector('.vs-test').onclick = () => say(sample());
    box.querySelectorAll('input[name=vsrc]').forEach(r => r.onchange = () => { V.src = r.value; vSave(); render(); say(sample()); });
    const sel = box.querySelector('#vs-voice');
    sel.onchange = () => { V.voice = sel.value; if (V.src !== 'tts') V.src = 'tts'; vSave(); render(); say(sample()); };
    const rate = box.querySelector('#vs-rate');
    rate.oninput = () => { V.rate = +rate.value; box.querySelector('#vs-rate-v').textContent = pct(V.rate); vSave(); };
    rate.onchange = () => say(sample());
    const vol = box.querySelector('#vs-vol');
    vol.oninput = () => { V.vol = +vol.value; box.querySelector('#vs-vol-v').textContent = pct(V.vol); vSave(); };
    box.querySelector('#vs-auto').onchange = e => { V.auto = e.target.checked; vSave(); render(); };
  }
  function openSet() { render(); ov.classList.remove('hide'); }
  function closeSet() { ov.classList.add('hide'); }
  window.vOpenSettings = openSet;
  if (hasTTS) speechSynthesis.addEventListener('voiceschanged', () => { if (!ov.classList.contains('hide')) render(); });

  // nút 🔊 ở thanh trên cùng
  const top = document.querySelector('.top');
  if (top) {
    const b = document.createElement('button');
    b.className = 'chip'; b.id = 'vchip'; b.title = 'Thiết lập giọng đọc'; b.textContent = '🔊';
    b.onclick = openSet;
    const lv = document.getElementById('lvchip');
    lv && lv.nextSibling ? top.insertBefore(b, lv.nextSibling) : top.appendChild(b);
  }
})();
