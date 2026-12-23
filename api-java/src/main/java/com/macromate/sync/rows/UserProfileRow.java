package com.macromate.sync.rows;

import static com.macromate.sync.rows.Defaults.orEmpty;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record UserProfileRow(
        UUID id,
        String sex,
        Integer birthYear,
        Double heightCm,
        Double weightKg,
        String activityLevel,
        String goal,
        Double goalWeightKg,
        Double weeklyRateKg,
        Double goalStartWeightKg,
        LocalDate goalStartDate,
        Double targetKcal,
        Double targetProteinG,
        Double targetCarbsG,
        Double targetFatG,
        Double targetFiberG,
        Double targetSodiumMg,
        List<UUID> favoriteRecipeIds,
        List<UUID> excludedFoodIds,
        List<String> excludedCategories,
        List<UUID> excludedRecipeIds,
        List<UUID> likedFoodIds,
        UUID userId,
        Instant createdAt,
        Instant updatedAt,
        Instant deletedAt,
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
