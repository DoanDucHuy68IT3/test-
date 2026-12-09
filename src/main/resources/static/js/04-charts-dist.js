// ==================================================
// PHÂN BỐ GIÁ TRỊ (HISTOGRAM, XẾP CHỒNG THEO THIẾT BỊ)
// ==================================================
const DIST_BINS = 10;

const DIST_CONFIG = [
    { key: 'temperature',  canvasId: 'distTempChart', label: 'Nhiệt độ (°C)',       color: '#ef4444', unit: '°C', decimals: 1 },
    { key: 'humidity',     canvasId: 'distHumChart',  label: 'Độ ẩm không khí (%)', color: '#0ea5e9', unit: '%',  decimals: 1 },
    { key: 'soilMoisture', canvasId: 'distSoilChart', label: 'Độ ẩm đất (%)',       color: '#10b981', unit: '%',  decimals: 1 },
    { key: 'rain',         canvasId: 'distRainChart', label: 'Trạng thái mưa',      color: '#f59e0b', unit: '',   decimals: 0, binary: true }
];

// Các khoảng chia dùng chung cho mọi thiết bị để so sánh được với nhau
function buildHistogram(groups, cfg, bins) {
    const isNum = v => typeof v === 'number' && isFinite(v);
    const perGroup = groups.map(g => g.logs.map(l => l[cfg.key]).filter(isNum));

    // Trường hợp dữ liệu nhị phân (0 = Khô, 1 = Có mưa)
    if (cfg.binary) {
        const total = perGroup.reduce((sum, vals) => sum + vals.length, 0);
        if (total === 0) return { labels: [], ranges: [], counts: groups.map(() => []) };

        const labels = ['☀️ Khô ráo (0)', '🌧️ Có mưa (1)'];
        const counts = perGroup.map(vals => [
            vals.filter(v => v === 0).length,
            vals.filter(v => v === 1).length
        ]);
        return { labels, ranges: labels, counts };
    }

    let min = Infinity, max = -Infinity, total = 0;
    perGroup.forEach(vals => vals.forEach(v => { if (v < min) min = v; if (v > max) max = v; total++; }));
    if (total === 0) return { labels: [], ranges: [], counts: groups.map(() => []) };

    if (min === max) {
        return { labels: [min.toFixed(cfg.decimals)], ranges: [min.toFixed(cfg.decimals)], counts: perGroup.map(v => [v.length]) };
    }

    const width = (max - min) / bins;
    const counts = perGroup.map(vals => {
        const c = new Array(bins).fill(0);
        vals.forEach(v => {
            let idx = Math.floor((v - min) / width);
            if (idx >= bins) idx = bins - 1;
            c[idx]++;
        });
        return c;
    });

    const labels = [];
    const ranges = [];
    for (let i = 0; i < bins; i++) {
        const from = min + i * width;
        const to = from + width;
        labels.push(from.toFixed(cfg.decimals));
        ranges.push(`${from.toFixed(cfg.decimals)} – ${to.toFixed(cfg.decimals)}`);
    }
    return { labels, ranges, counts };
}

function initDistCharts() {
    DIST_CONFIG.forEach(cfg => {
        const el = document.getElementById(cfg.canvasId);
        if (!el) return;

        distCharts[cfg.key] = new Chart(el.getContext('2d'), {
            type: 'bar',
            data: { labels: [], datasets: [] },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: false, position: 'top', labels: { usePointStyle: true, boxWidth: 8 } },
                    tooltip: {
                        callbacks: {
                            title: items => {
                                const titleText = items[0].chart.$ranges?.[items[0].dataIndex] ?? items[0].label;
                                return cfg.unit ? `${titleText} ${cfg.unit}` : titleText;
                            },
                            label: item => `${item.dataset.label}: ${item.parsed.y} bản ghi`
                        }
                    }
                },
                scales: {
                    x: {
                        stacked: true,
                        grid: { display: false },
                        ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 10 },
                        title: { display: true, text: cfg.label }
                    },
                    y: {
                        stacked: true,
                        beginAtZero: true,
                        ticks: { precision: 0 },
                        title: { display: true, text: 'Số bản ghi' }
                    }
                }
            }
        });
    });
}

function updateDistCharts(groups) {
    const single = groups.length === 1;
    DIST_CONFIG.forEach(cfg => {
        const chart = distCharts[cfg.key];
        if (!chart) return;

        const hist = buildHistogram(groups, cfg, DIST_BINS);
        chart.$ranges = hist.ranges;
        chart.data.labels = hist.labels;
        chart.data.datasets = groups.map((g, i) => ({
            label: single ? 'Số bản ghi' : g.name,
            data: hist.counts[i],
            backgroundColor: single ? cfg.color : g.color,
            borderRadius: 4,
            categoryPercentage: cfg.binary ? 0.5 : 1.0,
            barPercentage: cfg.binary ? 0.7 : 0.95
        }));
        chart.options.plugins.legend.display = !single;
        chart.update('none');
    });
}