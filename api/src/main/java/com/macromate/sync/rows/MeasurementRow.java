package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.orZero;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record MeasurementRow(
        UUID id,
        LocalDate date,
        String measure,
        String unit,
        Double value,
        UUID userId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
    public MeasurementRow {
        measure = measure == null ? "" : measure.strip();
        unit = unit == null ? "cm" : unit;
        value = orZero(value);
    }
}
