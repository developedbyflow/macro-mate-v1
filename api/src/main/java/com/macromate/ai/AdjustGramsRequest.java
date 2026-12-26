package com.macromate.ai;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** {@code goal}: the name of the variant, like "High protein". */
record AdjustGramsRequest(String goal, double kcalPerServing, int servings, List<Ingredient> ingredients) {
    /** The grams are for the whole recipe and the values for 100 g. {@code on}: the ingredient a seasoning goes on. */
    record Ingredient(String name, @Nullable String on, double grams, double kcal, double proteinG, double carbsG, double fatG) {}
}
