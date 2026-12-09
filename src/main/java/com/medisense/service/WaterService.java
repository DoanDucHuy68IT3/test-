package com.medisense.service;

import com.medisense.dto.*;
import com.medisense.js.JsonStorage;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class WaterService {
    private static final double LEAK_RATIO = 0.10;   // lệch quá 10% là nghi rò rỉ
    private static final int CONFIRM_COUNT = 3;      // 3 lần liên tiếp mới kết luận
    private static final long TIMEOUT_MS = 10_000;   // quá 10s không có dữ liệu = mất kết nối

    private final JsonStorage storage;
    private TelemetryDto esp1, esp2;
    private boolean openWater = false;
    private boolean leak = false;                    // giữ nguyên đến khi bấm reset
    private int mismatch = 0;

    public WaterService(JsonStorage storage) { this.storage = storage; }

    public synchronized PumpCommandDto receive(TelemetryDto input) {
        TelemetryDto t = input.at(System.currentTimeMillis());
        if (McuIds.ESP1.equals(t.mcuId())) esp1 = t;
        else if (McuIds.ESP2.equals(t.mcuId())) esp2 = t;
        else throw new IllegalArgumentException("mcu_id không hợp lệ");
        storage.save(t);
        detectLeak(t);
        return command();
    }

    private void detectLeak(TelemetryDto t) {
        if (healthy(t) && isWet(t.sensorRain())) leak = true;
        // so sánh lưu lượng mỗi khi esp2 gửi và bơm đang chạy
        if (!McuIds.ESP2.equals(t.mcuId()) || !command().active()) return;
        double in = esp1.waterFlowRate(), out = esp2.waterFlowRate();
        boolean diff = in > 0 && (in - out) / in > LEAK_RATIO;
        mismatch = diff ? mismatch + 1 : 0;
        if (mismatch >= CONFIRM_COUNT) leak = true;
    }

    private boolean isWet(String v) {
        return v != null && (v.equalsIgnoreCase("wet") || v.equalsIgnoreCase("true") || v.equals("1"));
    }

    private boolean healthy(TelemetryDto t) {
        return t != null && Boolean.TRUE.equals(t.active()) && t.waterFlowRate() != null
                && System.currentTimeMillis() - t.receivedAt() <= TIMEOUT_MS;
    }

    /** relay chỉ bật khi: có lệnh mở nước, không rò rỉ, 2 cảm biến hoạt động tốt. */
    private PumpCommandDto command() {
        boolean active = openWater && !leak && healthy(esp1) && healthy(esp2);
        return new PumpCommandDto(McuIds.SERVER, "hanoi-line2", openWater, active);
    }

    public synchronized StateDto state() {
        String reason = leak ? "Phát hiện rò rỉ, đã ngắt bơm"
                : !healthy(esp1) || !healthy(esp2) ? "Cảm biến lỗi hoặc mất kết nối"
                : openWater ? "Đang bơm nước" : "Bơm đang tắt";
        return new StateDto(esp1, esp2, command(), leak, reason);
    }

    public synchronized StateDto setOpenWater(boolean open) {
        openWater = open;
        mismatch = 0;
        return state();
    }

    public synchronized StateDto reset() {
        leak = false;
        openWater = false;
        mismatch = 0;
        return state();
    }

    public List<TelemetryDto> history() { return storage.findAll(); }
}
