package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.orEmpty;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public record UserProfileRow(
        UUID id,
        @Nullable String sex,
        @Nullable Integer birthYear,
        @Nullable Double heightCm,
        @Nullable Double weightKg,
        @Nullable String activityLevel,
        @Nullable String goal,
        @Nullable Double goalWeightKg,
        @Nullable Double weeklyRateKg,
        @Nullable Double goalStartWeightKg,
        @Nullable LocalDate goalStartDate,
        @Nullable Double targetKcal,
        @Nullable Double targetProteinG,
        @Nullable Double targetCarbsG,
        @Nullable Double targetFatG,
        @Nullable Double targetFiberG,
        @Nullable Double targetSodiumMg,
        List<UUID> favoriteRecipeIds,
        List<UUID> excludedFoodIds,
        List<String> excludedCategories,
        List<UUID> excludedRecipeIds,
        List<UUID> likedFoodIds,
        UUID userId,
        Instant createdAt,
        Instant updatedAt,
        @Nullable Instant deletedAt,
        Long version
) implements SyncRow {
    public UserProfileRow {
        favoriteRecipeIds = orEmpty(favoriteRecipeIds);
        excludedFoodIds = orEmpty(excludedFoodIds);
        excludedCategories = orEmpty(excludedCategories);
        excludedRecipeIds = orEmpty(excludedRecipeIds);
        likedFoodIds = orEmpty(likedFoodIds);
    }
}
