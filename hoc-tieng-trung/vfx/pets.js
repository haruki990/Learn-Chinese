// =====================================================================
// PetRegistry: cấu hình linh thú động. Thêm linh thú mới = thêm 1 khối register (atlas + hướng), không sửa engine.
// Linh thú chưa có ở đây (hoặc atlas lỗi) vẫn hiện ảnh tĩnh items/<id>.webp như cũ.
// Atlas tạo bằng: python tools/pet/process_pet.py <atlas gốc> pets/<tên>/atlas.webp <cột> <hàng> --cell=240x180
// keys: hướng bay (độ, nhìn từ trên xuống: 0 phải, 90 về phía người xem, 180 trái, 270 ra xa) -> khung atlas.
//   f: 2 khung luân phiên (nhịp thở/miệng), flip: lật ngang (chỉ dùng cho hướng mà atlas không có).
// =====================================================================
(function () {
  if (!window.PetFX) return;
  // Tiểu Thanh Long: atlas 6x4 = 24 khung (thứ tự trái->phải, trên->dưới, đếm từ 0)
  //   chính diện 0,16,17 · trước-trái 1,2,3,14,15,18,19 · trái 4,5,12,13,20,21 · sau-trái 6,7,22,23
  //   sau lưng 8,9 · sau-phải 10,11 · KHÔNG có phải / trước-phải -> lật khung trái / trước-trái
  PetFX.register('pet_dragon', {
    atlas: 'pets/dragon/atlas.webp', cols: 6, rows: 4, cellW: 240, cellH: 180, cellFit: 1.3, frameCount: 24,
    motionType: 'serpentineFlight', orbitDuration: 8000, radiusX: .42, radiusY: .2, centerY: .58,
    petScale: .34, bobAmplitude: .03, bobFreq: 1, tiltMax: 6,
    depthSorting: true, depth: { scale: [.8, 1.05], bright: [.8, 1], alpha: [.94, 1] },
    particlesEnabled: true, particleLimit: 10, particleColors: ['#6fd8ff', '#ffd76a', '#a8f4ff'], glowColor: '#58d6ff',
    laps: [1, 2], restMs: 2000, restTheta: 25,
    keys: [
      { deg: 90, f: [16, 17] },            // chính diện
      { deg: 112, f: [14, 15] },
      { deg: 135, f: [18, 19] },           // trước-trái
      { deg: 158, f: [2, 3] },
      { deg: 180, f: [4, 5] },             // trái
      { deg: 203, f: [20, 21] },
      { deg: 226, f: [6, 7] },             // sau-trái
      { deg: 249, f: [22, 23] },
      { deg: 270, f: [8, 9] },             // sau lưng
      { deg: 295, f: [10, 11] },           // sau-phải (có sẵn)
      { deg: 338, f: [12, 13], flip: true }, // phải (lật) — lần lật duy nhất mỗi vòng, khi rồng ở xa phía sau
      { deg: 0, f: [4, 5], flip: true },
      { deg: 22, f: [2, 3], flip: true },
      { deg: 45, f: [18, 19], flip: true }, // trước-phải (lật)
      { deg: 68, f: [14, 15], flip: true },
    ],
  });
})();
(function () {
  if (!window.PetFX) return;
  // Bạch Hổ con: atlas 6x4 = 24 khung là 1 vòng xoay đủ 360° (0 chính diện -> trái 6 -> sau lưng ~10 -> phải ~15 -> chính diện 23)
  // nên KHÔNG cần lật ngang. Thú chạy: đi tuần quanh chân nhân vật, nhún theo bước, có bóng đổ.
  const DEG = [90, 105, 120, 138, 152, 165, 180, 200, 228, 258, 275, 298, 315, 330, 345, 0, 15, 27, 38, 48, 58, 67, 76, 84];
  PetFX.register('pet_tiger', {
    atlas: 'pets/tiger/atlas.webp', cols: 6, rows: 4, cellW: 240, cellH: 180, cellFit: 1.3, frameCount: 24,
    motionType: 'groundPatrol', orbitDuration: 9000, radiusX: .4, radiusY: .07, centerY: .84,
    petScale: .3, tiltMax: 3, bounce: { freq: 2.6, amp: .025 }, shadow: { r: .3, y: .3 },
    depthSorting: true, depth: { scale: [.86, 1.04], bright: [.82, 1], alpha: [.96, 1] },
    particlesEnabled: true, particleLimit: 8, particleColors: ['#bfe9ff', '#6fc4ff', '#ffe08a'], glowColor: '#7fc8ff', glow: .55,
    laps: [1, 2], restMs: 2200, restTheta: 30, crossfadeMs: 70,
    keys: DEG.map((deg, i) => ({ deg, f: [i] })),
  });
})();
(function () {
  if (!window.PetFX) return;
  // Tiểu Phượng Hoàng: atlas 4x4 = 16 khung là 1 vòng xoay 360° (0 chính diện, 4 trái, 8-10 sau lưng, 12 phải, 15 chính diện)
  // -> mỗi khung cách ~22.5°, không cần lật ngang. Bay bằng cánh, lượn cao hơn Thanh Long một chút.
  PetFX.register('pet_phoenix', {
    atlas: 'pets/phoenix/atlas.webp', cols: 4, rows: 4, cellW: 256, cellH: 160, cellFit: 1.25, frameCount: 16,
    motionType: 'wingFlight', orbitDuration: 7500, radiusX: .44, radiusY: .17, centerY: .52,
    petScale: .36, bobAmplitude: .035, bobFreq: 1.3, tiltMax: 6,
    depthSorting: true, depth: { scale: [.8, 1.05], bright: [.8, 1], alpha: [.94, 1] },
    particlesEnabled: true, particleLimit: 12, particleColors: ['#ffb347', '#ffd76a', '#ff6a3d'], glowColor: '#ff9a3c', glow: .8,
    laps: [1, 2], restMs: 2000, restTheta: 25, crossfadeMs: 80,
    keys: Array.from({ length: 16 }, (_, i) => ({ deg: (90 + i * 22.5) % 360, f: [i] })),
  });
})();
// bảng thử linh thú: chỉ khi URL có ?pet=1 (không có trong giao diện mặc định)
(function () {
  if (!window.PetFX || !/[?&]pet=1\b/.test(location.search)) return;
  addEventListener('load', () => {
    const b = document.createElement('button'); b.textContent = '🐉 Pet Preview';
    b.style.cssText = 'position:fixed;right:12px;bottom:120px;z-index:9990;border:1px solid #29c9f5;background:#0b1622;color:#bfefff;border-radius:22px;padding:8px 14px;font:600 14px system-ui;cursor:pointer';
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:9991;background:rgba(4,6,12,.86);overflow:auto;padding:16px;display:none';
    box.innerHTML = '<div style="max-width:560px;margin:auto"><button id="petp-x" style="float:right;font:600 14px system-ui;padding:6px 12px;border-radius:8px">✕ Đóng</button><div id="petp-host"></div></div>';
    document.body.append(b, box);
    let built = false;
    b.onclick = () => {
      box.style.display = 'block';
      if (built) return; built = true;
      const s = document.createElement('script'); s.src = 'vfx/pet-preview.js?v=' + (window.VFX_VER || ''); s.onload = () => PetFX.preview.build(document.getElementById('petp-host')); document.body.appendChild(s);
    };
    box.querySelector('#petp-x').onclick = () => { box.style.display = 'none'; };
  });
})();
