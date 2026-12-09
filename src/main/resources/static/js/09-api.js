// ==================================================
// FETCH DỮ LIỆU
// ==================================================
async function fetchDevices() {
    try {
        const response = await fetch(DEVICES_API_URL);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const list = await response.json();
        const map = {};
        list.forEach(d => { map[String(d.id)] = d; });
        deviceMap = map;
    } catch (error) {
        if (!devicesWarned) {
            console.warn(`Không tải được ${DEVICES_API_URL}, sẽ hiển thị MCU-<id> và "${NO_LOCATION}".`, error);
            devicesWarned = true;
        }
    }
}

async function fetchSensorData() {
    try {
        const [response] = await Promise.all([fetch(API_URL), fetchDevices()]);
        if (!response.ok) throw new Error('Lỗi mạng');
        const allLogs = await response.json();

        // Chỉ giữ bản ghi của thiết bị thuộc user đang đăng nhập (deviceMap đã lọc theo userId)
        globalSensorData = allLogs.filter(log => deviceMap[String(log.mcuId)]);

        // =========================================================
        // BẮT ĐẦU THÊM MỚI: KIỂM TRA CẢNH BÁO NGƯỠNG
        // =========================================================
        if (typeof checkThresholds === 'function') {
            // Duyệt qua dữ liệu để check (tuỳ vào API của bạn trả về log mới nhất hay toàn bộ)
            // Lấy tên thiết bị từ deviceMap, nếu không có thì để tạm MCU-ID
            globalSensorData.forEach(log => {
                const devData = deviceMap[String(log.mcuId)];
                const deviceName = devData && devData.deviceName ? devData.deviceName : `Thiết bị ${log.mcuId}`;
                
                checkThresholds(deviceName, log);
            });
        }
        // =========================================================
        // KẾT THÚC THÊM MỚI
        // =========================================================

        renderFilterValueSelect();
        renderDeviceTable();
        updateLocationPage(globalSensorData);
        updateMapPage();
        await refreshView();
    } catch (error) {
        console.error('Lỗi:', error);
    }
}