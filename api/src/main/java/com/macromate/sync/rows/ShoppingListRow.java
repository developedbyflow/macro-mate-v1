package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.or;
import static com.macromate.sync.rows.Defaults.orEmpty;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record ShoppingListRow(
        UUID id,
        String name,
        List<ListPlan> plans,
        List<String> checkedKeys,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
    public ShoppingListRow {
        name = orEmpty(name);
        plans = orEmpty(plans);
        checkedKeys = orEmpty(checkedKeys);
    }

    public record ListPlan(UUID mealPlanId, Integer days) {
        public ListPlan {
            days = or(days, 1);
        }
    }
}
