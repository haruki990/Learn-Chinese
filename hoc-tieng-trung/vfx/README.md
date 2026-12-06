# VFX Engine (hiệu ứng skill trong sân đấu)

Hiệu ứng chiêu vẽ bằng **Canvas 2D** ngay trong sân đấu `#ar`: texture tĩnh WebP + chuyển động procedural + hạt + timeline. Không video, không sprite sheet nhiều frame, không thư viện ngoài.

## File

| File | Vai trò |
|---|---|
| `vfx-engine.js` | Lõi: VFXManager (1 canvas, 1 vòng rAF, tự dừng khi rảnh), AssetManager (manifest, nạp lười theo nhân vật, lỗi không làm hỏng game), SpriteRenderer (pivot, hướng gốc, giữ tỷ lệ, blend), timeline theo thời gian thực, ParticleSystem (pool cố định), đường bay thẳng/Bezier, TrailSystem, phản ứng nhân vật/boss (Web Animations API), chất lượng Low/Medium/High |
| `vfx-effects.js` | Primitive dùng chung: `glow`, `gather`, `burst`, `react`, `slash`, `impact`, `shockwave`, `flash`, `magicCircle`, `volley` (vòng triệu hồi rồi phóng; `to` để gom về 1 điểm), `bigProjectile` (`wave` cho quỹ đạo uốn lượn), `pillar`, `orbit` (bay vòng quanh boss), `lightning` (sét gãy khúc có nhánh: `line` / `sky` / `radial`), `beam` (cột sáng dọc), `rays` (tia sáng xuyên tâm), `bubbles` (bọt khí sủi rồi vỡ), `drop` (vật thể lơ lửng rồi giáng xuống), `echo` (dư ảnh của boss), `clockHands` (kim đồng hồ tăng tốc), `slam` (búa xoay quanh cán: nâng, lấy đà, giáng; cần `tail`/`tip` trong manifest), `links` (trận bàn quanh boss nối bằng đường linh lực); `react` có thêm `type: 'filter'` (nhuộm / ngưng đọng tạm thời, chỉ hình ảnh) |
| `skills-sword.js` | Kiếm Tu (`kiem`): asset manifest + 2 chiêu (chỉ dữ liệu timeline) |
| `skills-hoa.js` | Hỏa Tu (`hoa`): Liệt Diễm Hỏa Cầu + Phượng Hoàng Phần Thiên |
| `skills-thuy.js` | Thủy Tu (`thuy`): Huyền Thủy Kích + Thủy Long Khiếu Hải |
| `skills-moc.js` | Mộc Tu (`moc`): Thanh Mộc Phi Diệp + Vạn Mộc Sinh Trưởng |
| `skills-dia.js` | Thổ Tu / Đại Địa (`dia`): Địa Liệt Thạch + Sơn Nhạc Trấn Áp |
| `skills-loi.js` | Lôi Tu (`loi`): Tử Lôi Kích + Cửu Thiên Lôi Kiếp (sét phân nhánh procedural) |
| `skills-bang.js` | Băng Tu (`bang`): Hàn Băng Thương + Vạn Lý Băng Phong (có sói băng vồ vào boss) |
| `skills-phong.js` | Phong Tu (`phong`): Thanh Phong Trảm + Cửu Thiên Phong Bạo |
| `skills-hon.js` | Hồn Tu (`hon`): U Minh Quỷ Trảo + Vạn Hồn Phệ Thiên |
| `skills-quang.js` | Quang Tu (`quang`): Thánh Quang Kích + Thiên Quang Thần Phạt (cột sáng, tia xuyên tâm procedural) |
| `skills-doc.js` | Độc Tu (`doc`): Bích Độc Phi Cầu + Vạn Độc Phệ Linh (bọt khí procedural) |
| `skills-khong.js` | Hư Không Tu (`khong`): Hư Không Liệt Trảm + Hư Không Yên Diệt (hố đen hút rồi nổ) |
| `skills-thoi.js` | Thời Gian Tu (`thoi`): Tuế Nguyệt Phi Luân + Thời Không Ngưng Trệ (đồng hồ, dư ảnh, ngưng đọng) |
| `skills-kimcuong.js` | Kim Cương Tu (`kimcuong`): Kim Cương Phật Chưởng + Kim Chung Trấn Thế (kim chung giáng xuống) |
| `skills-dan.js` | Đan Tu (`dan`): Ngọc Diễm Linh Đan + Cửu Chuyển Đan Lô |
| `skills-khi.js` | Khí Tu (`khi`): Thiên Công Phi Luân + Thiên Công Cự Chùy (cự chùy xoay quanh cán) |
| `skills-tran.js` | Trận Pháp Sư (`tran`): Bát Quái Linh Kích + Cửu Cung Phong Thiên Trận (trận bàn nối dây) |
| `skills-thu.js` | Thú Tu (`thu`): Linh Hồ Phi Kích + Vạn Thú Bôn Đằng |
| `skills-am.js` | Âm Tu (`am`): Thiên Âm Phi Nhận + Cửu Thiên Tiên Khúc (`am_blade` = 1 lưỡi tách từ ảnh 3 lưỡi) |
| `skills-co.js` | Cổ Tu (`co`): Huyết Cổ Phi Tập + Vạn Cổ Phệ Linh |
| `skills-nho.js` | Nho Tu (`nho`): Hạo Nhiên Bút Pháp + Thiên Thư Trấn Thế |
| `skills-hoa2.js` | Huyễn Tu (`hoa2`): Huyễn Điệp Phi Vũ + Vạn Hóa Mộng Cảnh |
| `monster-claw.js` | Đòn quái dùng chung **Yêu Thú Trảo Kích 妖兽爪击** (800 ms) cho mọi quái/boss khi người chơi trả lời sai: `playMonsterClawStrike(attacker, target, { boss, onImpact })`. Đảo vai bằng `swap: true` (quái bên trái thi triển). Boss (phòng online, quái vượt cấp) dùng bản ×1.28. Primitive `mark` (texture có vị trí/scale/xoay/độ mờ, bay, trôi, hiện dần `reveal`/`sweep`). Asset `vfx/monster/` từ `tools/vfx/process_claw.py` |
| `wboss-fx.js` | Chiêu của 3 **boss thế giới** (đảo vai `swap`, boss trái đánh nhân vật phải): Cthulhu `wb_cthulhu` (Thâm Uyên Ma Trảo 1400 ms / Vạn Linh Trầm Luân 3200 ms), Surtr `wb_surtr` (Phần Thiên Kiếm 1500 / Chư Thần Hoàng Hôn 3400), Bàn Cổ `wb_banco` (Khai Sơn Thần Phủ 1600 / Nhất Phủ Khai Thiên 3600). `normal` = Skill 1 (hình thái cơ bản), `ultimate` = Skill 2 (hình thái nộ). Primitive mới: `wbx` (texture bay/xoay/co giãn/phối cảnh), `wbdim` (tối sân, chừa sáng quanh nhân vật), `wbsuck` (hạt xoắn hút vào tâm), `wbsplit` (đường năng lượng chia cắt). API `playWorldBossSkill(bossId, kind, { onImpact })`. Texture `vfx/wboss/<boss>/*.webp` (9 ô atlas 3×3 alpha thật, thứ tự theo prompt) |
| `vfx-hook.js` | Nối vào trận đấu hiện có (ghi đè `gUltPlay` khi gọi từ trận, vẽ skill VFX trong sân, asset chưa sẵn sàng thì dùng hiệu ứng canvas 14 hệ) |
| `vfx-preview.js` | Bảng thử hiệu ứng, chỉ nạp khi mở `index.html?vfx=1` |
| `<nhóm>/*.webp` | Texture runtime, mỗi nhân vật 8 ảnh (PNG gốc ở `tools/vfx/src/<nhóm>/`, atlas gốc `_atlas.png`) |

