package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.or;
import static com.macromate.sync.rows.Defaults.orEmpty;
import static com.macromate.sync.rows.Defaults.orZero;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record RecipeVariantRow(
        UUID id,
        UUID recipeId,
        String name,
        Integer servings,
        List<Ingredient> ingredients,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
    public RecipeVariantRow {
        name = orEmpty(name);
        servings = or(servings, 1);
        ingredients = orEmpty(ingredients);
    }

    /** {@code forFoodId}: the ingredient it goes on, for a spice, oil or sauce. */
    public record Ingredient(UUID foodId, Double grams, @Nullable UUID forFoodId) {
        public Ingredient {
            grams = orZero(grams);
        }
    }
}
