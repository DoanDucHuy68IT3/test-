// ==================================================
// 15-blynk-pins.js : Hiển thị + thêm/sửa/xóa Virtual Pin
// Tự tải cấu hình Blynk, không phụ thuộc 14-account.js
// ==================================================
(function () {
    const API = (typeof API_BASE !== 'undefined' ? API_BASE : '') + '/api/blynk';
    const SENSORS = {
        TEMPERATURE:   { name: 'Nhiệt độ',       unit: '°C',  icon: '🌡️' },
        HUMIDITY:      { name: 'Độ ẩm không khí', unit: '%',   icon: '💧' },
        SOIL_MOISTURE: { name: 'Độ ẩm đất',      unit: '%',   icon: '🌱' },
        RAIN:          { name: 'Trạng thái mưa', unit: '0/1', icon: '🌧️' }
    };

    let blynkId = null;
    let pins = [];
    let editingId = null;
    let loadError = '';

    // ---------- Helpers ----------
    function currentUserId() {
        try {
            const u = JSON.parse(localStorage.getItem('user') || 'null');
            if (u && u.id != null) return Number(u.id);
        } catch (e) { /* bỏ qua */ }
        if (typeof DEVICES_USER_ID !== 'undefined') return Number(DEVICES_USER_ID);
        return null;
    }

    function headers() {
        const h = { 'Content-Type': 'application/json' };
        const jwt = localStorage.getItem('token') || localStorage.getItem('jwt');
        if (jwt) h['Authorization'] = 'Bearer ' + jwt;
        return h;
    }

    function notify(msg, isError) {
        if (typeof showToast === 'function') { showToast(msg, isError); return; }
        const t = document.getElementById('toast');
        if (!t) { alert(msg); return; }
        t.textContent = msg;
        t.classList.toggle('error', !!isError);
        t.classList.add('show');
        setTimeout(() => t.classList.remove('show'), 3000);
    }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
            { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    async function request(url, options) {
        const res = await fetch(url, options);
        if (!res.ok) {
            let detail = '';
            try {
                const b = await res.json();
                detail = (b.errors && b.errors[0] && b.errors[0].defaultMessage) || b.message || '';
            } catch (e) { /* không có body JSON */ }
            throw new Error(detail || ('Lỗi máy chủ (' + res.status + ')'));
        }
        return res.status === 204 ? null : res.json().catch(() => null);
    }

    // ---------- Tải cấu hình Blynk + danh sách chân ----------
    async function loadAll() {
        loadError = '';
        blynkId = null;
        pins = [];

        const userId = currentUserId();
        if (userId == null) {
            loadError = 'Chưa xác định được người dùng, hãy đăng nhập lại.';
            renderPins();
            return;
        }

        try {
            const list = await request(API + '?userId=' + encodeURIComponent(userId), { headers: headers() });
            if (list && list.length) {
                blynkId = list[0].id;
                pins = await request(API + '/' + blynkId + '/pins', { headers: headers() }) || [];
            }
        } catch (e) {
            loadError = 'Không tải được cấu hình chân: ' + e.message;
            console.error('[blynk-pins]', e);
        }
        renderPins();
    }

    // ---------- Hiển thị ----------
    window.renderPins = function () {
        const box = document.getElementById('blynk-pins-box');
        if (!box) return;
        box.style.display = '';   // luôn hiện khối

        const mode = document.getElementById('pin-view-mode').value;
        const tableWrap = document.getElementById('pin-view-table');
        const cardsWrap = document.getElementById('pin-view-cards');
        tableWrap.style.display = mode === 'table' ? '' : 'none';
        cardsWrap.style.display = mode === 'cards' ? '' : 'none';

        const tbody = document.getElementById('pin-table-body');

        // Chưa có Blynk hoặc lỗi: hiện lời nhắc
        if (blynkId == null) {
            const msg = loadError || 'Hãy lưu Blynk token ở khung phía trên trước, rồi mới cấu hình chân.';
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">' + esc(msg) + '</td></tr>';
            cardsWrap.innerHTML = '<p>' + esc(msg) + '</p>';
            return;
        }

        // --- Dạng bảng ---
        if (!pins.length) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Chưa có chân nào. Bấm "Thêm chân".</td></tr>';
        } else {
            tbody.innerHTML = pins.map(p => {
                const s = SENSORS[p.sensor] || { name: p.sensor, unit: '', icon: '' };
                return '<tr>'
                    + '<td><strong>' + esc(p.vpin) + '</strong></td>'
                    + '<td>' + s.icon + ' ' + esc(s.name) + ' (' + esc(s.unit) + ')</td>'
                    + '<td>' + esc(p.label) + '</td>'
                    + '<td><span class="pin-badge ' + (p.active ? 'on' : 'off') + '">' + (p.active ? 'Bật' : 'Tắt') + '</span></td>'
                    + '<td>'
                    +   '<button type="button" class="btn-sm" onclick="openPinForm(' + p.id + ')">Sửa</button> '
                    +   '<button type="button" class="btn-sm danger" onclick="deletePin(' + p.id + ')">Xóa</button>'
                    + '</td></tr>';
            }).join('');
        }

        // --- Dạng thẻ ---
        cardsWrap.innerHTML = pins.length ? pins.map(p => {
            const s = SENSORS[p.sensor] || { name: p.sensor, unit: '', icon: '' };
            return '<div class="pin-card ' + (p.active ? '' : 'off') + '">'
                + '<div class="pin-icon">' + s.icon + '</div>'
                + '<div class="pin-vpin">' + esc(p.vpin) + '</div>'
                + '<div class="pin-meta">' + esc(p.label || s.name) + ' · ' + esc(s.unit) + '</div>'
                + '<div class="pin-actions">'
                +   '<button type="button" class="btn-sm" onclick="openPinForm(' + p.id + ')">Sửa</button>'
                +   '<button type="button" class="btn-sm danger" onclick="deletePin(' + p.id + ')">Xóa</button>'
                + '</div></div>';
        }).join('') : '<p>Chưa có chân nào.</p>';
    };

    // ---------- Thêm / Sửa ----------
    window.openPinForm = function (id) {
        if (blynkId == null) { notify('Hãy lưu Blynk token trước', true); return; }
        editingId = id == null ? null : id;
        const p = editingId == null ? null : pins.find(x => x.id === editingId);

        document.getElementById('pin-dialog-title').textContent = p ? 'Sửa chân ' + p.vpin : 'Thêm chân';
        document.getElementById('pin-vpin').value = p ? p.vpin : nextFreeVpin();
        document.getElementById('pin-sensor').value = p ? p.sensor : 'TEMPERATURE';
        document.getElementById('pin-label').value = p ? (p.label || '') : '';
        document.getElementById('pin-active').checked = p ? !!p.active : true;
        document.getElementById('pin-form-error').textContent = '';
        document.getElementById('pin-dialog').showModal();
    };

    window.closePinForm = function () {
        document.getElementById('pin-dialog').close();
    };

    function nextFreeVpin() {
        const used = new Set(pins.map(p => p.vpin));
        for (let i = 0; i < 100; i++) if (!used.has('V' + i)) return 'V' + i;
        return '';
    }

    window.submitPinForm = async function (event) {
        event.preventDefault();
        const err = document.getElementById('pin-form-error');
        const vpin = document.getElementById('pin-vpin').value.trim().toUpperCase();

        if (!/^V\d{1,3}$/.test(vpin)) { err.textContent = 'Chân phải dạng V0, V1, V2...'; return; }

        const body = {
            vpin: vpin,
            sensor: document.getElementById('pin-sensor').value,
            label: document.getElementById('pin-label').value.trim(),
            active: document.getElementById('pin-active').checked
        };

        const btn = document.getElementById('pin-save-btn');
        btn.disabled = true;
        try {
            const isNew = editingId == null;
            if (isNew) {
                await request(API + '/' + blynkId + '/pins',
                    { method: 'POST', headers: headers(), body: JSON.stringify(body) });
            } else {
                await request(API + '/pins/' + editingId,
                    { method: 'PUT', headers: headers(), body: JSON.stringify(body) });
            }
            closePinForm();
            notify(isNew ? 'Đã thêm chân' : 'Đã cập nhật chân');
            await loadAll();
        } catch (e) {
            err.textContent = e.message;
        } finally {
            btn.disabled = false;
        }
    };

    // ---------- Xóa ----------
    window.deletePin = async function (id) {
        const p = pins.find(x => x.id === id);
        if (!p || !confirm('Xóa chân ' + p.vpin + '?')) return;
        try {
            await request(API + '/pins/' + id, { method: 'DELETE', headers: headers() });
            notify('Đã xóa chân ' + p.vpin);
            await loadAll();
        } catch (e) {
            notify('Xóa thất bại: ' + e.message, true);
        }
    };

    // ---------- Khởi động & đồng bộ ----------
    document.addEventListener('blynk:changed', loadAll);

    function hookSwitchTab() {
        if (typeof window.switchTab !== 'function' || window.switchTab.__pinHooked) return;
        const original = window.switchTab;
        window.switchTab = function (tabId) {
            original.apply(this, arguments);
            if (tabId === 'account') loadAll();
        };
        window.switchTab.__pinHooked = true;
    }

    function init() {
        hookSwitchTab();
        loadAll();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();