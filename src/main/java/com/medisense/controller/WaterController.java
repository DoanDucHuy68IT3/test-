package com.medisense.controller;

import com.medisense.dto.*;
import com.medisense.service.WaterService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class WaterController {
    private final WaterService service;

    public WaterController(WaterService service) { this.service = service; }

    @PostMapping("/telemetry")
    public PumpCommandDto telemetry(@RequestBody TelemetryDto dto) { return service.receive(dto); }

    @GetMapping("/state")
    public StateDto state() { return service.state(); }

    @GetMapping("/history")
    public List<TelemetryDto> history() { return service.history(); }

    @PostMapping("/pump")
    public StateDto pump(@RequestParam boolean open) { return service.setOpenWater(open); }

    @PostMapping("/reset")
    public StateDto reset() { return service.reset(); }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public String badRequest(IllegalArgumentException e) { return e.getMessage(); }
}
