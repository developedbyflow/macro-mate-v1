package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.orEmpty;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record RecipeTagRow(
        UUID id,
        String name,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
    public RecipeTagRow {
        name = orEmpty(name);
    }
}
