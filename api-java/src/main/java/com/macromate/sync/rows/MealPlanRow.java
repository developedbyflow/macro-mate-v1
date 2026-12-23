package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.or;
import static com.macromate.sync.rows.Defaults.orEmpty;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record MealPlanRow(
        UUID id,
        String name,
        List<Meal> meals,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt,
        Long version
) implements SyncRow {
    public MealPlanRow {
        name = orEmpty(name);
        meals = orEmpty(meals);
    }

    public record Meal(UUID id, String label, List<Item> items) {
        public Meal {
            label = orEmpty(label);
            items = orEmpty(items);
        }
    }

    public record Item(UUID id, String kind, UUID variantId, Double servings, UUID foodId, Double grams) {
        public Item {
            kind = or(kind, "food");
        }
    }
}
