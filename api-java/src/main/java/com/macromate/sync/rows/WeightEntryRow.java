package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.orZero;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record WeightEntryRow(
        UUID id,
        LocalDate date,
        Double weightKg,
        UUID userId,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt,
        Long version
) implements SyncRow {
    public WeightEntryRow {
        weightKg = orZero(weightKg);
    }
}
