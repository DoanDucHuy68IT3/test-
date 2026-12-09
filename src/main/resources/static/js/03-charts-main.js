// ==================================================
// CẤU HÌNH CHUNG CHO CHART.JS
// ==================================================
Chart.defaults.font.family = "'Inter', 'Segoe UI', Tahoma, sans-serif";
Chart.defaults.font.size = 13;
Chart.defaults.color = '#64748b';

// Trục X dạng số (mili-giây): mỗi thiết bị được vẽ đúng thời điểm của riêng nó
const timeXAxis = {
    type: 'linear',
    grid: { display: false },
    ticks: { maxTicksLimit: 8, maxRotation: 0, callback: v => new Date(v).toLocaleTimeString('vi-VN') }
};

function lineOptions(scales) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        plugins: {
            legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8 } },
            tooltip: {
                callbacks: {
                    title: items => new Date(items[0].parsed.x).toLocaleString('vi-VN'),
                    label: item => {
                        if (item.dataset.yAxisID === 'y1') {
                            return `${item.dataset.label}: ${item.parsed.y === 1 ? 'Có mưa (1)' : 'Khô ráo (0)'}`;
                        }
                        return `${item.dataset.label}: ${item.parsed.y}`;
                    }
                }
            }
        },
        // Ẩn chấm tròn để đường liền mạch, chỉ hiện khi rê chuột
        elements: { point: { radius: 0, hoverRadius: 5 } },
        scales
    };
}

// Cấu hình từng đường: 1 thiết bị -> giữ màu theo thông số; nhiều thiết bị -> màu theo thiết bị, nét đứt cho thông số thứ 2
const LINE_SPECS = {
    tempHum: [
        { key: 'temperature', label: 'Nhiệt độ (°C)', color: '#ef4444', fill: 'rgba(239, 68, 68, 0.1)' },
        { key: 'humidity',    label: 'Độ ẩm (%)',     color: '#0ea5e9', fill: 'rgba(14, 165, 233, 0.1)', dash: [6, 4] }
    ],
    soilRain: [
        { key: 'soilMoisture', label: 'Độ ẩm đất (%)',   color: '#10b981', fill: 'rgba(16, 185, 129, 0.1)', axis: 'y' },
        { key: 'rain',         label: 'Trạng thái mưa', color: '#f59e0b', fill: 'rgba(245, 158, 11, 0.15)', axis: 'y1', dash: [6, 4], stepped: 'before' }
    ]
};

function updateLineChart(chart, groups, specs, single) {
    if (!chart) return;
    const datasets = [];
    groups.forEach(g => {
        // LINE_POINTS bản ghi mới nhất của TỪNG thiết bị, xếp theo thời gian tăng dần
        const logs = [...g.logs]
            .sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt))
            .slice(0, LINE_POINTS)
            .reverse();

        specs.forEach(sp => {
            datasets.push({
                label: single ? sp.label : `${g.name} – ${sp.label}`,
                borderColor: single ? sp.color : g.color,
                backgroundColor: single ? sp.fill : 'transparent',
                borderDash: single ? [] : (sp.dash || []),
                borderWidth: 3,
                ...(sp.stepped
                    ? { stepped: sp.stepped }
                    : { cubicInterpolationMode: 'default', tension: 0.5 }),
                pointRadius: 0,
                pointHoverRadius: 5,
                fill: single,
                ...(sp.axis ? { yAxisID: sp.axis } : {}),
                data: logs.map(l => ({ x: new Date(l.recordedAt).getTime(), y: l[sp.key] }))
            });
        });
    });

    chart.data.datasets = datasets;
    chart.options.interaction.mode = single ? 'index' : 'nearest';
    chart.update('none');
}

function initCharts() {
    // 1. Nhiệt độ & Độ ẩm
    tempHumChart = new Chart(document.getElementById('tempHumChart').getContext('2d'), {
        type: 'line',
        data: { datasets: [] },
        options: lineOptions({ x: timeXAxis, y: { beginAtZero: false } })
    });

    // 2. Độ ẩm đất & Trạng thái mưa (2 trục Y)
    soilRainChart = new Chart(document.getElementById('soilRainChart').getContext('2d'), {
        type: 'line',
        data: { datasets: [] },
        options: lineOptions({
            x: timeXAxis,
            y: {
                type: 'linear',
                display: true,
                position: 'left',
                min: 0,
                max: 100,
                title: { display: true, text: 'Độ ẩm đất (%)' }
            },
            y1: {
                type: 'linear',
                display: true,
                position: 'right',
                min: 0,
                max: 1.2,
                ticks: {
                    stepSize: 1,
                    callback: v => (v === 1 ? 'Mưa' : v === 0 ? 'Khô' : '')
                },
                title: { display: true, text: 'Mưa' },
                grid: { drawOnChartArea: false }
            }
        })
    });

    // 3. Số bản ghi theo giờ (xếp chồng theo thiết bị)
    timeDistChart = new Chart(document.getElementById('timeDistChart').getContext('2d'), {
        type: 'bar',
        data: { labels: Array.from({ length: 24 }, (_, i) => `${i}h`), datasets: [] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { display: false, position: 'top', labels: { usePointStyle: true, boxWidth: 8 } } },
            scales: {
                x: { stacked: true, grid: { display: false } },
                y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
            }
        }
    });
}