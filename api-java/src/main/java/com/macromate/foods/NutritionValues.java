package com.macromate.foods;

/** For 100 g. Null when not known, which isn't the same as 0. */
public record NutritionValues(Double kcal, Double proteinG, Double carbsG, Double fatG, Double fiberG, Double sodiumMg) {
    public static final NutritionValues UNKNOWN = new NutritionValues(null, null, null, null, null, null);
}
