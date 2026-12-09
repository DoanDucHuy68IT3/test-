// ==================================================
// XUẤT CSV (theo bộ lọc đang chọn)
// ==================================================
function exportToCSV() {
    const exportData = viewData;
    if (!exportData || exportData.length === 0) return alert('Không có dữ liệu!');

    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const formatRainCsv = v => (v === 1 ? 'Co_mua (1)' : v === 0 ? 'Kho_rao (0)' : '');

    const headers = [
        'ID',
        'MCU_ID',
        'Ten_Thiet_Bi',
        'Vi_Tri',
        'Nhiet_Do_C',
        'Do_Am_%',
        'Do_Am_Dat_%',
        'Trang_Thai_Mua',
        'Thoi_Gian'
    ];

    const rows = exportData.map(log => {
        const info = deviceInfo(log.mcuId);
        return [
            log.id ?? '',
            log.mcuId ?? '',
            q(info.name),
            q(info.location),
            log.temperature ?? '',
            log.humidity ?? '',
            log.soilMoisture ?? '',
            q(formatRainCsv(log.rain)),
            q(new Date(log.recordedAt).toLocaleString('vi-VN'))
        ];
    });

    const csvString = '\uFEFF' + headers.join(',') + '\n' + rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    let suffix = 'History_Data';
    if (filterMode !== 'all' && filterValue) {
        suffix = `${filterMode}_${filterValue}`.replace(/[^\p{L}\p{N}\-_]+/gu, '_');
    }

    const link = document.createElement('a');
    link.href = url;
    link.download = `MediSense_${suffix}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}