// Điểm vào: nối các module, gắn nút test, chạy vòng render.
import * as THREE from 'three';
import { renderer, scene, camera, controls, hemiLight, sunLight, sunMesh, sunHalo } from './scene.js';
import { sensorLeds, pumpFan, motor, pipeMat, rainMat, rainSystem, updateRain } from './world.js';
import { state, target, setWeather, setPumpState, setPlantHealth } from './twin.js';
import { startSync } from './api.js';

// ---------- Nút test trên dashboard ----------
document.getElementById('btn-weather').addEventListener('click', () => {
  setWeather(state.weather === 'sunny' ? 'rainy' : 'sunny');
});
document.getElementById('btn-pump').addEventListener('click', () => {
  setPumpState(!state.pumpOn);
});
document.getElementById('btn-plant').addEventListener('click', () => {
  const idx = Number(document.getElementById('sel-bed').value);
  setPlantHealth(idx, !state.plantGood[idx - 1]);
});

// ---------- Vòng render ----------
const clock = new THREE.Clock();

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);   // tránh nhảy khi tab bị ẩn
  const t = clock.elapsedTime;
  const k = 1 - Math.exp(-dt * 3);               // hệ số chuyển mượt

  // Chuyển thời tiết mượt
  scene.background.lerp(target.sky, k);
  scene.fog.color.copy(scene.background);
  sunLight.intensity += (target.sunIntensity - sunLight.intensity) * k;
  hemiLight.intensity += (target.hemiIntensity - hemiLight.intensity) * k;
  rainMat.opacity += (target.rainOpacity - rainMat.opacity) * k;
  if (rainMat.opacity < 0.01 && target.rainOpacity === 0) rainSystem.visible = false;
  if (rainSystem.visible) updateRain(dt);

  // Mặt trời "thở" nhẹ
  if (sunMesh.visible) sunHalo.scale.setScalar(1 + Math.sin(t * 1.5) * 0.06);

  // Máy bơm chạy: quạt quay, rung nhẹ, ống nước nhấp nháy xanh
  if (state.pumpOn) {
    pumpFan.rotation.x += dt * 25;
    motor.position.y = 0.6 + Math.sin(t * 60) * 0.004;
    const pulse = 0.25 + 0.2 * Math.sin(t * 6);
    pipeMat.emissive.setRGB(0.05 * pulse, 0.35 * pulse, 0.9 * pulse);
  }

  // Đèn cảnh báo luống thiếu nước nhấp nháy
  sensorLeds.forEach((led, i) => {
    led.material.emissiveIntensity = state.plantGood[i] ? 1.5 : 1 + Math.abs(Math.sin(t * 4)) * 2;
  });

  controls.update();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);

// ---------- Kết nối Spring (bật trong js/config.js -> API.enabled) ----------
startSync();
