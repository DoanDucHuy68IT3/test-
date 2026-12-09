// Khởi tạo renderer, scene, camera, controls, ánh sáng, mặt trời + helper.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { COLORS } from './config.js';

export const canvas = document.getElementById('scene');

export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

export const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.skySunny);
scene.fog = new THREE.Fog(COLORS.skySunny, 45, 90);

export const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(-20, 16, 22);

export const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 6;
controls.maxDistance = 60;
controls.maxPolarAngle = Math.PI / 2.1;   // không cho camera chui xuống đất

// Random cố định (seed) để cây mọc giống nhau mỗi lần tải trang
function seededRandom(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rand = seededRandom(2026);

// Helper: bật đổ bóng cho mesh
export function shadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast; mesh.receiveShadow = receive; return mesh;
}

// ---------- Ánh sáng ----------
export const hemiLight = new THREE.HemisphereLight(0xdff1ff, 0x6b5a45, 0.7);
scene.add(hemiLight);

export const sunLight = new THREE.DirectionalLight(0xfff2d6, 2.4);
sunLight.position.set(18, 24, -14);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -20;
sunLight.shadow.camera.right = 20;
sunLight.shadow.camera.top = 20;
sunLight.shadow.camera.bottom = -20;
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 70;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// ---------- Mặt trời (mesh hiển thị) + quầng sáng ----------
export const sunMesh = new THREE.Group();
sunMesh.name = 'Mat_Troi';
const sunCore = new THREE.Mesh(
  new THREE.SphereGeometry(1.6, 32, 16),
  new THREE.MeshBasicMaterial({ color: 0xffdd44, fog: false })
);
export const sunHalo = new THREE.Mesh(
  new THREE.SphereGeometry(2.6, 32, 16),
  new THREE.MeshBasicMaterial({ color: 0xffee88, transparent: true, opacity: 0.25, depthWrite: false, fog: false })
);
sunMesh.add(sunCore, sunHalo);
sunMesh.position.copy(sunLight.position);
scene.add(sunMesh);

// ---------- Resize ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
