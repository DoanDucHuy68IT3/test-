const $ = id => document.getElementById(id);
const C1 = '#0a86b8', C2 = '#e07a1f', RED = '#d1302f', INK = '#0f2a3a', GREY = '#4a6573';
async function api(url, method = 'GET') {
  const res = await fetch(url, { method });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}
const isWet = v => v != null && ['wet', 'true', '1'].includes(String(v).toLowerCase());
const D = { f1: 0, f2: 0, ok1: 0, ok2: 0, pump: false, leak: false, wet: false };

/* ---------- Cảnh 3D: tòa nhà 3 tầng + đường ống ---------- */
function build3D() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, alpha: true }); }
  catch (e) {
    $('scene').replaceWith(Object.assign(document.createElement('p'), { textContent: 'Trình duyệt không hỗ trợ WebGL nên không hiển thị được mô hình 3D.' }));
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9bb4bd, 0.95));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(8, 16, 10); scene.add(sun);
  const mat = (c, x = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5 }, x));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const put = (m, x, y, z) => { m.position.set(x, y, z); scene.add(m); return m; };

  const grid = new THREE.GridHelper(44, 44, 0x9bb4bd, 0xc3d4db);
  grid.position.y = -0.1; scene.add(grid);

  // Tòa nhà: vỏ trong suốt, 4 sàn
  const wallGeo = new THREE.BoxGeometry(10, 9, 6);
  put(new THREE.Mesh(wallGeo, mat(0x9fc3d3, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })), 0, 4.5, 0);
  put(new THREE.LineSegments(new THREE.EdgesGeometry(wallGeo), new THREE.LineBasicMaterial({ color: 0x4a6573 })), 0, 4.5, 0);
  [0, 3, 6, 9].forEach(y => put(new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.15, 6.4), mat(0xb9ccd5)), 0, y, 0));

  // Đường ống chính: bơm -> ESP1 -> ống đứng -> ESP2 -> bể mái
  const P = [V(-9, 0.8, 0), V(-3.5, 0.8, 0), V(-3.5, 8.5, 0), V(3.5, 8.5, 0), V(3.5, 9.4, 0)];
  const pipeMat = mat(0x7fb9d1, { transparent: true, opacity: 0.4 });
  const waterMat = mat(0x2aa6d6, { transparent: true, opacity: 0.6 });
  const tube = (a, b, r, m) => {
    const d = b.clone().sub(a);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 16), m);
    t.position.copy(a).addScaledVector(d, 0.5);
    t.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    scene.add(t); return t;
  };
  const inner = [], lens = [];
  let total = 0;
  for (let i = 0; i < P.length - 1; i++) {
    tube(P[i], P[i + 1], 0.35, pipeMat);
    inner.push(tube(P[i], P[i + 1], 0.26, waterMat));
    lens.push(P[i].distanceTo(P[i + 1])); total += lens[i];
  }
  for (let i = 1; i < 4; i++) put(new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), pipeMat), P[i].x, P[i].y, P[i].z);
  const at = s => {
    let d = s * total;
    for (let i = 0; i < lens.length; i++) { if (d <= lens[i]) return P[i].clone().lerp(P[i + 1], d / lens[i]); d -= lens[i]; }
    return P[P.length - 1].clone();
  };
  // Nhánh cấp nước từng tầng
  [2, 5, 8].forEach(y => {
    tube(V(-3.5, y, 0), V(2, y, 0), 0.12, mat(0x7fb9d1));
    put(new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), waterMat), 2, y, 0);
  });
  // Hạt nước chạy theo ống
  const parts = [], pGeo = new THREE.SphereGeometry(0.13, 10, 10);
  const pMat = mat(0xcff4ff, { emissive: 0x2aa6d6, emissiveIntensity: 0.5 });
  for (let i = 0; i < 44; i++) { const m = new THREE.Mesh(pGeo, pMat); m.userData.s = i / 44; scene.add(m); parts.push(m); }

  // Bể nước mái
  put(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 1.6, 32), mat(0x7fb9d1, { transparent: true, opacity: 0.3 })), 3.5, 10.2, 0);
  put(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.8, 32), waterMat), 3.5, 9.9, 0);

  function makeLabel() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 112;
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(3.8, 1.66, 1);
    let key = '';
    return { sprite: sp, set(a, b, col) {
      const k = a + b + col; if (k === key) return; key = k;
      const g = c.getContext('2d');
      g.clearRect(0, 0, 256, 112);
      g.fillStyle = 'rgba(247,251,252,.95)'; g.fillRect(4, 4, 248, 104);
      g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(4, 4, 248, 104);
      g.fillStyle = INK; g.textAlign = 'center';
      g.font = '600 28px sans-serif'; g.fillText(a, 128, 42);
      g.font = '700 38px sans-serif'; g.fillText(b, 128, 88);
      tex.needsUpdate = true;
    } };
  }
  function node(x, y) {
    const g = new THREE.Group(); g.position.set(x, y, 0);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 20), mat(0x0a86b8)));
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 0.9), mat(0x13303f)); box.position.y = 1.1; g.add(box);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), new THREE.MeshBasicMaterial({ color: 0x8aa0ab }));
    led.position.set(0.4, 1.45, 0); g.add(led);
    const label = makeLabel(); label.sprite.position.y = 2.7; g.add(label.sprite);
    scene.add(g); return { led, label };
  }
  const n1 = node(-6.3, 0.8), n2 = node(0, 8.5);

  // Máy bơm + relay
  const pump = new THREE.Group(); pump.position.set(-10, 0.8, 0);
  const pb = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.4, 24), mat(0x35566a)); pb.rotation.z = Math.PI / 2; pump.add(pb);
  const motor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.1), mat(0x1f3a4a)); motor.position.y = 1.3; pump.add(motor);
  const pLed = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshBasicMaterial({ color: 0x8aa0ab })); pLed.position.y = 2.1; pump.add(pLed);
  const pLabel = makeLabel(); pLabel.sprite.position.y = 3.6; pump.add(pLabel.sprite);
  scene.add(pump);

  // Cảm biến mưa trên sàn tầng 1 + hiệu ứng rò rỉ tại ống đứng
  const rain = put(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 1), mat(0x2f6f4f)), -3.5, 3.12, 0.9);
  const leak = new THREE.Group(); leak.position.set(-3.5, 0, 0); leak.visible = false; scene.add(leak);
  const drips = [];
  for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(pGeo, mat(0x2aa6d6)); d.userData.z = (i % 3 - 1) * 0.15; leak.add(d); drips.push(d); }
  const puddle = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 32), waterMat); puddle.position.y = 3.1; leak.add(puddle);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.05, 12, 40), new THREE.MeshBasicMaterial({ color: 0xd1302f }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 4.5; leak.add(ring);

  // ESP32 server (điều khiển relay) + sóng BLE từ ESP1, ESP2
  const srvPos = V(-9, 4.5, 3);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.2, 12), mat(0x35566a)), -9, 2.1, 3);
  const srv = new THREE.Group(); srv.position.copy(srvPos);
  srv.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 1.3), mat(0x13303f)));
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), mat(0x8aa0ab)); ant.position.set(0.6, 0.8, 0); srv.add(ant);
  const sLed = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), new THREE.MeshBasicMaterial({ color: 0x8aa0ab })); sLed.position.set(-0.55, 0.42, 0); srv.add(sLed);
  const sLabel = makeLabel(); sLabel.sprite.position.y = 2.2; srv.add(sLabel.sprite);
  scene.add(srv);
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x8aa0ab });
  tube(V(-9, 4.2, 3), V(-10, 2.3, 0), 0.05, cableMat);       // dây điều khiển relay tới máy bơm

  const BLE = 0x2b6cff, nodePos = [V(-6.3, 1.9, 0), V(0, 9.6, 0)];
  const rings = [], links = [], packets = [];
  nodePos.forEach((p, i) => {
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), new THREE.MeshBasicMaterial({ color: BLE, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      m.position.copy(p); m.userData = { i, k }; scene.add(m); rings.push(m);
    }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p, srvPos]), new THREE.LineDashedMaterial({ color: BLE, dashSize: 0.3, gapSize: 0.2 }));
    l.computeLineDistances(); scene.add(l); links.push(l);
    const pk = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), new THREE.MeshBasicMaterial({ color: BLE }));
    scene.add(pk); packets.push(pk);
  });

  // Camera: kéo xoay, cuộn zoom
  let th = 0.6, ph = 1.2, rad = 30;
  const cv = $('scene'); let drag = null;
  cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointerup', () => drag = null);
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    th -= (e.clientX - drag[0]) * 0.008; ph = Math.min(1.5, Math.max(0.3, ph - (e.clientY - drag[1]) * 0.008));
    drag = [e.clientX, e.clientY];
  });
  cv.addEventListener('wheel', e => { e.preventDefault(); rad = Math.min(50, Math.max(14, rad + e.deltaY * 0.02)); }, { passive: false });
  const resize = () => {
    const p = cv.parentElement, w = p.clientWidth, h = p.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(cv.parentElement);

  const LED = [0x8aa0ab, 0x2f9e5b, 0xd1302f], STR = ['#8aa0ab', '#2f9e5b', '#d1302f'];
  (function frame(t) {
    requestAnimationFrame(frame);
    inner.forEach(m => m.visible = D.pump);
    parts.forEach(m => {
      m.visible = D.pump;
      if (!D.pump) return;
      const v = m.userData.s < 0.45 ? D.f1 : D.f2;
      m.userData.s = (m.userData.s + 0.0008 + Math.min(v, 150) / 150 * 0.005) % 1;
      m.position.copy(at(m.userData.s));
    });
    pipeMat.color.setHex(D.leak ? 0xd98a8a : 0x7fb9d1);
    n1.led.material.color.setHex(LED[D.ok1]); n2.led.material.color.setHex(LED[D.ok2]);
    n1.label.set('ESP1', D.ok1 ? String(D.f1) : '--', STR[D.ok1]);
    n2.label.set('ESP2', D.ok2 ? String(D.f2) : '--', STR[D.ok2]);
    const pc = D.pump ? 1 : (D.leak ? 2 : 0);
    pLed.material.color.setHex(LED[pc]);
    pLabel.set('Relay bơm', D.pump ? 'BẬT' : 'TẮT', STR[pc]);
    const ok = [D.ok1, D.ok2];
    rings.forEach(m => {
      const on = ok[m.userData.i] > 0; m.visible = on; if (!on) return;
      const k = (t * 0.0004 + m.userData.k / 3) % 1;
      m.scale.setScalar(0.3 + k * 3.2); m.material.opacity = 1 - k; m.quaternion.copy(camera.quaternion);
    });
    packets.forEach((m, i) => { m.visible = ok[i] > 0; if (ok[i] > 0) m.position.lerpVectors(nodePos[i], srvPos, (t * 0.0005 + i * 0.5) % 1); });
    links.forEach((l, i) => l.material.color.setHex(ok[i] > 0 ? BLE : 0x8aa0ab));
    sLed.material.color.setHex(D.ok1 === 1 && D.ok2 === 1 ? 0x2f9e5b : (D.ok1 || D.ok2 ? 0xd1302f : 0x8aa0ab));
    sLabel.set('ESP32 Server', D.pump ? 'BẬT' : 'TẮT', STR[pc]);
    cableMat.color.setHex(D.pump ? 0x2f9e5b : 0x8aa0ab);
    rain.material.color.setHex(D.wet ? 0xd1302f : 0x2f6f4f);
    leak.visible = D.leak;
    if (D.leak) {
      drips.forEach((d, i) => d.position.set(0, 4.4 - ((t * 0.0012 + i / 6) % 1) * 1.25, d.userData.z));
      const s = Math.min(2.8, puddle.scale.x + 0.004); puddle.scale.set(s, 1, s);
      ring.scale.setScalar(1 + 0.12 * Math.sin(t * 0.008));
    } else puddle.scale.set(0.2, 1, 0.2);
    camera.position.set(rad * Math.sin(ph) * Math.sin(th), 4.8 + rad * Math.cos(ph), rad * Math.sin(ph) * Math.cos(th));
    camera.lookAt(0, 4.8, 0);
    renderer.render(scene, camera);
  })(0);
  resize();
}
build3D();

