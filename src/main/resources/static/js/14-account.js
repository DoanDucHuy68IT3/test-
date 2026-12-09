// ==================================================
// 14-account.js : Blynk Token đồng bộ với server
// API: GET/POST/PUT /api/blynk, POST /api/blynk/{id}/push
// ==================================================
(function () {
    const BLYNK_API = (typeof API_BASE !== 'undefined' ? API_BASE : '') + '/api/blynk';
    let blynkRecord = null;   // bản ghi Blynk hiện tại của user (null nếu chưa có)

    // ---------- Helpers ----------
    function currentUserId() {
        try {
            const u = JSON.parse(localStorage.getItem('user') || 'null');
            if (u && u.id != null) return Number(u.id);
        } catch (e) { /* bỏ qua */ }
        if (typeof DEVICES_USER_ID !== 'undefined') return Number(DEVICES_USER_ID);
        return null;
    }

    function authHeaders(extra) {
        const h = Object.assign({ 'Content-Type': 'application/json' }, extra || {});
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

    async function request(url, options) {
        const res = await fetch(url, options);
        if (!res.ok) {
            let detail = '';
            try {
                const body = await res.json();
                detail = body.message || body.error || '';
            } catch (e) { /* không có body JSON */ }
            throw new Error(detail || ('Lỗi máy chủ (' + res.status + ')'));
        }
        return res.status === 204 ? null : res.json().catch(() => null);
    }

    // ---------- Tải cấu hình từ server ----------
    async function loadBlynkConfig() {
        const input = document.getElementById('blynk-token-input');
        if (!input) return;

        const userId = currentUserId();
        if (userId == null) return;

        try {
            const list = await request(
                BLYNK_API + '?userId=' + encodeURIComponent(userId),
                { headers: authHeaders() }
            );
            blynkRecord = (list && list.length) ? list[0] : null;
        } catch (e) {
            blynkRecord = null;
            notify('Không tải được cấu hình Blynk: ' + e.message, true);
        }
        renderBlynkState();
    }

    function renderBlynkState() {
        const input = document.getElementById('blynk-token-input');
        const note = ensureStatusNote();
        const testBtn = document.getElementById('blynk-test-btn');

        input.value = '';
        if (blynkRecord) {
            // Server chỉ trả token đã che, nên không điền vào ô nhập
            input.placeholder = 'Đã lưu: ' + blynkRecord.tokenMasked + ' (nhập token mới để thay)';
            input.required = false;
            note.textContent = blynkRecord.active
                ? '✅ Đang đồng bộ lên Blynk (Virtual Pin: '
                    + blynkRecord.vpinTemperature + ', ' + blynkRecord.vpinHumidity + ', '
                    + blynkRecord.vpinPressure + ', ' + blynkRecord.vpinLight + ')'
                : '⏸ Cấu hình Blynk đang tắt';
        } else {
            input.placeholder = 'Ví dụ: MtCxcgn4aznROdx7iAKTvOU393GkVhJA';
            input.required = true;
            note.textContent = 'Chưa có token Blynk.';
        }
        if (testBtn) testBtn.style.display = blynkRecord ? '' : 'none';
    }

    function ensureStatusNote() {
        let note = document.getElementById('blynk-status');
        if (!note) {
            note = document.createElement('p');
            note.id = 'blynk-status';
            note.style.cssText = 'margin: 0 0 12px; font-size: 0.9rem;';
            const form = document.getElementById('blynk-token-form');
            form.insertBefore(note, form.firstChild);
        }
        return note;
    }

    // ---------- Lưu token (tạo mới hoặc cập nhật) ----------
    window.saveBlynkToken = async function (event) {
        event.preventDefault();
        const input = document.getElementById('blynk-token-input');
        const token = input.value.trim();
        const userId = currentUserId();

        if (userId == null) { notify('Chưa xác định được người dùng, hãy đăng nhập lại', true); return; }
        if (!token && !blynkRecord) { notify('Vui lòng nhập Blynk token', true); return; }
        if (!token) { notify('Nhập token mới nếu muốn thay đổi', true); return; }
        if (token.length > 64) { notify('Token tối đa 64 ký tự', true); return; }

        const body = {
            userId: userId,
            name: 'Blynk của user ' + userId,
            blynkToken: token,
            vpinTemperature: blynkRecord ? blynkRecord.vpinTemperature : 'V0',
            vpinHumidity:    blynkRecord ? blynkRecord.vpinHumidity    : 'V1',
            vpinPressure:    blynkRecord ? blynkRecord.vpinPressure    : 'V2',
            vpinLight:       blynkRecord ? blynkRecord.vpinLight       : 'V3',
            active: true
        };

        const btn = event.target.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;

        try {
            const isUpdate = !!blynkRecord;
            blynkRecord = await request(
                isUpdate ? BLYNK_API + '/' + blynkRecord.id : BLYNK_API,
                {
                    method: isUpdate ? 'PUT' : 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify(body)
                }
            );
            notify('Đã lưu Blynk token');
            renderBlynkState();
        } catch (e) {
            notify('Lưu thất bại: ' + e.message, true);
        } finally {
            if (btn) btn.disabled = false;
        }
    };

    // ---------- Gửi thử dữ liệu lên điện thoại ----------
    window.testBlynkPush = async function () {
        if (!blynkRecord) { notify('Chưa có cấu hình Blynk', true); return; }

        // Lấy số liệu hiển thị trên dashboard, thiếu thì dùng giá trị mẫu
        const num = (id, fallback) => {
            const el = document.getElementById(id);
            const v = el ? parseFloat(el.textContent) : NaN;
            return isNaN(v) ? fallback : v;
        };
        const qs = new URLSearchParams({
            temperature: num('val-temp', 25),
            humidity:    num('val-hum', 60),
            pressure:    num('val-press', 1013),
            light:       num('val-light', 300)
        });

        try {
            await request(
                BLYNK_API + '/' + blynkRecord.id + '/push?' + qs.toString(),
                { method: 'POST', headers: authHeaders() }
            );
            notify('Đã gửi thử lên Blynk, kiểm tra app điện thoại');
        } catch (e) {
            notify('Gửi thử thất bại: ' + e.message, true);
        }
    };

    // ---------- Gắn nút "Gửi thử" vào form ----------
    function addTestButton() {
        const form = document.getElementById('blynk-token-form');
        if (!form || document.getElementById('blynk-test-btn')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'blynk-test-btn';
        btn.className = 'btn-secondary';
        btn.style.cssText = 'padding: 10px 20px; margin-left: 8px; display: none;';
        btn.textContent = 'Gửi thử lên điện thoại';
        btn.onclick = window.testBlynkPush;
        form.appendChild(btn);
    }

    // ---------- Khởi động ----------
    function init() {
        addTestButton();
        loadBlynkConfig();

        // Mỗi lần mở tab "Quản lý tài khoản" thì tải lại từ server
        if (typeof window.switchTab === 'function') {
            const original = window.switchTab;
            window.switchTab = function (tabId, el) {
                original.apply(this, arguments);
                if (tabId === 'account') loadBlynkConfig();
            };
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();