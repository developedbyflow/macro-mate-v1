package com.macromate.data;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** What a recipe can be tagged with: the meals, the same for everyone, and the kitchen's own {@link RecipeTag}s. */
public final class RecipeTags {
    public static final int MAX_COUNT = 20;
    public static final int MAX_LENGTH = 40;

    /** Code → when it fits, for the AI. The app has the same codes in {@code web/src/lib/recipe-tags.ts} and translates them. */
    public static final Map<String, String> MEALS;

    /** A new kitchen starts with these. Their names are the {@code RecipeTag.*} messages. */
    public static final List<String> STARTING = List.of("quick", "to_go", "dessert");

    static {
        var meals = new LinkedHashMap<String, String>();
        meals.put("breakfast", "eaten in the morning");
        meals.put("lunch", "a main meal at noon");
        meals.put("dinner", "a main meal in the evening");
        meals.put("snack", "small, between meals");
        MEALS = Collections.unmodifiableMap(meals);
    }

    private RecipeTags() {}
}