/* ---------- Thống kê, dự báo, biểu đồ ---------- */
const fit = ys => {                       // hồi quy tuyến tính y = a + b*x
  const n = ys.length, mx = (n - 1) / 2, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0;
  ys.forEach((y, i) => { sxy += (i - mx) * (y - my); sxx += (i - mx) ** 2; });
  const b = sxx ? sxy / sxx : 0;
  return { a: my - b * mx, b };
};
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

function drawChart(id, series, top, thr) {
  const c = $(id), dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  c.width = w * dpr; c.height = h * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr); g.font = '12px sans-serif';
  const all = series.flatMap(s => s.pts);
  if (all.length < 2) { g.fillStyle = GREY; g.fillText('Chưa có đủ dữ liệu để vẽ biểu đồ', 12, 24); return; }
  const L = 40, R = 10, T = 10, B = 22;
  const t0 = Math.min(...all.map(p => p[0])), t1 = Math.max(...all.map(p => p[0]));
  const X = t => L + (t1 === t0 ? 0 : (t - t0) / (t1 - t0)) * (w - L - R);
  const Y = v => T + (1 - Math.min(v, top) / top) * (h - T - B);
  g.strokeStyle = '#c3d4db'; g.fillStyle = GREY; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const v = top * i / 4; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(w - R, Y(v)); g.stroke();
    g.fillText(Math.round(v), 4, Y(v) + 4);
  }
  g.fillText(new Date(t0).toLocaleTimeString('vi-VN'), L, h - 5);
  const e = new Date(t1).toLocaleTimeString('vi-VN'); g.fillText(e, w - R - g.measureText(e).width, h - 5);
  if (thr != null) { g.strokeStyle = INK; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(L, Y(thr)); g.lineTo(w - R, Y(thr)); g.stroke(); }
  series.forEach(s => {
    if (!s.pts.length) return;
    g.strokeStyle = s.color; g.lineWidth = 2.5; g.setLineDash(s.dash ? [6, 5] : []); g.beginPath();
    s.pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])));
    g.stroke();
  });
  g.setLineDash([]);
}

