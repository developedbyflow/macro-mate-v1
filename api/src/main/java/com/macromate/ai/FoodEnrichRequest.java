package com.macromate.ai;

import com.macromate.foods.NutritionValues;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/** {@code cooked} is null while nobody has chosen the state. */
record FoodEnrichRequest(
        @Nullable String name, @Nullable String nameEn, @Nullable String brand, @Nullable String description, @Nullable Boolean cooked,
        NutritionValues values, @Nullable String labelImageDataUrl) {
    FoodEnrichRequest {
        values = Objects.requireNonNullElse(values, NutritionValues.UNKNOWN);
    }
}