Thứ tự nạp trong `index.html` (sau `ult-fx.js`): `vfx-engine.js` → `vfx-effects.js` → `skills-*.js` → `vfx-hook.js`.

`loi_serpent` chỉ hiện mờ trong lôi vân; `doc_serpent`, `doc_fang` chưa dùng trong chiêu Độc (`doc_fang` đổi màu thành `hon_claw`).

## Luật kích hoạt (không đổi gameplay)

Game vẫn tung chiêu ở **đúng mốc cũ** (`GULT_COMBO` = 5 câu đúng liên tiếp, hoặc 4 với nhân vật gacha có `ult4`) và tính sát thương **một lần** như trước (`GULT_MULT`). VFX chỉ đổi phần hiển thị:

- mốc thứ lẻ (5, 15, 25…) → chiêu thường (`normal`)
- mốc thứ chẵn (10, 20, 30…) → chiêu cuối (`ultimate`), không bao giờ chạy cả hai cùng lúc

Đồng hồ trận vẫn dừng trong lúc diễn chiêu như trước. Enter/Space bỏ qua phần chờ. Số linh kiếm chỉ là hình ảnh, không nhân sát thương.

## Thêm nhân vật mới (ví dụ Lôi Tu, id `loi`)

1. **Asset**: đặt PNG có alpha vào `tools/vfx/src/<nhóm>/` (ví dụ `tools/vfx/src/loi/`). 4–8 ảnh là đủ. Nếu là 1 atlas 4×2: `python tools/vfx/split_atlas.py atlas.png tools/vfx/src/loi ten1 ... ten8` (tách theo mảng alpha, không cắt lưới cứng nên phần tràn sang ô bên vẫn giữ đúng chủ).
2. **Xử lý**: thêm nhóm vào `GROUPS` trong `tools/vfx/process_vfx.py`: `CFG` (cạnh dài runtime, chỉ thu nhỏ), `GAMMA` (gọn quầng mờ), `POINTS` (đuôi/đầu đo bằng pixel trên ảnh gốc để có hướng gốc). Chạy `python tools/vfx/process_vfx.py <nhóm>`: ra `vfx/<nhóm>/*.webp` và in kích thước, pivot, `nativeDeg`. Kiểm tra: không còn "khung sương" alpha thấp, không cắt mất mũi/viền sáng. Atlas có lớp sương nền (Mộc, Phong, Thời Gian, Kim Cương): tách với `--thr=90` (sương dày như Thời Gian: `--thr=130`), đặt `HAZE` cao hơn (30–40) và `DESAT=(bão hoà, độ mềm, alpha tối đa)` để xoá sương trắng xám mà không mất nét sáng. Cần hình từ nhóm khác: `SRCMAP` + `HUE` trong `process_vfx.py` (ví dụ `hon_claw` lấy vuốt của Độc, đổi sang tím).
3. **Chiêu**: tạo `vfx/skills-<nhóm>.js` theo mẫu `skills-sword.js` / `skills-hoa.js`:
   ```js
   VFX.AssetManager.register('loi', { loi_bolt: { src: 'vfx/loi/bolt.webp', w: 256, h: 120, px: .5, py: .5, nativeDeg: 180, blend: 'lighter', cat: 'projectile' } /* ... */ });
   VFX.registerCharacter('loi', { group: 'loi',
     normal:   { skillName: '...', chineseName: '...', duration: 900,  timeline: [ { at: 0, fx: 'glow', ... }, { at: 450, event: 'impact' }, ... ] },
     ultimate: { skillName: '...', chineseName: '...', duration: 2200, timeline: [ ... ] } });
   ```
   Mỗi dòng timeline: `at` (ms), `fx` (tên primitive) + tham số, hoặc `event: 'impact'` (lúc hiện số sát thương). Kích thước tính theo chiều cao nhân vật/boss đang hiển thị nên tự hợp desktop và mobile.
