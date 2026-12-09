package com.medisense.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record PumpCommandDto(
        @JsonProperty("mcu_id") String mcuId,
        String location,
        @JsonProperty("open_water") boolean openWater,
        boolean active) {}
