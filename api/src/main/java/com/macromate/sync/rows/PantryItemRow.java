package com.macromate.sync.rows;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record PantryItemRow(
        UUID id,
        UUID foodId,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
}