4. Nếu chiêu cần chuyển động chưa có (tia sét gãy khúc, chùm tia, quỹ đạo xoắn…), viết primitive mới bằng `VFX.registerPrimitive('lightning', (inst, spec) => VFX.add(inst, { t0, dur, prio, draw(ctx, k, lt) { ... } }))` trong `vfx-effects.js`, dùng lại cho các nhân vật sau.
5. Thêm `<script src="vfx/skills-<nhóm>.js?v=...">` vào `index.html` (trước `vfx-hook.js`) và tăng `?v=`.
6. Xem thử: `index.html?vfx=1` → nút **🧪 VFX Preview** → Test Skill 5 / Test Skill 10, chỉnh tốc độ 0.25x để soi từng pha. Hoặc đóng gói 1 file xem thử: `node tools/vfx/build_preview.js out.html <charId>`.

Thiếu asset hoặc tải lỗi: game tự dùng hiệu ứng canvas 14 hệ toàn màn hình (ult-fx.js), chỉ ghi cảnh báo `[VFX]` trong console.

## Điểm neo

`casterCenter/Head/Hand/Ground/Front/Back`, `targetCenter/Head/Ground/Front`, `battlefieldCenter/Top/Bottom` tính từ khung ảnh thật (bỏ vùng trong suốt) của `#ar-p img` và `#ar-b img` một lần mỗi chiêu. Ảnh nhân vật có tư thế lạ thì chỉnh `anchorOffset` trong `registerCharacter`.

