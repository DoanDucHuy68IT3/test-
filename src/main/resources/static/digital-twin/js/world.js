// Dựng "thế giới" 3D: mặt đất, 3 luống rau, thiết bị IoT, ống nước, hệ thống mưa.
import * as THREE from 'three';
import { CONFIG, COLORS } from './config.js';
import { scene, shadow, rand } from './scene.js';

// =====================================================================
// 1. MẶT ĐẤT + 3 LUỐNG RAU
// =====================================================================
const ground = shadow(new THREE.Mesh(
  new THREE.PlaneGeometry(CONFIG.ground.w, CONFIG.ground.d),
  new THREE.MeshStandardMaterial({ color: COLORS.ground, roughness: 1 })
), false, true);
ground.rotation.x = -Math.PI / 2;
ground.name = 'Nen_Dat';
scene.add(ground);

const cementMat = new THREE.MeshStandardMaterial({ color: COLORS.cement, roughness: 0.9 });
const soilMat   = new THREE.MeshStandardMaterial({ color: COLORS.soil, roughness: 1 });

// Material thảm rau ĐỘC LẬP cho từng luống -> đổi màu riêng rẽ
export const plantMats = [1, 2, 3].map(() =>
  new THREE.MeshStandardMaterial({ color: COLORS.plantGood, roughness: 0.8, flatShading: true })
);

const plantGeo = new THREE.IcosahedronGeometry(0.28, 1);   // bụi rau low-poly
export const beds = [];

function createBed(index, zCenter) {
  const { length: L, width: W, height: H, wall: T, soilTop, x: xCenter } = CONFIG.bed;
  const group = new THREE.Group();
  group.name = `Luong_${index}`;
  group.position.set(xCenter, 0, zCenter);

  // Viền xi măng: 4 bức tường
  const longWall  = new THREE.BoxGeometry(L, H, T);
  const shortWall = new THREE.BoxGeometry(T, H, W - 2 * T);
  const walls = [
    [longWall,  0,              -W / 2 + T / 2],
    [longWall,  0,               W / 2 - T / 2],
    [shortWall, -L / 2 + T / 2,  0],
    [shortWall,  L / 2 - T / 2,  0],
  ];
  walls.forEach(([geo, x, z]) => {
    const m = shadow(new THREE.Mesh(geo, cementMat));
    m.position.set(x, H / 2, z);
    group.add(m);
  });

  // Lõi đất
  const soil = shadow(new THREE.Mesh(new THREE.BoxGeometry(L - 2 * T, soilTop, W - 2 * T), soilMat), false, true);
  soil.position.y = soilTop / 2;
  soil.name = `Dat_Trong_${index}`;
  group.add(soil);

  // Thảm rau: InstancedMesh (1 draw call / luống)
  const sensorX = -L * 0.15;               // chừa chỗ cho cọc cảm biến
  const positions = [];
  CONFIG.plant.rows.forEach((dz, r) => {
    const offset = r % 2 ? CONFIG.plant.step / 2 : 0;
    for (let x = -L / 2 + 0.6 + offset; x <= L / 2 - 0.6; x += CONFIG.plant.step) {
      if (Math.hypot(x - sensorX, dz - 0.35) < 0.45) continue;
      positions.push([x, dz]);
    }
  });

  const plants = new THREE.InstancedMesh(plantGeo, plantMats[index - 1], positions.length);
  plants.name = `Tham_Rau_${index}`;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  positions.forEach(([x, z], i) => {
    const s = 0.8 + rand() * 0.45;
    dummy.position.set(x + (rand() - 0.5) * 0.12, soilTop + 0.18 * s, z + (rand() - 0.5) * 0.12);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.8 + rand() * 0.4), s);
    dummy.updateMatrix();
    plants.setMatrixAt(i, dummy.matrix);
    // sắc độ sáng/tối nhẹ (nhân với màu material -> vẫn đổi màu được)
    const v = 0.85 + rand() * 0.25;
    plants.setColorAt(i, tint.setRGB(v, v, v));
  });
  plants.instanceMatrix.needsUpdate = true;
  plants.instanceColor.needsUpdate = true;
  shadow(plants, true, false);
  group.add(plants);

  scene.add(group);
  beds.push({ index, group, zCenter, sensorX });
}

