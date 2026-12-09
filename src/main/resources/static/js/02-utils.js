// ==================================================
// TIỆN ÍCH
// ==================================================
function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Tên + vị trí của thiết bị (nếu chưa có thông tin thì dùng giá trị mặc định)
function deviceInfo(mcuId) {
    const d = deviceMap[String(mcuId)];
    const name = d && d.deviceName ? String(d.deviceName).trim() : '';
    const loc = d && d.location ? String(d.location).trim() : '';
    return {
        name: name || `MCU-${mcuId}`,
        location: loc || NO_LOCATION
    };
}

function average(values) {
    const nums = values.filter(v => typeof v === 'number' && isFinite(v));
    if (nums.length === 0) return null;
    return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function fmt(v, decimals = 1) {
    return v === null || v === undefined ? '--' : Number(v).toFixed(decimals);
}

// Danh sách ID thiết bị (đã biết), dùng để gán màu cố định cho từng thiết bị
function allDeviceIds() {
    return [...new Set([...Object.keys(deviceMap), ...globalSensorData.map(d => String(d.mcuId))])]
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

function deviceColor(id) {
    const i = allDeviceIds().indexOf(String(id));
    return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
}

// Tách dữ liệu thành từng nhóm theo thiết bị: [{ id, name, color, logs }]
function groupByDevice(data) {
    const map = new Map();
    data.forEach(log => {
        const key = String(log.mcuId);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(log);
    });
    return [...map.entries()]
        .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
        .map(([id, logs]) => ({ id, name: deviceInfo(id).name, color: deviceColor(id), logs }));
}

function switchTab(tabId, element) {
    document.querySelectorAll('.nav-links li').forEach(li => li.classList.remove('active'));
    element.classList.add('active');
    document.querySelectorAll('.page-section').forEach(section => section.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    // Chart.js cần tính lại kích thước khi trang vừa được hiện ra
    window.dispatchEvent(new Event('resize'));
}


function parseDate(v) {
    if (!v) return null;
    // Jackson có thể trả LocalDateTime dạng mảng [năm, tháng, ngày, giờ, phút, giây]
    const d = Array.isArray(v) ? new Date(v[0], v[1] - 1, v[2], v[3] || 0, v[4] || 0, v[5] || 0) : new Date(v);
    return isNaN(d.getTime()) ? null : d;
}

function statusInfo(status) {
    if (status === 'OK') return { cls: 'ok', text: 'Hoạt động' };
    if (status === 'ERROR') return { cls: 'error', text: 'Lỗi cảm biến' };
    return { cls: 'unknown', text: 'Chưa rõ' };
}

let toastTimer = null;

function showToast(message, isError = false) {
    const el = document.getElementById('toast');
    el.innerText = message;
    el.classList.toggle('error', isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
