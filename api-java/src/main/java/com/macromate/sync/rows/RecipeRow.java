package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.or;
import static com.macromate.sync.rows.Defaults.orEmpty;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record RecipeRow(
        UUID id,
        String name,
        String instructions,
        Integer prepTimeMin,
        String difficulty,
        UUID photoId,
        List<UUID> ingredientFoodIds,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt,
        Long version
) implements SyncRow {
    public RecipeRow {
        name = orEmpty(name);
        instructions = orEmpty(instructions);
        difficulty = or(difficulty, "easy");
        ingredientFoodIds = orEmpty(ingredientFoodIds);
    }
}
