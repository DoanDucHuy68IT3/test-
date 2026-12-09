package com.medisense.js;

import com.medisense.dto.TelemetryDto;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Repository;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.*;
import java.util.ArrayList;
import java.util.List;

/** Lưu lịch sử vào data/telemetry.json (giữ 500 bản ghi mới nhất). */
@Repository
public class JsonStorage {
    private static final Path FILE = Path.of("data", "telemetry.json");
    private static final int MAX = 500;
    private final ObjectMapper mapper;

    public JsonStorage(ObjectMapper mapper) { this.mapper = mapper; }

    public synchronized List<TelemetryDto> findAll() {
        if (!Files.exists(FILE)) return new ArrayList<>();
        try {
            return mapper.readValue(FILE.toFile(), new TypeReference<ArrayList<TelemetryDto>>() {});
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public synchronized void save(TelemetryDto t) {
        List<TelemetryDto> all = findAll();
        all.add(t);
        if (all.size() > MAX) all.subList(0, all.size() - MAX).clear();
        try {
            Files.createDirectories(FILE.getParent());
            mapper.writerWithDefaultPrettyPrinter().writeValue(FILE.toFile(), all);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
