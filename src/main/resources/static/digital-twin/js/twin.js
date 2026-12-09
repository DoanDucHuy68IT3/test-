// Trạng thái Digital Twin + 3 hàm điều khiển (setWeather / setPumpState / setPlantHealth).
import * as THREE from 'three';
import { COLORS } from './config.js';
import { sunMesh } from './scene.js';
import {
  plantMats, sensorLeds, pumpMat, pumpLedMat, pipeMat, rainSystem,
} from './world.js';

export const state = {
  weather: 'sunny',
  pumpOn: false,
  plantGood: [true, true, true],
};

// Giá trị đích để chuyển cảnh mượt (lerp trong vòng render ở main.js)
export const target = {
  sky: new THREE.Color(COLORS.skySunny),
  sunIntensity: 2.4,
  hemiIntensity: 0.7,
  rainOpacity: 0,
};

const ui = {
  weather: document.getElementById('st-weather'),
  pump: document.getElementById('st-pump'),
  beds: [1, 2, 3].map((i) => document.getElementById(`st-bed${i}`)),
};
function setBadge(el, text, cls) { el.textContent = text; el.className = `badge ${cls}`; }

/** @param {'sunny'|'rainy'} type */
export function setWeather(type) {
  if (type !== 'sunny' && type !== 'rainy') {
    console.warn('setWeather: type phải là "sunny" hoặc "rainy"', type);
    return;
  }
  state.weather = type;
  const rainy = type === 'rainy';

  sunMesh.visible = !rainy;
  rainSystem.visible = true;               // ẩn hẳn khi opacity về 0 (xem vòng render)
  target.sky.set(rainy ? COLORS.skyRainy : COLORS.skySunny);
  target.sunIntensity = rainy ? 0.35 : 2.4;
  target.hemiIntensity = rainy ? 0.45 : 0.7;
  target.rainOpacity = rainy ? 0.75 : 0;

  setBadge(ui.weather, rainy ? 'Mưa' : 'Nắng', rainy ? 'off' : 'info');
}

/** @param {boolean} isOn */
export function setPumpState(isOn) {
  state.pumpOn = Boolean(isOn);
  if (state.pumpOn) {
    pumpMat.color.set(COLORS.pumpOn);
    pumpMat.emissive.set(COLORS.pumpOnGlow);
    pumpMat.emissiveIntensity = 0.6;
    pumpLedMat.color.set(COLORS.ledOk);
    pumpLedMat.emissive.set(COLORS.ledOk);
    pumpLedMat.emissiveIntensity = 2;
  } else {
    pumpMat.color.set(COLORS.pumpOff);
    pumpMat.emissive.set(0x000000);
    pumpLedMat.color.set(0x555555);
    pumpLedMat.emissive.set(0x000000);
    pipeMat.emissive.set(0x000000);
  }
  setBadge(ui.pump, state.pumpOn ? 'Đang chạy' : 'Tắt', state.pumpOn ? 'info' : 'off');
}

/**
 * @param {1|2|3} bedIndex
 * @param {boolean} isGood  false = thiếu nước -> vàng úa
 */
export function setPlantHealth(bedIndex, isGood) {
  const i = Number(bedIndex) - 1;
  if (!(i >= 0 && i < plantMats.length)) {
    console.warn('setPlantHealth: bedIndex phải là 1, 2 hoặc 3', bedIndex);
    return;
  }
  state.plantGood[i] = Boolean(isGood);
  plantMats[i].color.set(isGood ? COLORS.plantGood : COLORS.plantBad);

  // đèn trên cọc cảm biến cùng luống: xanh = ổn, vàng = cảnh báo
  const led = sensorLeds[i];
  const c = isGood ? COLORS.ledOk : 0xffb000;
  led.material.color.set(c);
  led.material.emissive.set(c);

  setBadge(ui.beds[i], isGood ? 'Tốt' : 'Thiếu nước', isGood ? 'ok' : 'warn');
}

// Public cho console / code khác
window.DigitalTwin = { setWeather, setPumpState, setPlantHealth, state };
