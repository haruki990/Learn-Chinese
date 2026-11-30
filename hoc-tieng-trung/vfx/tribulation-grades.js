// =====================================================================
// THIÊN LÔI ĐỘ KIẾP 天雷渡劫: cấu hình 5 phẩm giai (chỉ dữ liệu, không có logic hoạt ảnh)
// Hoạt ảnh ở vfx/tribulation.js. Texture: vfx/trib/<phẩm>/*.webp (tách từ atlas thienkiep1..5 bằng
// tools/vfx/process_trib.py), nền tế đàn vfx/trib/altar.webp dùng chung cho cả 5 phẩm.
// Điều kiện đạt phẩm + hệ số chỉ số nằm ở GCFG.tribGrades trong rpg.js (gameplay), không ở đây.
// =====================================================================
window.TRIB_GRADES = {
  1: { key: 'pham', name: 'Phàm phẩm', lei: 'Bạch Lôi', hz: '凡品 · 白雷',
    color: '#dfe7ff', glow: '#9fb4ff', gold: false,
    env: [96, 104, 128], dark: .34,            // màu + độ tối môi trường khi tụ kiếp
    vortex: .56, spin: .05, cloudGlow: .55,    // cỡ mây kiếp (theo chiều cao nền), tốc độ xoáy (rad/s), độ sáng tâm mây
    boltW: .62, branches: 2, inCloud: 2,       // độ rộng tia chính, số nhánh phụ, số tia chớp trong mây
    // cỡ vụ nổ / sóng xung kích / vết nứt: tỉ lệ theo chiều cao nền; shock = số lớp sóng
    impact: 0.24, shock: 1, shockSize: 0.46, crack: 0.34, crackGlow: 0,
    sparks: 18, shards: 1, smoke: .5, residual: 260, shake: 3, flash: .1 },
  2: { key: 'linh', name: 'Linh phẩm', lei: 'Lam Lôi', hz: '灵品 · 蓝雷',
    color: '#6cc0ff', glow: '#2f8cff', gold: false,
    env: [24, 52, 120], dark: .4,
    vortex: .62, spin: .07, cloudGlow: .7,
    boltW: .78, branches: 4, inCloud: 3,
    impact: 0.27, shock: 1, shockSize: 0.52, crack: 0.38, crackGlow: .2,
    sparks: 30, shards: 2, smoke: .55, residual: 520, shake: 5, flash: .12 },
  3: { key: 'huyen', name: 'Huyền phẩm', lei: 'Tử Lôi', hz: '玄品 · 紫雷',
    color: '#cf8bff', glow: '#9a3dff', gold: false,
    env: [52, 18, 96], dark: .48,
    vortex: .68, spin: .13, cloudGlow: .8,
    boltW: .9, branches: 5, inCloud: 4,
    impact: 0.3, shock: 2, shockSize: 0.58, crack: 0.42, crackGlow: .35,
    sparks: 42, shards: 2, smoke: .62, residual: 650, shake: 7, flash: .14 },
  4: { key: 'dia', name: 'Địa phẩm', lei: 'Kim Lôi', hz: '地品 · 金雷',
    color: '#ffd45c', glow: '#ffb000', gold: true,
    env: [40, 30, 8], dark: .52,
    vortex: .74, spin: .1, cloudGlow: .9,
    boltW: 1.05, branches: 6, inCloud: 5,
    impact: 0.33, shock: 2, shockSize: 0.66, crack: 0.48, crackGlow: .5,
    sparks: 60, shards: 3, smoke: .66, residual: 760, shake: 9, flash: .16 },
  5: { key: 'thien', name: 'Thiên phẩm', lei: 'Xích Kim Lôi', hz: '天品 · 赤金雷',
    color: '#ff5a3c', glow: '#ff2a12', gold: true, accent: '#ffd25a',
    env: [70, 6, 6], dark: .58,
    vortex: .82, spin: .16, cloudGlow: 1,
    boltW: 1.2, branches: 8, inCloud: 6,
    impact: 0.36, shock: 3, shockSize: 0.74, crack: 0.54, crackGlow: .7,
    sparks: 80, shards: 4, smoke: .72, residual: 900, shake: 12, flash: .18 }
};
// 9 texture mỗi phẩm (thứ tự trong atlas: trái -> phải, trên -> dưới)
window.TRIB_TEX = ['lightning_bolt', 'lightning_branch', 'storm_vortex', 'energy_charge', 'impact_flash',
  'shockwave', 'ground_crack', 'lightning_particles', 'dissolve_smoke'];
