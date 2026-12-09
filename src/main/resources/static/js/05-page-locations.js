// ==================================================
// TRANG "PHÂN BỐ VỊ TRÍ"
// ==================================================
function initLocationCharts() {
    const barOptions = (extraScales = {}) => ({
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8 } } },
        scales: { x: { grid: { display: false } }, y: { beginAtZero: true }, ...extraScales }
    });

    // Tỷ lệ bản ghi theo vị trí
    locCharts.share = new Chart(document.getElementById('locShareChart').getContext('2d'), {
        type: 'doughnut',
        data: { labels: [], datasets: [{ data: [], backgroundColor: PALETTE, borderWidth: 2, borderColor: '#fff' }] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right', labels: { usePointStyle: true, boxWidth: 8 } },
                tooltip: { callbacks: { label: item => `${item.label}: ${item.parsed} bản ghi` } }
            }
        }
    });

    // Số thiết bị theo vị trí
    locCharts.devices = new Chart(document.getElementById('locDevicesChart').getContext('2d'), {
        type: 'bar',
        data: { labels: [], datasets: [{ label: 'Số thiết bị', data: [], backgroundColor: '#4361ee', borderRadius: 4 }] },
        options: {
            ...barOptions({ y: { beginAtZero: true, ticks: { precision: 0 } } }),
            plugins: { legend: { display: false } }
        }
    });

    // Trung bình nhiệt độ & độ ẩm
    locCharts.tempHum = new Chart(document.getElementById('locTempHumChart').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [
                { label: 'Nhiệt độ TB (°C)', data: [], backgroundColor: '#ef4444', borderRadius: 4 },
                { label: 'Độ ẩm TB (%)', data: [], backgroundColor: '#0ea5e9', borderRadius: 4 }
            ]
        },
        options: barOptions()
    });

    // Độ ẩm đất TB & Số lần mưa theo vị trí (2 trục)
    locCharts.soilRain = new Chart(document.getElementById('locSoilRainChart').getContext('2d'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [
                { label: 'Độ ẩm đất TB (%)', data: [], backgroundColor: '#10b981', borderRadius: 4, yAxisID: 'y' },
                { label: 'Số lần mưa', data: [], backgroundColor: '#f59e0b', borderRadius: 4, yAxisID: 'y1' }
            ]
        },
        options: barOptions({
            y: { type: 'linear', position: 'left', min: 0, max: 100, title: { display: true, text: 'Độ ẩm đất (%)' } },
            y1: { type: 'linear', position: 'right', beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: 'Số lần mưa' }, grid: { drawOnChartArea: false } }
        })
    });
}

// Gom dữ liệu theo vị trí (dùng toàn bộ dữ liệu, không phụ thuộc bộ lọc)
function groupByLocation(data) {
    const groups = {};
    const ensure = loc => (groups[loc] ??= {
        location: loc, deviceIds: new Set(), records: 0,
        temp: [], hum: [], soil: [], rainCount: 0
    });

    // Thiết bị đã đăng ký (kể cả chưa có dữ liệu)
    Object.keys(deviceMap).forEach(id => ensure(deviceInfo(id).location).deviceIds.add(id));

    data.forEach(log => {
        const g = ensure(deviceInfo(log.mcuId).location);
        g.deviceIds.add(String(log.mcuId));
        g.records++;
        g.temp.push(log.temperature);
        g.hum.push(log.humidity);
        g.soil.push(log.soilMoisture);
        if (Number(log.rain) === 1) g.rainCount++;
    });

    return Object.values(groups).sort((a, b) => b.records - a.records);
}

function updateLocationPage(data) {
    const groups = groupByLocation(data);
    const labels = groups.map(g => g.location);

    locCharts.share.data.labels = labels;
    locCharts.share.data.datasets[0].data = groups.map(g => g.records);
    locCharts.share.update();

    locCharts.devices.data.labels = labels;
    locCharts.devices.data.datasets[0].data = groups.map(g => g.deviceIds.size);
    locCharts.devices.update();

    locCharts.tempHum.data.labels = labels;
    locCharts.tempHum.data.datasets[0].data = groups.map(g => average(g.temp));
    locCharts.tempHum.data.datasets[1].data = groups.map(g => average(g.hum));
    locCharts.tempHum.update();

    locCharts.soilRain.data.labels = labels;
    locCharts.soilRain.data.datasets[0].data = groups.map(g => average(g.soil));
    locCharts.soilRain.data.datasets[1].data = groups.map(g => g.rainCount);
    locCharts.soilRain.update();

    // Bảng tổng hợp
    const tbody = document.getElementById('location-table-body');
    if (groups.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">Chưa có dữ liệu</td></tr>';
        return;
    }
    tbody.innerHTML = groups.map(g => {
        const names = [...g.deviceIds]
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
            .map(id => `<span class="status-badge">${escapeHtml(deviceInfo(id).name)}</span>`)
            .join(' ');
        return `
            <tr>
                <td><strong>${escapeHtml(g.location)}</strong></td>
                <td>${g.deviceIds.size}</td>
                <td class="wrap-cell">${names}</td>
                <td>${g.records}</td>
                <td>${fmt(average(g.temp))}</td>
                <td>${fmt(average(g.hum))}</td>
                <td>${fmt(average(g.soil))}</td>
                <td>${g.rainCount}</td>
            </tr>`;
    }).join('');
}