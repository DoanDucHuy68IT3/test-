package com.medisense.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record TelemetryDto(
        @JsonProperty("mcu_id") String mcuId,
        String location,
        @JsonProperty("sensor_rain") String sensorRain,
        @JsonProperty("water_flow_rate") Double waterFlowRate,
        Boolean active,       // nhận cả 1/0 và true/false; true = cảm biến không lỗi
        Long receivedAt) {    // server tự gán

    public TelemetryDto at(long time) {
        return new TelemetryDto(mcuId, location, sensorRain, waterFlowRate, active, time);
    }
}
