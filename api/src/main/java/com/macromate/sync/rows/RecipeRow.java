package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.or;
import static com.macromate.sync.rows.Defaults.orEmpty;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * {@code tags}, {@code diet}, {@code stepPhotos} and {@code videoUrl} are null only from a version of the app that
 * doesn't know them, and then they stay as they are.
 */
public record RecipeRow(
        UUID id,
        String name,
        String instructions,
        @Nullable Integer prepTimeMin,
        String difficulty,
        @Nullable UUID photoId,
        List<UUID> ingredientFoodIds,
        @Nullable List<String> tags,
        @Nullable String diet,
        @Nullable List<StepPhoto> stepPhotos,
        @Nullable String videoUrl,
        UUID createdBy,
        UUID kitchenId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
    /** {@code step}: its line in the instructions, from 0. */
    public record StepPhoto(int step, UUID photoId) {}

    public RecipeRow {
        name = orEmpty(name);
        instructions = orEmpty(instructions);
        difficulty = or(difficulty, "easy");
        ingredientFoodIds = orEmpty(ingredientFoodIds);
    }
}
