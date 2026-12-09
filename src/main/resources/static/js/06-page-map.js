// ==================================================
// TRANG "BẢN ĐỒ THIẾT BỊ" (GOOGLE MAPS)
// ==================================================
let mapSelectedId = null;
let mapListSignature = '';
let mapFrameSrc = '';

function getMapItems() {
    const ids = new Set([...Object.keys(deviceMap), ...globalSensorData.map(d => String(d.mcuId))]);
    return [...ids]
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map(id => {
            const d = deviceMap[id] || {};
            const seen = parseDate(d.lastSeen);
            return {
                id,
                name: deviceInfo(id).name,
                location: d.location ? String(d.location).trim() : '',
                status: d.status || 'UNKNOWN',
                lastSeen: seen ? seen.toLocaleString('vi-VN') : ''
            };
        });
}

function showMapFor(item) {
    const frame = document.getElementById('map-frame');
    const emptyBox = document.getElementById('map-empty');
    const link = document.getElementById('map-open-link');

    document.getElementById('map-title').innerText = item.name + ` (MCU-${item.id})`;
    document.getElementById('map-address').innerText = item.location || 'Chưa có vị trí';

    if (!item.location) {
        emptyBox.style.display = 'flex';
        link.style.display = 'none';
        frame.style.visibility = 'hidden';
        return;
    }

    const q = encodeURIComponent(item.location);
    const src = `https://www.google.com/maps?q=${q}&z=16&output=embed`;
    emptyBox.style.display = 'none';
    frame.style.visibility = 'visible';

    // Chỉ nạp lại bản đồ khi đổi thiết bị/vị trí (tránh giật mỗi 3 giây)
    if (src !== mapFrameSrc) {
        frame.src = src;
        mapFrameSrc = src;
    }
    link.href = `https://www.google.com/maps/search/?api=1&query=${q}`;
    link.style.display = 'inline-block';
}

function updateMapPage() {
    const list = document.getElementById('map-device-list');
    const items = getMapItems();

    if (items.length === 0) {
        list.innerHTML = '<p class="map-empty">Chưa có thiết bị nào.</p>';
        return;
    }

    // Mặc định chọn thiết bị đầu tiên có vị trí
    if (!items.some(i => i.id === mapSelectedId)) {
        mapSelectedId = (items.find(i => i.location) || items[0]).id;
    }

    const signature = JSON.stringify(items) + '|' + mapSelectedId;
    if (signature !== mapListSignature) {
        list.innerHTML = items.map(i => {
            const st = statusInfo(i.status);
            return `
                <button type="button" class="map-item ${i.id === mapSelectedId ? 'selected' : ''}" data-id="${escapeHtml(i.id)}">
                    <div class="map-item-top">
                        <span class="map-item-name">${escapeHtml(i.name)}</span>
                        <span class="dev-status ${st.cls}">${st.text}</span>
                    </div>
                    <div class="map-item-loc ${i.location ? '' : 'missing'}">📍 ${escapeHtml(i.location || 'Chưa có vị trí')}</div>
                    ${i.lastSeen ? `<div class="map-item-seen">Dữ liệu gần nhất: ${escapeHtml(i.lastSeen)}</div>` : ''}
                </button>`;
        }).join('');
        mapListSignature = signature;
    }

    showMapFor(items.find(i => i.id === mapSelectedId));
}
