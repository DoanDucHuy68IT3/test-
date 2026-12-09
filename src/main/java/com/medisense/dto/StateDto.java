package com.medisense.dto;

public record StateDto(TelemetryDto esp1, TelemetryDto esp2, PumpCommandDto server,
                       boolean leak, String reason) {}
