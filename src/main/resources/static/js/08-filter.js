// ==================================================
// BỘ LỌC: THEO ID / TÊN / VỊ TRÍ
// ==================================================
function getFilteredData() {
    if (filterMode === 'all' || !filterValue) return globalSensorData;
    return globalSensorData.filter(log => {
        const info = deviceInfo(log.mcuId);
        if (filterMode === 'id') return String(log.mcuId) === filterValue;
        if (filterMode === 'name') return info.name === filterValue;
        if (filterMode === 'location') return info.location === filterValue;
        return true;
    });
}

// Danh sách lựa chọn cho ô thứ 2, tùy theo kiểu xem
function getFilterOptions(mode) {
    const ids = new Set([...Object.keys(deviceMap), ...globalSensorData.map(d => String(d.mcuId))]);
    const sortNum = (a, b) => a.localeCompare(b, undefined, { numeric: true });

    if (mode === 'id') {
        return [...ids].sort(sortNum).map(id => ({ value: id, label: `MCU-${id} (${deviceInfo(id).name})` }));
    }
    if (mode === 'name') {
        const names = [...new Set([...ids].map(id => deviceInfo(id).name))].sort(sortNum);
        return names.map(n => ({ value: n, label: n }));
    }
    if (mode === 'location') {
        const locs = [...new Set([...ids].map(id => deviceInfo(id).location))].sort(sortNum);
        return locs.map(l => ({ value: l, label: l }));
    }
    return [];
}

function renderFilterValueSelect() {
    const select = document.getElementById('filter-value');
    const wrap = document.getElementById('filter-value-wrap');

    if (filterMode === 'all') {
        wrap.style.display = 'none';
        return;
    }
    wrap.style.display = 'block';

    const options = getFilterOptions(filterMode);

    // Giá trị đang chọn không còn tồn tại -> chọn mục đầu tiên
    if (!options.some(o => o.value === filterValue)) {
        filterValue = options.length ? options[0].value : '';
    }

    // Chỉ dựng lại khi danh sách thay đổi để ô chọn không bị giật mỗi 3 giây
    const signature = filterMode + '|' + options.map(o => o.value + '=' + o.label).join(',');
    if (select.dataset.signature !== signature) {
        select.innerHTML = options.map(o => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join('');
        select.dataset.signature = signature;
    }
    select.value = filterValue;
}

function onFilterModeChange(mode) {
    filterMode = mode;
    filterValue = '';
    document.getElementById('filter-value').dataset.signature = '';
    renderFilterValueSelect();
    refreshView();
}

function onFilterValueChange(value) {
    filterValue = value;
    refreshView();
}

// Danh sách ID thiết bị thuộc bộ lọc hiện tại (null = tất cả)
function targetDeviceIds() {
    if (filterMode === 'all' || !filterValue) return null;
    if (filterMode === 'id') return [filterValue];
    return allDeviceIds().filter(id => {
        const info = deviceInfo(id);
        return filterMode === 'name' ? info.name === filterValue : info.location === filterValue;
    });
}

// Lấy log của riêng thiết bị đã chọn: hỏi backend theo ?mcuId=..., đồng thời lọc lại ở trình duyệt
// (nếu backend chưa hỗ trợ tham số này thì vẫn đúng nhờ bước lọc phía trình duyệt)
async function fetchViewData() {
    const ids = targetDeviceIds();
    if (!ids) return globalSensorData;
    if (ids.length === 0) return [];

    const results = await Promise.all(ids.map(id =>
        fetch(`${API_URL}?mcuId=${encodeURIComponent(id)}`)
            .then(r => (r.ok ? r.json() : []))
            .catch(() => [])
    ));

    const merged = new Map();
    [...results.flat(), ...globalSensorData].forEach(log => {
        if (ids.includes(String(log.mcuId))) merged.set(log.id, log);
    });
    return [...merged.values()].sort((a, b) => new Date(b.recordedAt) - new Date(a.recordedAt));
}

async function refreshView() {
    const token = ++viewToken;
    const data = await fetchViewData();
    if (token !== viewToken) return;   // đã có lựa chọn mới hơn
    viewData = data;
    updateDashboard(viewData);
}

function describeView(count) {
    const n = typeof count === 'number' ? ` – ${count} bản ghi` : '';
    if (filterMode === 'all' || !filterValue) return 'Đang xem: tất cả thiết bị' + n;
    const select = document.getElementById('filter-value');
    const label = select.options[select.selectedIndex] ? select.options[select.selectedIndex].text : filterValue;
    const kind = { id: 'thiết bị', name: 'tên', location: 'vị trí' }[filterMode];
    return `Đang xem theo ${kind}: ${label}${n}`;
}
