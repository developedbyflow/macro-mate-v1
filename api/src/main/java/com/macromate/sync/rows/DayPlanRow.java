package com.macromate.sync.rows;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record DayPlanRow(
        UUID id,
        LocalDate date,
        @Nullable UUID mealPlanId,
        @Nullable Instant completedAt,
        UUID userId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
}