CONFIG.bed.zList.forEach((z, i) => createBed(i + 1, z));

// =====================================================================
// 2. THIẾT BỊ IoT
// =====================================================================
// ---- 2.1 Cảm biến nhiệt độ / độ ẩm đất (3 cọc) ----
const poleMat = new THREE.MeshStandardMaterial({ color: COLORS.pole, roughness: 0.5 });
const headMat = new THREE.MeshStandardMaterial({ color: COLORS.sensorHead, roughness: 0.4 });
const ledGeo  = new THREE.SphereGeometry(0.07, 16, 8);
export const sensorLeds = [];

beds.forEach(({ index, group, sensorX }) => {
  const sensor = new THREE.Group();
  sensor.name = `Cam_Bien_${index}`;
  sensor.position.set(sensorX, 0, 0.35);

  const pole = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 12), poleMat));
  pole.position.y = 0.2 + 0.8;                // cắm sâu vào đất ~0.2
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 12), poleMat);
  tip.rotation.x = Math.PI; tip.position.y = 0.1;
  const head = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.14), headMat));
  head.position.y = 1.9;
  const led = new THREE.Mesh(ledGeo, new THREE.MeshStandardMaterial({
    color: COLORS.ledOk, emissive: COLORS.ledOk, emissiveIntensity: 1.5,
  }));
  led.position.y = 2.12;
  led.name = `Den_Canh_Bao_${index}`;

  sensor.add(pole, tip, head, led);
  group.add(sensor);
  sensorLeds.push(led);
});

// ---- 2.2 Cảm biến mưa: cột + tấm nghiêng ----
const rainSensor = new THREE.Group();
rainSensor.name = 'Cam_Bien_Mua';
rainSensor.position.set(-12, 0, 8);
const rainPole = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 12), poleMat));
rainPole.position.y = 1.1;
const rainArm = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.06), poleMat));
rainArm.position.set(0.3, 2.15, 0);
const rainPanelMat = new THREE.MeshStandardMaterial({ color: COLORS.rainPanel, roughness: 0.3, metalness: 0.4 });
const rainPanel = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.45), rainPanelMat));
rainPanel.position.set(0.75, 2.25, 0);
rainPanel.rotation.z = -THREE.MathUtils.degToRad(25);     // nghiêng cho nước chảy
const traceMat = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.8, roughness: 0.3 });
for (let k = 0; k < 6; k++) {
  const trace = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.008, 0.02), traceMat);
  trace.position.set(0, 0.019, -0.18 + k * 0.072);
  rainPanel.add(trace);
}
rainSensor.add(rainPole, rainArm, rainPanel);
scene.add(rainSensor);

// ---- 2.3 Máy bơm nước (actuator) ----
export const pumpMat = new THREE.MeshStandardMaterial({
  color: COLORS.pumpOff, roughness: 0.45, metalness: 0.3, emissive: 0x000000,
});
const pump = new THREE.Group();
pump.name = 'May_Bom_Trung_Tam';
pump.position.set(-12.5, 0, -8.5);

const pumpBase = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 1.1), cementMat));
pumpBase.position.y = 0.09;
export const motor = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.0, 24), pumpMat));
motor.rotation.z = Math.PI / 2;
motor.position.set(-0.25, 0.6, 0);
const housing = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 24), pumpMat));
housing.rotation.x = Math.PI / 2;
housing.position.set(0.5, 0.6, 0);
export const pumpFan = new THREE.Mesh(
  new THREE.CylinderGeometry(0.3, 0.3, 0.06, 6),
  new THREE.MeshStandardMaterial({ color: 0x333333 })
);
pumpFan.rotation.z = Math.PI / 2;
pumpFan.position.set(-0.78, 0.6, 0);
export const pumpLedMat = new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0x000000 });
const pumpLed = new THREE.Mesh(ledGeo, pumpLedMat);
pumpLed.position.set(-0.25, 1.02, 0);
pump.add(pumpBase, motor, housing, pumpFan, pumpLed);
scene.add(pump);