function analyze(hist) {
  const s1 = hist.filter(x => x.mcu_id === 'esp1').slice(-60).map(x => [x.receivedAt, x.water_flow_rate || 0]);
  const s2 = hist.filter(x => x.mcu_id === 'esp2').slice(-60).map(x => [x.receivedAt, x.water_flow_rate || 0]);
  let last1 = null; const loss = [];
  hist.forEach(x => {
    if (x.mcu_id === 'esp1') last1 = x.water_flow_rate || 0;
    else if (x.mcu_id === 'esp2' && last1 > 0) loss.push([x.receivedAt, Math.max(0, (last1 - (x.water_flow_rate || 0)) / last1 * 100)]);
  });
  const ls = loss.slice(-40);
  $('sa1').textContent = s1.length ? avg(s1.map(p => p[1])).toFixed(1) : '--';
  $('sa2').textContent = s2.length ? avg(s2.map(p => p[1])).toFixed(1) : '--';
  $('sp1').textContent = s1.length ? 'Đỉnh ' + Math.max(...s1.map(p => p[1])) : '';
  $('sp2').textContent = s2.length ? 'Đỉnh ' + Math.max(...s2.map(p => p[1])) : '';

  const dt = ls.length > 1 ? (ls[ls.length - 1][0] - ls[0][0]) / (ls.length - 1) : 2000;
  const fc = (pts, n) => {                 // dự báo n bước tiếp theo
    const w = pts.slice(-20); if (w.length < 4) return [];
    const f = fit(w.map(p => p[1])), t = w[w.length - 1][0], out = [w[w.length - 1]];
    for (let k = 1; k <= n; k++) out.push([t + k * dt, Math.max(0, f.a + f.b * (w.length - 1 + k))]);
    return out;
  };
  const f2 = fc(s2, 10), fl = fc(ls, 10);
  const top1 = Math.ceil(Math.max(10, ...s1.concat(s2, f2).map(p => p[1])) / 10) * 10;
  drawChart('chart', [{ pts: s1, color: C1 }, { pts: s2, color: C2 }, { pts: f2, color: GREY, dash: true }], top1);
  drawChart('chart2', [{ pts: ls, color: RED }, { pts: fl, color: GREY, dash: true }], Math.max(20, Math.ceil(Math.max(0, ...ls.concat(fl).map(p => p[1])) / 10) * 10 + 10), 10);

  const box = $('srisk');
  if (ls.length < 4) { $('sloss').textContent = '--'; $('slevel').textContent = '--'; $('swhen').textContent = 'Cần thêm dữ liệu'; box.className = 'stat'; return; }
  const cur = ls[ls.length - 1][1], pred = fl[fl.length - 1][1];
  const slope = fit(ls.slice(-20).map(p => p[1])).b;
  $('sloss').textContent = cur.toFixed(1) + '%';
  const lvl = D.leak || cur >= 10 ? 'Cao' : (pred >= 10 || cur >= 5) ? 'Trung bình' : 'Thấp';
  $('slevel').textContent = lvl;
  box.className = 'stat ' + (lvl === 'Cao' ? 'risk-high' : lvl === 'Thấp' ? 'risk-low' : 'risk-mid');
  $('swhen').textContent = D.leak ? 'Đã phát hiện rò rỉ'
    : slope > 0.01 && cur < 10 ? `Chạm ngưỡng 10% sau khoảng ${Math.round((10 - cur) / slope * dt / 1000)} giây`
    : `Dự báo hao hụt ${pred.toFixed(1)}% sau 10 lần đo`;
}

