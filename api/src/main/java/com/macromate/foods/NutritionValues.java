package com.macromate.foods;

import org.jspecify.annotations.Nullable;

/** For 100 g. Null when not known, which isn't the same as 0. */
public record NutritionValues(@Nullable Double kcal, @Nullable Double proteinG, @Nullable Double carbsG, @Nullable Double fatG, @Nullable Double fiberG, @Nullable Double sodiumMg) {
    public static final NutritionValues UNKNOWN = new NutritionValues(null, null, null, null, null, null);
}
