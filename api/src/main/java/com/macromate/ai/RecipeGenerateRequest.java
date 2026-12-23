package com.macromate.ai;

import org.jspecify.annotations.Nullable;

/** {@code remaining}: what the person can still eat today; {@code maxKcalPerServing} wins when both are given. */
record RecipeGenerateRequest(String prompt, @Nullable Double maxKcalPerServing, @Nullable MacroBudget remaining) {
    record MacroBudget(double kcal, double proteinG, double carbsG, double fatG) {}
}
