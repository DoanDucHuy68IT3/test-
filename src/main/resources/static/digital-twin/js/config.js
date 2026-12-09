// Cấu hình chung: kích thước cảnh, màu sắc, luật logic, địa chỉ API.

export const CONFIG = {
  ground: { w: 32, d: 24 },
  bed:    { length: 16, width: 2.4, height: 0.5, wall: 0.15, soilTop: 0.42, x: 2, zList: [-5, 0, 5] },
  plant:  { rows: [-0.7, 0, 0.7], step: 0.6 },
  rain:   { count: 5000, area: { w: 34, d: 26, h: 18 }, speed: 14 },
};

export const COLORS = {
  ground: 0x8a7b66, cement: 0x9e9e9e, soil: 0x5c3a1e,
  plantGood: 0x2e9e45, plantBad: 0xc9a227,
  pole: 0xeeeeee, sensorHead: 0x3aa0ff, ledOk: 0x22ff66,
  pumpOff: 0x7f8c8d, pumpOn: 0x1e90ff, pumpOnGlow: 0x0a5cff,
  pipe: 0x2c7fb8, rain: 0xaaccff, rainPanel: 0x222228,
  skySunny: 0x9fd3f5, skyRainy: 0x5b6570,
};

// Luật chuyển dữ liệu cảm biến -> trạng thái 3D
export const RULES = {
  tempThreshold: 30,    // Mốc nhiệt độ: >30 MƯA, <30 NẮNG
  tempHysteresis: 0.5,  // Vùng đệm 0.5 độ (29.5 đến 30.5 giữ nguyên trạng thái)
  dryBelow: 45,         // Độ ẩm dưới 45% là khô -> cây vàng, bật bơm
};

// Kết nối Spring Boot
export const API = {
  enabled: true,
  base: 'http://localhost:8080',             // Địa chỉ backend Spring Boot
  sensorsPath: '/api/sensors/logs/1/latest', // API lấy bản ghi mới nhất của mcuId = 1
  intervalMs: 3000,                          // Lấy dữ liệu mỗi 3 giây
};