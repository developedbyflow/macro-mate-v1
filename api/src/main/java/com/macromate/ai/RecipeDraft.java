package com.macromate.ai;

import java.util.List;
import java.util.UUID;

/** Not saved yet: the person looks at it first. {@code missing}: what the recipe needs and our foods don't have. */
record RecipeDraft(
        String name, String instructions, int prepTimeMin, String difficulty, int servings, List<String> tags,
        List<Ingredient> ingredients, List<Missing> missing) {
    record Ingredient(UUID foodId, double grams) {}

    record Missing(String name, double grams) {}
}
