// Đóng gói Pet Animation Preview thành 1 file HTML độc lập (ảnh nhúng base64) để xem thử trước khi merge.
// Chạy trong thư mục hoc-tieng-trung:  node tools/pet/build_pet_preview.js <file-ra.html> [--fragment]
const fs = require('fs');
const out = process.argv[2] || 'pet-preview-standalone.html', FRAG = process.argv.includes('--fragment');
const rd = f => fs.readFileSync(f, 'utf8'), b64 = f => 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64');
const idx = rd('index.html');
const css = ['.stage{', '.frm{padding', '.peti{', '@keyframes petfloat', '.pet-l0{', '.pet-cv-f{'].map(k => idx.split('\n').find(l => l.startsWith(k))).join('\n');
const pets = rd('vfx/pets.js'), ATL = {}, STAT = {};
for (const m of pets.matchAll(/PetFX\.register\('(\w+)', \{\s*atlas: '([^']+)'/g)) { ATL[m[1]] = b64(m[2]); STAT[m[1]] = b64('items/' + m[1] + '.webp'); }
const CH = ['kiem', 'hoa', 'thuy', 'bang', 'thu', 'hoa2'], CIMG = {}; CH.forEach(c => CIMG[c] = b64('chars/' + c + '_card.webp'));
const head = FRAG ? '' : '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
const html = `${head}<title>Linh Thú Động</title>
<style>:root{color-scheme:dark;--bg:#14121c;--fg:#f1efe8}body{margin:0;background:var(--bg);color:var(--fg);font-family:system-ui,sans-serif}
.wrap{max-width:560px;margin:0 auto;padding:12px 16px 40px}h1{font-size:18px;margin:6px 0 2px}.mut{color:#bdbab0;font-size:13px}
${css}</style>${FRAG ? '' : '</head><body>'}<div class="wrap"><h1>Linh thú động · xem thử</h1><div class="mut">Thanh Long bay uốn lượn, Bạch Hổ chạy quanh chân, Phượng Hoàng bay bằng cánh. Code và atlas giống hệt bản trong game.</div><div id="host"></div></div>
<script>window.PET_PREVIEW_CHARS=${JSON.stringify(CIMG)};window.PET_PREVIEW_STATIC=${JSON.stringify(STAT)};</script>
<script>${rd('vfx/vfx-engine.js')}</script>
<script>${rd('vfx/pet-engine.js')}</script>
<script>${pets}</script>
<script>(function(){const A=${JSON.stringify(ATL)};for(const k in A){VFX.AssetManager.manifest['pet_'+k+'_atlas'].src=A[k];}})();window.PET_PREVIEW_HOST='#host';</script>
<script>${rd('vfx/pet-preview.js')}</script>
${FRAG ? '' : '</body></html>'}`;
fs.writeFileSync(out, html); console.log('wrote', out, (html.length / 1024).toFixed(0) + ' KB');