## Thiên Lôi Độ Kiếp 天雷渡劫 (hậu cảnh độ kiếp)

| File | Vai trò |
|---|---|
| `tribulation-grades.js` | Cấu hình 5 phẩm (màu, cỡ mây, số nhánh, cỡ nổ/sóng/nứt, rung, điện dư): `TRIB_GRADES`, `TRIB_TEX` |
| `tribulation.js` | `playTribulationEffect({ grade, target, strikeCount, success, onStrike, onComplete, host, speed, resultHTML, hold })`. Canvas + rAF riêng, dùng lại `VFX.AssetManager` (nạp lười nhóm `trib_bg` + `trib<phẩm>`), `VFX.ease`, `VFX.glowTex`. 6 pha theo spec: Tụ Linh 0–1000, Kiếp Vân 1000–2200, Giáng 2200 (lộ dần 80 ms, `onStrike` đúng 1 lần lúc chạm), Bùng Nổ 2500–3000, Tiêu Tán 3000–3800, mỗi đạo sau cách 1900 ms, rồi Phase 6 thắng/thua theo `success` |
| `trib/altar.webp`, `trib/<1..5>/*.webp` | Nền tế đàn + 9 texture mỗi phẩm, tạo bằng `python tools/vfx/process_trib.py` từ `tools/vfx/src/trib/thienkiep1..5.png` |

`process_trib.py`: atlas có alpha thật giữ nguyên; atlas bị bake nền caro thì tách nền (texture cộng sáng giữ màu gốc + alpha bao mượt, lấp lõi trắng; mây/khói/đất nứt dùng color-to-alpha), rồi tách 9 texture theo thành phần liên thông + ô gợi ý `SEEDS` (không cắt lưới cứng). `TRIB_DEBUG=<thư mục>` để xuất ảnh xem thử trên nền tối.

Gameplay (rpg.js): `GCFG.tribGrades` (điều kiện phẩm), `GCFG.tribMul` (hệ số chỉ số mỗi tầng ở cảnh giới mới), `GCFG.tribStrikes`; phẩm lưu ở `S.tribG[ri]`, `gBaseStats` cộng theo `gTribMul`. Xem thử: `index.html?vfx=1` → 🧪 VFX Preview → mục Tribulation VFX Preview.
