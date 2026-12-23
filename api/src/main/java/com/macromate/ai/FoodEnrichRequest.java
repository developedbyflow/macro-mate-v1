package com.macromate.ai;

import com.macromate.foods.NutritionValues;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

record FoodEnrichRequest(@Nullable String name, @Nullable String nameEn, @Nullable String brand, NutritionValues values, @Nullable String labelImageDataUrl) {
    FoodEnrichRequest {
        values = Objects.requireNonNullElse(values, NutritionValues.UNKNOWN);
    }
}
