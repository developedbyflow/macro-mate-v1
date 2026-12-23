package com.macromate.ai;

/** {@code remaining}: what the person can still eat today; {@code maxKcalPerServing} wins when both are given. */
record RecipeGenerateRequest(String prompt, Double maxKcalPerServing, MacroBudget remaining) {
    record MacroBudget(double kcal, double proteinG, double carbsG, double fatG) {}
}
