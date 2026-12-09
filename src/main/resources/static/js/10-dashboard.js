// ==================================================
// CẬP NHẬT GIAO DIỆN
// ==================================================
function formatRainText(rain) {
    if (rain === 1) return '🌧️ Có mưa';
    if (rain === 0) return '☀️ Khô ráo';
    return '--';
}

// Thiết bị đang chọn chưa có bản ghi nào: xóa sạch thẻ, bảng, biểu đồ
function clearDashboard() {
    document.getElementById('val-temp').innerText = '-- °C';
    document.getElementById('val-hum').innerText = '-- %';
    document.getElementById('val-soil').innerText = '-- %';
    document.getElementById('val-rain').innerText = '--';
    document.getElementById('cards-note').innerText = 'Chưa có bản ghi nào cho lựa chọn này';
    document.getElementById('table-body').innerHTML =
        '<tr><td colspan="9" style="text-align: center;">Chưa có bản ghi nào cho lựa chọn này</td></tr>';

    [tempHumChart, soilRainChart, timeDistChart].forEach(c => {
        if (c) { c.data.datasets = []; c.update('none'); }
    });
    Object.values(distCharts).forEach(c => {
        if (c) { c.data.labels = []; c.data.datasets = []; c.update('none'); }
    });
}

function updateDashboard(data) {
    document.getElementById('view-label').innerText = describeView(data ? data.length : 0);
    if (!data || data.length === 0) {
        clearDashboard();
        return;
    }

    // A. Thẻ số liệu (bản ghi mới nhất)
    const latest = data[0];
    document.getElementById('val-temp').innerText = (latest.temperature ?? '--') + ' °C';
    document.getElementById('val-hum').innerText = (latest.humidity ?? '--') + ' %';
    document.getElementById('val-soil').innerText = (latest.soilMoisture ?? '--') + ' %';
    document.getElementById('val-rain').innerText = formatRainText(latest.rain);

    const latestInfo = deviceInfo(latest.mcuId);
    document.getElementById('cards-note').innerText =
        `Số liệu mới nhất từ ${latestInfo.name} (MCU-${latest.mcuId}) lúc ${new Date(latest.recordedAt).toLocaleTimeString('vi-VN')}`;

    // B. Bảng lịch sử
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';
    data.forEach(log => {
        const info = deviceInfo(log.mcuId);
        const tr = document.createElement('tr');
        const formattedDate = new Date(log.recordedAt).toLocaleString('vi-VN');
        tr.innerHTML = `
            <td>#${log.id}</td>
            <td><span class="status-badge">MCU-${escapeHtml(log.mcuId)}</span></td>
            <td>${escapeHtml(info.name)}</td>
            <td>${escapeHtml(info.location)}</td>
            <td>${log.temperature ?? '--'}</td>
            <td>${log.humidity ?? '--'}</td>
            <td>${log.soilMoisture ?? '--'}</td>
            <td>${formatRainText(log.rain)}</td>
            <td>${formattedDate}</td>
        `;
        tbody.appendChild(tr);
    });

    // C. Biểu đồ đường: mỗi thiết bị một đường riêng
    const groups = groupByDevice(data);
    const single = groups.length === 1;
    updateLineChart(tempHumChart, groups, LINE_SPECS.tempHum, single);
    updateLineChart(soilRainChart, groups, LINE_SPECS.soilRain, single);

    // D. Số bản ghi theo giờ (xếp chồng theo thiết bị)
    timeDistChart.data.datasets = groups.map(g => {
        const counts = new Array(24).fill(0);
        g.logs.forEach(log => { counts[new Date(log.recordedAt).getHours()]++; });
        return {
            label: single ? 'Lượng bản ghi' : g.name,
            data: counts,
            backgroundColor: single ? '#4361ee' : g.color,
            borderRadius: 4
        };
    });
    timeDistChart.options.plugins.legend.display = !single;
    timeDistChart.update('none');

    // E. Phân bố giá trị của 4 thông số (xếp chồng theo thiết bị)
    updateDistCharts(groups);
}