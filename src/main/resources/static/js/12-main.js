window.onload = () => {
    if (!CURRENT_USER) return;   // đang chuyển về trang login, không khởi tạo gì thêm

    const nameEl = document.getElementById('user-name');
    if (nameEl) nameEl.innerText = CURRENT_USER.fullName || CURRENT_USER.username || '';

    initCharts();
    initDistCharts();
    initLocationCharts();

    // Bấm vào thiết bị trong danh sách để xem trên bản đồ
    document.getElementById('map-device-list').addEventListener('click', e => {
        const btn = e.target.closest('[data-id]');
        if (!btn) return;
        mapSelectedId = btn.dataset.id;
        updateMapPage();
    });

    // Nút Sửa / Xóa trong bảng thiết bị
    document.getElementById('device-table-body').addEventListener('click', e => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        if (btn.dataset.action === 'edit') openDeviceForm(btn.dataset.id);
        if (btn.dataset.action === 'delete') openDeleteConfirm(btn.dataset.id);
    });

    // Bấm ra ngoài hộp thoại để đóng
    ['device-dialog', 'confirm-dialog'].forEach(id => {
        const dlg = document.getElementById(id);
        dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    });

    fetchSensorData();
    setInterval(fetchSensorData, POLL_MS);
};
