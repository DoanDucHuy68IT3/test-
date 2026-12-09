let alertHistory = JSON.parse(localStorage.getItem('alertHistory')) || [];
let alertChart = null;

// 1. Cache cấu hình ngưỡng trên RAM, tránh đọc localStorage liên tục
let currentThresholds = { temp: 35, hum: 85, soil: 80, rain: 1 };

// Biến chống render liên tục (Debounce)
let renderTimeout = null;

function loadThresholds() {
    const saved = JSON.parse(localStorage.getItem('sensorThresholds'));
    if (saved) {
        currentThresholds = {
            temp: saved.temp ?? 35,
            hum: saved.hum ?? 85,
            soil: saved.soil ?? 80,
            rain: saved.rain ?? 1
        };
    }

    const tempEl = document.getElementById('threshold-temp');
    const humEl  = document.getElementById('threshold-hum');
    const soilEl = document.getElementById('threshold-soil');
    const rainEl = document.getElementById('threshold-rain');

    if (tempEl) tempEl.value = currentThresholds.temp;
    if (humEl)  humEl.value  = currentThresholds.hum;
    if (soilEl) soilEl.value = currentThresholds.soil;
    if (rainEl) rainEl.value = String(currentThresholds.rain);

    renderAlertTable();
    renderAlertChart();
}

function saveThresholds() {
    currentThresholds = {
        temp: parseFloat(document.getElementById('threshold-temp').value) || 35,
        hum:  parseFloat(document.getElementById('threshold-hum').value)  || 85,
        soil: parseFloat(document.getElementById('threshold-soil').value) || 80,
        rain: parseInt(document.getElementById('threshold-rain').value, 10)
    };
    localStorage.setItem('sensorThresholds', JSON.stringify(currentThresholds));

    if (typeof showToast === 'function') {
        showToast("Đã lưu cấu hình ngưỡng!");
    }
}

function checkThresholds(deviceName, record) {
    let triggered = false;
    let violatedNames = [];

    const checkNumeric = (paramName, actualValue, threshold, unit) => {
        if (actualValue !== null && actualValue !== undefined && Number(actualValue) > threshold) {
            alertHistory.unshift({
                time: new Date().toLocaleString('vi-VN'),
                device: deviceName,
                param: paramName,
                value: `${actualValue} ${unit}`,
                threshold: `${threshold} ${unit}`,
                level: 'Vượt ngưỡng'
            });
            triggered = true;
            violatedNames.push(paramName);
        }
    };

    checkNumeric('Nhiệt độ',    record.temperature,  currentThresholds.temp, '°C');
    checkNumeric('Độ ẩm',       record.humidity,     currentThresholds.hum,  '%');
    checkNumeric('Độ ẩm đất',   record.soilMoisture, currentThresholds.soil, '%');

    // Kiểm tra cảnh báo mưa (khi bật cảnh báo = 1 và cảm biến báo rain === 1)
    if (currentThresholds.rain === 1 && Number(record.rain) === 1) {
        alertHistory.unshift({
            time: new Date().toLocaleString('vi-VN'),
            device: deviceName,
            param: 'Phát hiện mưa',
            value: '🌧️ Có mưa (1)',
            threshold: 'Bật cảnh báo',
            level: 'Cảnh báo mưa'
        });
        triggered = true;
        violatedNames.push('Phát hiện mưa');
    }

    if (triggered) {
        if (alertHistory.length > 100) alertHistory = alertHistory.slice(0, 100);
        localStorage.setItem('alertHistory', JSON.stringify(alertHistory));

        if (typeof showToast === 'function') {
            showToast(`⚠️ ${deviceName} cảnh báo: ${violatedNames.join(', ')}!`, true);
        }

        // 2. Debounce: gộp các lần render nếu nhận nhiều bản ghi cùng lúc
        clearTimeout(renderTimeout);
        renderTimeout = setTimeout(() => {
            renderAlertTable();
            renderAlertChart();
        }, 50);
    }
}

function renderAlertTable() {
    const tbody = document.getElementById('alert-table-body');
    if (!tbody) return;

    if (!alertHistory || alertHistory.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center;">Chưa có dữ liệu cảnh báo...</td></tr>`;
        return;
    }

    tbody.innerHTML = alertHistory.map(alert => `
        <tr>
            <td>${alert.time}</td>
            <td><strong>${alert.device}</strong></td>
            <td>${alert.param}</td>
            <td class="text-danger">${alert.value}</td>
            <td>${alert.threshold}</td>
            <td><span class="alert-badge high">${alert.level || 'Vượt ngưỡng'}</span></td>
        </tr>
    `).join('');
}

function renderAlertChart() {
    const ctx = document.getElementById('alertStatsChart');
    if (!ctx) return;

    const labels = ['Nhiệt độ', 'Độ ẩm', 'Độ ẩm đất', 'Phát hiện mưa'];
    const counts = { 'Nhiệt độ': 0, 'Độ ẩm': 0, 'Độ ẩm đất': 0, 'Phát hiện mưa': 0 };

    alertHistory.forEach(alert => {
        if (counts[alert.param] !== undefined) {
            counts[alert.param]++;
        }
    });

    const dataValues = labels.map(l => counts[l]);

    if (alertChart) {
        alertChart.data.labels = labels;
        alertChart.data.datasets[0].data = dataValues;
        alertChart.update();
    } else {
        alertChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Số lần cảnh báo',
                    data: dataValues,
                    backgroundColor: [
                        'rgba(239, 68, 68, 0.85)',
                        'rgba(14, 165, 233, 0.85)',
                        'rgba(16, 185, 129, 0.85)',
                        'rgba(245, 158, 11, 0.85)'
                    ],
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 }
                    }
                },
                plugins: {
                    legend: { display: false }
                }
            }
        });
    }
}

function clearAlerts() {
    if (confirm("Bạn có chắc chắn muốn xóa toàn bộ lịch sử cảnh báo?")) {
        alertHistory = [];
        localStorage.removeItem('alertHistory');
        renderAlertTable();
        renderAlertChart();
    }
}

document.addEventListener("DOMContentLoaded", loadThresholds);