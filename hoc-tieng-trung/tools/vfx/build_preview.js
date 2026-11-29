// Đóng gói VFX Preview thành 1 file HTML độc lập (ảnh nhúng base64) để xem thử trước khi merge.
// Chạy trong thư mục hoc-tieng-trung:  node tools/vfx/build_preview.js <file-ra.html> [charId]
// Dùng đúng code vfx/*.js, CSS sân đấu GAR_CSS trong rpg.js, ảnh nền/boss/nhân vật thật.
const fs = require('fs'), path = require('path');
const out = process.argv[2] || 'vfx-preview-standalone.html', CH = process.argv[3] || 'kiem', FRAG = process.argv.includes('--fragment'); // --fragment: bỏ <html><head><body> (trang Artifact tự bọc)
const rd = f => fs.readFileSync(f, 'utf8'), b64 = f => 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64');
const rpg = rd('rpg.js');
const GAR_CSS = rpg.match(/const GAR_CSS = `([\s\S]*?)`;/)[1] + rpg.match(/\.gbs\{position:relative[\s\S]*?`;/)[0].slice(0, -2);
const GBGC = eval('(' + rpg.match(/const GBGC = (\{[\s\S]*?\});/)[1] + ')');
const gArSpawnSrc = rpg.match(/function gArSpawn\([\s\S]*?\n\}/)[0], gArReplaySrc = rpg.match(/const gArReplay = [^\n]*/)[0];
global.window = {}; const data = rd('rpg-data.js').replace(/^const GBOSS/m, 'global.GBOSS');
eval(data.slice(0, data.indexOf('];', data.indexOf('global.GBOSS')) + 2));
const bosses = GBOSS.filter(b => fs.existsSync('bg/' + b.id + '.webp') && fs.existsSync('bosses/' + b.id + '.webp'));
const BIMG = {}; bosses.forEach(b => BIMG[b.id] = { bg: b64('bg/' + b.id + '.webp'), img: b64('bosses/' + b.id + '.webp'), c: GBGC[b.id] || '#0d0c12', n: b.n });
const skillFiles = fs.readdirSync('vfx').filter(f => /^skills-.*\.js$/.test(f)).sort((a, b) => (a === 'skills-sword.js' ? -1 : b === 'skills-sword.js' ? 1 : a < b ? -1 : 1));
if (fs.existsSync('vfx/monster-claw.js')) skillFiles.push('monster-claw.js'); // đòn quái dùng chung (Yêu Thú Trảo Kích)
const skillSrc = skillFiles.map(f => rd('vfx/' + f)), ASSETS = {}, CHARS = {};
for (const src of skillSrc) {
  for (const m of src.matchAll(/(\w+): \{ src: '([^']+)'/g)) ASSETS[m[1]] = b64(m[2]);
  for (const m of src.matchAll(/registerCharacter\('(\w+)'/g)) CHARS[m[1]] = b64('chars/' + m[1] + '_card.webp');
}
const b0 = bosses[0].id;
const head = FRAG ? '' : '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
const html = `${head}<title>VFX Preview Tuyệt Kỹ</title><meta name="claude:viewport-fit-sides" content="cover">
<style>
:root{color-scheme:dark;--bg:#0d0c12;--fg:#f1efe8}body{margin:0;background:var(--bg);color:var(--fg);font-family:system-ui,sans-serif}
.wrap{max-width:720px;margin:0 auto;padding-block:12px 40px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
.card{border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:12px}
.bar{height:10px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden}.bar i{display:block;height:100%}
.mut{color:#bdbab0}
${GAR_CSS}
#ar .ar-p .ar-i{border:0;box-shadow:none;border-radius:0;overflow:visible;background:none}
#ar .ar-p .ar-i img{object-fit:contain;transform:scaleX(-1);background:none}
</style>${FRAG ? '' : '</head><body>'}<div class="wrap">
<div class="gbs" id="gbs" style="--gbg:url('${BIMG[b0].bg}');--gbc:${BIMG[b0].c}"><div class="card" style="padding:10px">
<div class="ar" id="ar"><div class="ar-u ar-b" id="ar-b"><div class="ar-sh"></div><div class="ar-i"><img id="vp-boss" src="${BIMG[b0].img}" alt=""></div></div>
<div class="ar-u ar-p" id="ar-p"><div class="ar-sh"></div><div class="ar-i"><img id="vp-char" src="${CHARS[CH]}" alt=""></div></div></div>
<div style="text-align:left;margin-top:6px"><b id="vp-bn">${BIMG[b0].n}</b> <span class="mut">· xem thử hiệu ứng, không phải trận thật</span><div class="bar" style="height:14px"><i style="width:72%;background:#d0402f"></i></div></div></div>
<div id="vfxp-panel"></div></div></div>
<script>
window.VFX_STANDALONE = true;
const GBOSS = ${JSON.stringify(bosses.map(b => ({ id: b.id, n: b.n })))}, BIMG = ${JSON.stringify(Object.fromEntries(Object.entries(BIMG).map(([k, v]) => [k, { bg: v.bg, img: v.img, c: v.c }])))};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function gUltPlay() { return Promise.resolve(); }
${gArReplaySrc}
${gArSpawnSrc}
const CIMG = ${JSON.stringify(CHARS)};
window.VFX_SWAP_CHAR = id => { const im = document.getElementById('vp-char'); if (CIMG[id] && im.src !== CIMG[id]) im.src = CIMG[id]; };
window.VFX_SWAP_BOSS = id => { const B = BIMG[id], g = document.getElementById('gbs'); g.style.setProperty('--gbg', "url('" + B.bg + "')"); g.style.setProperty('--gbc', B.c); document.getElementById('vp-boss').src = B.img; document.getElementById('vp-bn').textContent = GBOSS.find(b => b.id === id).n; };
</script>
<script>${rd('vfx/vfx-engine.js')}</script>
<script>${rd('vfx/vfx-effects.js')}</script>
${skillSrc.map(x => '<script>' + x + '</script>').join('\n')}
<script>(function(){const A=${JSON.stringify(ASSETS)};for(const k in A){VFX.AssetManager.manifest[k].src=A[k];}})();</script>
<script>${rd('vfx/vfx-hook.js')}</script>
<script>${rd('vfx/vfx-preview.js')}</script>
${FRAG ? '' : '</body></html>'}`;
fs.writeFileSync(out, html);
console.log('wrote', out, (html.length / 1024).toFixed(0) + ' KB', bosses.length + ' bosses');
