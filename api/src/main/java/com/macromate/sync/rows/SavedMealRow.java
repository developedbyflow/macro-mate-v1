package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.orEmpty;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record SavedMealRow(
        UUID id,
        String name,
        List<MealPlanRow.Item> items,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
    public SavedMealRow {
        name = orEmpty(name);
        items = orEmpty(items);
    }
}
