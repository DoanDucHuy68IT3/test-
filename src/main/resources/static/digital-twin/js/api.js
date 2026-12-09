import { RULES, API } from './config.js';
import { state, setWeather, setPumpState, setPlantHealth } from './twin.js';

// Quyết định thời tiết: > 30 độ là MƯA
function decideWeather(temp) {
  const { tempThreshold: t, tempHysteresis: h } = RULES;
  if (temp > t + h) return 'rainy'; // NÓNG -> MƯA
  if (temp < t - h) return 'sunny'; // MÁT -> NẮNG
  return state.weather;             // Vùng đệm: giữ nguyên trạng thái cũ
}

export function applySensorData(data) {
  // 1) Nhiệt độ -> Cập nhật HTML & Thời tiết 3D
  if (typeof data.temperature === 'number') {
    document.getElementById('val-temp').innerText = data.temperature.toFixed(1) + ' °C';
    
    const weather = decideWeather(data.temperature);
    if (weather !== state.weather) setWeather(weather);
  }

  // 2) Độ ẩm -> Cập nhật HTML, Sức khỏe cây & Máy bơm
  if (typeof data.humidity === 'number') {
    document.getElementById('val-humid').innerText = data.humidity.toFixed(1) + ' %';
    
    const good = data.humidity >= RULES.dryBelow;
    
    // Cập nhật 3 luống cây
    [1, 2, 3].forEach(bedId => {
      if (state.plantGood[bedId - 1] !== good) setPlantHealth(bedId, good);
    });

    // Nếu đất khô (không tốt) thì bật bơm, ngược lại tắt bơm
    const needsWater = !good;
    if (needsWater !== state.pumpOn) setPumpState(needsWater);
  }

  // 3) Ánh sáng -> Cập nhật HTML
  if (typeof data.lightIntensity === 'number') {
    document.getElementById('val-light').innerText = data.lightIntensity.toFixed(0) + ' lux';
  }
}

export async function fetchSensors() {
  try {
    const res = await fetch(`${API.base}${API.sensorsPath}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    applySensorData(await res.json());
  } catch (err) {
    console.warn('Không lấy được dữ liệu từ Spring Boot:', err);
  }
}

export function startSync() {
  if (!API.enabled) return;
  fetchSensors(); // Gọi liền lần đầu tiên
  setInterval(fetchSensors, API.intervalMs); // Lặp lại sau mỗi intervalMs
}