// ---- 2.4 Đường ống nước: bơm -> ống chính -> 3 ống nhánh trên mép luống ----
export const pipeMat = new THREE.MeshStandardMaterial({ color: COLORS.pipe, roughness: 0.4, emissive: 0x000000 });
const pipes = new THREE.Group();
pipes.name = 'Ong_Nuoc';

function makePipe(a, b, r = 0.07) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(end, start);
  const mesh = shadow(new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 12), pipeMat), true, false);
  mesh.position.copy(start).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  pipes.add(mesh);
}
function makeJoint(p, r = 0.09) {
  const j = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), pipeMat);
  j.position.set(...p); pipes.add(j);
}

const pipeY = CONFIG.bed.height + 0.07;
const mainX = -8;
const bedEndX = CONFIG.bed.x + CONFIG.bed.length / 2 - 0.1;
const lastZ = CONFIG.bed.zList.at(-1) - CONFIG.bed.width / 2 + CONFIG.bed.wall / 2;

// bơm -> ống đẩy đi lên -> chạy ngang -> hạ xuống ống chính
const riseY = 1.35;
makePipe([-12.0, 1.0, -8.5], [-12.0, riseY, -8.5]);
makeJoint([-12.0, riseY, -8.5]);
makePipe([-12.0, riseY, -8.5], [mainX, riseY, -8.5]);
makeJoint([mainX, riseY, -8.5]);
makePipe([mainX, riseY, -8.5], [mainX, pipeY, -8.5]);
makeJoint([mainX, pipeY, -8.5]);
makePipe([mainX, pipeY, -8.5], [mainX, pipeY, lastZ]);   // ống chính dọc trục Z
// ống nhánh trên mép tường của từng luống
CONFIG.bed.zList.forEach((z) => {
  const zb = z - CONFIG.bed.width / 2 + CONFIG.bed.wall / 2;
  makeJoint([mainX, pipeY, zb]);
  makePipe([mainX, pipeY, zb], [bedEndX, pipeY, zb], 0.05);
});
scene.add(pipes);

// =====================================================================
// 3. HỆ THỐNG MƯA (THREE.Points)
// =====================================================================
const { count: RAIN_COUNT, area: RAIN_AREA, speed: RAIN_SPEED } = CONFIG.rain;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_COUNT * 3);
const rainVel = new Float32Array(RAIN_COUNT);
for (let i = 0; i < RAIN_COUNT; i++) {
  rainPos[i * 3]     = (Math.random() - 0.5) * RAIN_AREA.w;
  rainPos[i * 3 + 1] = Math.random() * RAIN_AREA.h;
  rainPos[i * 3 + 2] = (Math.random() - 0.5) * RAIN_AREA.d;
  rainVel[i] = RAIN_SPEED * (0.8 + Math.random() * 0.4);
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));

export const rainMat = new THREE.PointsMaterial({
  color: COLORS.rain, size: 0.09, transparent: true, opacity: 0, depthWrite: false,
});
export const rainSystem = new THREE.Points(rainGeo, rainMat);
rainSystem.name = 'He_Thong_Mua';
rainSystem.visible = false;
rainSystem.frustumCulled = false;
scene.add(rainSystem);

export function updateRain(dt) {
  const pos = rainGeo.attributes.position.array;
  for (let i = 0; i < RAIN_COUNT; i++) {
    const iy = i * 3 + 1;
    pos[iy] -= rainVel[i] * dt;
    pos[i * 3] -= dt * 1.2;                     // gió nghiêng nhẹ
    if (pos[iy] < 0) {
      pos[iy] = RAIN_AREA.h;
      pos[i * 3] = (Math.random() - 0.5) * RAIN_AREA.w;
    }
  }
  rainGeo.attributes.position.needsUpdate = true;
}
