package com.macromate.sync.rows;

import java.time.Instant;
import java.util.UUID;

public record PantryItemRow(
        UUID id,
        UUID foodId,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt,
        Long version
) implements SyncRow {
}
