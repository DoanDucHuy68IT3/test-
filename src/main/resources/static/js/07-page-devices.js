// ==================================================
// QUẢN LÝ THIẾT BỊ (THÊM / SỬA / XÓA)
// ==================================================
const MAC_REGEX = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/;
let editingDeviceId = null;     // null = đang thêm mới
let pendingDeleteId = null;
let deviceTableSignature = '';

function defaultErrorMessage(status) {
    if (status === 400) return 'Dữ liệu không hợp lệ.';
    if (status === 404) return 'Không tìm thấy thiết bị.';
    if (status >= 500) return 'Lỗi máy chủ: địa chỉ MAC có thể đã được đăng ký, hoặc thiết bị còn dữ liệu liên quan.';
    return 'Không thực hiện được (mã lỗi ' + status + ').';
}

// Gọi API thiết bị (luôn kèm userId). Ném lỗi có message dễ hiểu.
async function deviceApi(method, id, body) {
    const url = `${DEVICES_BASE_URL}${id ? '/' + id : ''}?userId=${DEVICES_USER_ID}`;
    let res;
    try {
        res = await fetch(url, {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined
        });
    } catch (e) {
        throw new Error('Không kết nối được máy chủ.');
    }
    if (!res.ok) {
        let msg = '';
        try { const j = await res.json(); msg = j.message || ''; } catch (e) { /* không có nội dung JSON */ }
        throw new Error(msg || defaultErrorMessage(res.status));
    }
    return res.status === 204 ? null : res.json();
}

function renderDeviceTable() {
    const tbody = document.getElementById('device-table-body');
    const list = Object.values(deviceMap).sort((a, b) => Number(a.id) - Number(b.id));

    const signature = JSON.stringify(list);
    if (signature === deviceTableSignature) return;
    deviceTableSignature = signature;

    document.getElementById('device-count').innerText =
        list.length ? `${list.length} thiết bị` : 'Thêm, sửa, xóa thiết bị ESP32';

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center;">Chưa có thiết bị nào. Bấm "Thêm thiết bị" để bắt đầu.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map(d => {
        const st = statusInfo(d.status);
        const seen = parseDate(d.lastSeen);
        return `
            <tr>
                <td>#${escapeHtml(d.id)}</td>
                <td><strong>${escapeHtml(d.deviceName || '')}</strong></td>
                <td class="mono">${escapeHtml(d.macAddress || '')}</td>
                <td>${d.location ? escapeHtml(d.location) : '<em>Chưa có vị trí</em>'}</td>
                <td><span class="dev-status ${st.cls}">${st.text}</span></td>
                <td>${seen ? escapeHtml(seen.toLocaleString('vi-VN')) : '--'}</td>
                <td>
                    <div class="row-actions">
                        <button type="button" class="btn-sm" data-action="edit" data-id="${escapeHtml(d.id)}">Sửa</button>
                        <button type="button" class="btn-sm danger" data-action="delete" data-id="${escapeHtml(d.id)}">Xóa</button>
                    </div>
                </td>
            </tr>`;
    }).join('');
}

function updateLocPreview() {
    const value = document.getElementById('dev-location').value.trim();
    const link = document.getElementById('dev-loc-preview');
    if (!value) { link.style.display = 'none'; return; }
    link.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`;
    link.style.display = 'inline';
}

function openDeviceForm(id) {
    const dev = id ? deviceMap[String(id)] : null;
    editingDeviceId = dev ? String(dev.id) : null;

    document.getElementById('device-dialog-title').innerText = dev ? 'Sửa thiết bị' : 'Thêm thiết bị';
    const mac = document.getElementById('dev-mac');
    mac.value = dev ? dev.macAddress : '';
    mac.disabled = !!dev;   // API cập nhật không cho đổi MAC
    document.getElementById('dev-mac-hint').innerText = dev
        ? 'Không thể đổi địa chỉ MAC sau khi đã đăng ký.'
        : '6 cặp ký tự hex, ngăn cách bằng dấu hai chấm.';
    document.getElementById('dev-name').value = dev ? (dev.deviceName || '') : '';
    document.getElementById('dev-location').value = dev ? (dev.location || '') : '';
    document.getElementById('dev-form-error').innerText = '';
    document.getElementById('dev-save-btn').disabled = false;
    updateLocPreview();

    document.getElementById('device-dialog').showModal();
    (dev ? document.getElementById('dev-name') : mac).focus();
}

function closeDeviceForm() {
    document.getElementById('device-dialog').close();
}

async function submitDeviceForm(event) {
    event.preventDefault();
    const errorBox = document.getElementById('dev-form-error');
    const saveBtn = document.getElementById('dev-save-btn');
    errorBox.innerText = '';

    const name = document.getElementById('dev-name').value.trim();
    const location = document.getElementById('dev-location').value.trim();
    if (!name) { errorBox.innerText = 'Tên thiết bị không được để trống.'; return; }

    let payload = { deviceName: name, location: location || null };

    if (editingDeviceId === null) {
        const mac = document.getElementById('dev-mac').value.trim().toUpperCase().replace(/-/g, ':');
        if (!MAC_REGEX.test(mac)) { errorBox.innerText = 'Địa chỉ MAC không hợp lệ (ví dụ 24:6F:28:AA:BB:01).'; return; }
        if (Object.values(deviceMap).some(d => String(d.macAddress).toUpperCase() === mac)) {
            errorBox.innerText = 'Địa chỉ MAC này đã được đăng ký.';
            return;
        }
        payload = { macAddress: mac, ...payload };
    }

    saveBtn.disabled = true;
    try {
        if (editingDeviceId === null) {
            await deviceApi('POST', null, payload);
            showToast('Đã thêm thiết bị');
        } else {
            await deviceApi('PUT', editingDeviceId, payload);
            showToast('Đã cập nhật thiết bị');
        }
        closeDeviceForm();
        await afterDeviceChange();
    } catch (e) {
        errorBox.innerText = e.message;
        saveBtn.disabled = false;
    }
}

function openDeleteConfirm(id) {
    const dev = deviceMap[String(id)];
    if (!dev) return;
    pendingDeleteId = String(id);
    document.getElementById('confirm-message').innerText =
        `Xóa thiết bị "${dev.deviceName}" (${dev.macAddress})? Hành động này không thể hoàn tác.`;
    document.getElementById('confirm-error').innerText = '';
    document.getElementById('confirm-delete-btn').disabled = false;
    document.getElementById('confirm-dialog').showModal();
}

async function confirmDeleteDevice() {
    const btn = document.getElementById('confirm-delete-btn');
    const errorBox = document.getElementById('confirm-error');
    btn.disabled = true;
    errorBox.innerText = '';
    try {
        await deviceApi('DELETE', pendingDeleteId);
        document.getElementById('confirm-dialog').close();
        showToast('Đã xóa thiết bị');
        pendingDeleteId = null;
        await afterDeviceChange();
    } catch (e) {
        errorBox.innerText = e.message;
        btn.disabled = false;
    }
}

// Sau khi thêm/sửa/xóa: tải lại danh sách và cập nhật mọi trang đang dùng thông tin thiết bị
async function afterDeviceChange() {
    await fetchDevices();
    deviceTableSignature = '';
    renderDeviceTable();
    renderFilterValueSelect();
    updateLocationPage(globalSensorData);
    updateMapPage();
    await refreshView();
}
