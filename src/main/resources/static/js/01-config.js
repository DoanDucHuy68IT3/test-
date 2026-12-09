// ==================================================
// CẤU HÌNH
// ==================================================
const API_URL = '/api/sensors/logs';
const AUTH_KEY = 'medisense_user';         // key do login.html lưu vào localStorage
const LOGIN_URL = 'login.html';

function getCurrentUser() {
    try {
        const u = JSON.parse(localStorage.getItem(AUTH_KEY));
        return u && u.id !== undefined && u.id !== null ? u : null;
    } catch (e) {
        return null;
    }
}

const CURRENT_USER = getCurrentUser();
if (!CURRENT_USER) window.location.replace(LOGIN_URL);   // chưa đăng nhập -> về trang login

function logout() {
    localStorage.removeItem(AUTH_KEY);
    window.location.replace(LOGIN_URL);
}

const DEVICES_USER_ID = CURRENT_USER ? CURRENT_USER.id : 0;   // userId sở hữu các thiết bị (API /api/devices bắt buộc có userId)
const DEVICES_BASE_URL = '/api/devices';
const DEVICES_API_URL = `${DEVICES_BASE_URL}?userId=${DEVICES_USER_ID}`;   // trả về: id, deviceName, location, ...
const NO_LOCATION = 'Chưa rõ vị trí';
const POLL_MS = 3000;

// Số bản ghi mới nhất của MỖI thiết bị được vẽ trên đồ thị đường (nhiều điểm hơn -> thấy rõ sóng hơn)
const LINE_POINTS = 40;

// ==================================================
// TRẠNG THÁI
// ==================================================
let globalSensorData = [];
let deviceMap = {};            // id (string) -> thông tin thiết bị từ DEVICES_API_URL
let filterMode = 'id';         // 'all' | 'id' | 'name' | 'location'  (mặc định: xem từng thiết bị)
let filterValue = '';
let devicesWarned = false;
let viewData = [];             // bản ghi của thiết bị đang xem (dùng cho biểu đồ, bảng, CSV)
let viewToken = 0;             // chống ghi đè kết quả cũ khi đổi thiết bị nhanh

let tempHumChart, soilRainChart, timeDistChart;
let distCharts = {};           // 4 biểu đồ phân bố giá trị
let locCharts = {};            // biểu đồ của trang Phân bố vị trí

const PALETTE = ['#4361ee', '#ef4444', '#10b981', '#f59e0b', '#0ea5e9', '#8b5cf6', '#ec4899', '#14b8a6'];