/* ---------- Cập nhật giao diện ---------- */
const nodeState = n => !n ? 0 : (n.active ? 1 : 2);
function showNode(id, n) {
  const b = $(id), st = nodeState(n);
  b.className = 'card' + (st === 1 ? ' good' : st === 2 ? ' bad' : '');
  b.querySelector('.val').textContent = n ? n.water_flow_rate : '--';
  b.querySelector('.loc').textContent = n ? n.location : 'Chưa có dữ liệu';
  b.querySelector('.stat').textContent = n ? `Cảm biến ${n.active ? 'tốt' : 'lỗi'}, mưa: ${n.sensor_rain}` : '';
}
function render(s) {
  showNode('n1', s.esp1); showNode('n2', s.esp2);
  $('status').querySelector('span').textContent = s.reason;
  document.body.classList.toggle('alarm', s.leak);
  document.body.classList.toggle('ok', !s.leak && s.server.active);
  $('relay').textContent = s.server.active ? 'BẬT' : 'TẮT';
  $('cmd').textContent = 'Lệnh mở nước: ' + (s.server.open_water ? 'có' : 'không') + (s.server.open_water && !s.server.active ? ' (relay bị chặn an toàn)' : '');
  D.f1 = s.esp1 ? s.esp1.water_flow_rate || 0 : 0; D.f2 = s.esp2 ? s.esp2.water_flow_rate || 0 : 0;
  D.ok1 = nodeState(s.esp1); D.ok2 = nodeState(s.esp2);
  D.pump = s.server.active; D.leak = s.leak;
  D.wet = !!((s.esp1 && isWet(s.esp1.sensor_rain)) || (s.esp2 && isWet(s.esp2.sensor_rain)));
}
async function refresh() {
  try {
    render(await api('/api/state'));
    const hist = await api('/api/history');
    analyze(hist);
    $('history').replaceChildren(...hist.slice(-8).reverse().map(x => {
      const tr = document.createElement('tr');
      [new Date(x.receivedAt).toLocaleTimeString('vi-VN'), x.mcu_id, x.water_flow_rate, x.sensor_rain, x.active ? 'Tốt' : 'Lỗi']
        .forEach(v => tr.insertCell().textContent = v);
      return tr;
    }));
  } catch { $('status').querySelector('span').textContent = 'Không kết nối được máy chủ'; }
}
async function send(url) {
  try { render(await api(url, 'POST')); }
  catch { $('status').querySelector('span').textContent = 'Gửi lệnh thất bại, hãy thử lại'; }
}
$('on').onclick = () => send('/api/pump?open=true');
$('off').onclick = () => send('/api/pump?open=false');
$('reset').onclick = () => send('/api/reset');
refresh(); setInterval(refresh, 2000); window.addEventListener('resize', refresh);
