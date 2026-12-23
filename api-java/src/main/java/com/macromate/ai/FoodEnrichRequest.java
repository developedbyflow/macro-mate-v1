package com.macromate.ai;

import com.macromate.foods.NutritionValues;
import java.util.Objects;

record FoodEnrichRequest(String name, String nameEn, String brand, NutritionValues values, String labelImageDataUrl) {
    FoodEnrichRequest {
        values = Objects.requireNonNullElse(values, NutritionValues.UNKNOWN);
    }
}
