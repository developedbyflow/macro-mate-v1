package com.macromate.ai;

import java.util.List;
import org.jspecify.annotations.Nullable;

/** What is known about a recipe that is still being written. {@code ingredients}: their names. */
record RecipeTagsRequest(String name, @Nullable List<String> ingredients, @Nullable Integer prepTimeMin) {}
