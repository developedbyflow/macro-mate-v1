package com.macromate.sync.rows;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record DayPlanRow(
        UUID id,
        LocalDate date,
        UUID mealPlanId,
        Instant completedAt,
        UUID userId,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt,
        Long version
) implements SyncRow {
}
